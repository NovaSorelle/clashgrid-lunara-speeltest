import * as T from 'three';

const angleDelta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const settle=dt=>1-Math.exp(-16*dt);

// Apply a horizontal rotation to the entire released camera rig. This keeps
// the offset in front of Lunara, the vertical angle, the lens and the radius.
export function horizontalCamera(canvas, camera, target, settings, {busy, tap, clip}) {
  const relative=new T.Vector3(), focus=new T.Vector3(), up=new T.Vector3(0,1,0);
  const desiredEye=new T.Vector3(), desiredTarget=new T.Vector3(), corrected=new T.Vector3();
  let pointer=null, desired=0, angle=0, correction=0, travel=null;
  let fixedEye=new T.Vector3(), fixedTarget=new T.Vector3();

  canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown', event=>{
    if(busy()||!event.isPrimary||event.button!==0||pointer)return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,angle:desired,kind:'tap'};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event=>{
    if(pointer?.id!==event.pointerId)return;
    if(busy()){pointer=null;return;}
    const x=event.clientX-pointer.x,y=event.clientY-pointer.y;
    if(pointer.kind==='tap'&&Math.hypot(x,y)>=8)pointer.kind=Math.abs(x)>=Math.abs(y)*1.12?'orbit':'ignore';
    if(pointer.kind==='orbit')desired=pointer.angle-2*Math.PI*x/canvas.clientWidth;
  });
  canvas.addEventListener('pointerup', event=>{
    if(pointer?.id!==event.pointerId)return;
    const gesture=pointer;
    pointer=null;
    if(gesture.kind==='tap'&&!busy()&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<8)tap(event);
  });
  for(const name of ['pointercancel','lostpointercapture']){
    canvas.addEventListener(name, event=>{if(pointer?.id===event.pointerId)pointer=null;});
  }
  function apply(dt,actor,trip) {
    fixedEye.copy(camera.position);
    fixedTarget.copy(target);
    if(trip){
      if(travel!==trip){
        travel=trip;pointer=null;
        angle=angleDelta(angle,0);desired=0;
      }
    }else if(travel){travel=null;angle=0;desired=0;}
    angle=T.MathUtils.lerp(angle,desired,trip?1-Math.exp(-3.8*dt):settle(dt));
    if(Math.abs(desired-angle)<.00015)angle=desired;
    focus.set(actor.x,fixedEye.y-settings.height,actor.z);
    desiredEye.copy(relative.subVectors(fixedEye,focus).applyAxisAngle(up,angle).add(focus));
    desiredTarget.copy(relative.subVectors(fixedTarget,focus).applyAxisAngle(up,angle).add(focus));
    corrected.copy(desiredEye);
    if(clip)clip(focus,desiredEye,corrected);
    correction=corrected.distanceTo(desiredEye);
    camera.position.copy(corrected);
    target.copy(desiredTarget);
    camera.lookAt(target);
  }
  return {
    apply,
    release(){desired=0;},
    measure(){return {angle,desired,correction,hold:pointer?.kind??null}},
    calibrate(value){angle=desired=value;},
  };
}
