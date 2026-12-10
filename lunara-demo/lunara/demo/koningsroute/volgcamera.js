import * as T from 'three';

const up=new T.Vector3(0,1,0);
const defaultHeight=1.98, defaultRadius=3.17, defaultLookHeight=.68, lookAhead=.55;
const angleDifference=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export function gardenCamera(camera,controls,district,layout,leg=layout.leg){
  const followRadius=Number(document.body.dataset.volgafstand)||defaultRadius;
  const followHeight=Number(document.body.dataset.volghoogte)||defaultHeight;
  // Keep the lens angle as the eye moves horizontally away from Lunara.
  const lookHeight=Number(document.body.dataset.volgblik)||defaultLookHeight-(followRadius-defaultRadius)*(defaultHeight-defaultLookHeight)/(defaultRadius+lookAhead);
  const anchor=new T.Vector3(),last=new T.Vector3(),offset=new T.Vector3();
  const forward=new T.Vector3(),target=new T.Vector3(),eye=new T.Vector3();
  const near=new T.Vector3(),far=new T.Vector3(),back=new T.Vector3(),wanted=new T.Vector3();
  const current=new T.Spherical(),fixed=new T.Spherical();
  const approach=new Map();
  let active=false,manual=false,dragging=false,returning=false,haveAnchor=false;
  let released=-Infinity,yaw,sign=1,obstacle;

  controls.enablePan=false;
  controls.addEventListener('start',()=>{dragging=true;manual=true;returning=false;});
  controls.addEventListener('end',()=>{dragging=false;released=performance.now();});

  function reset(immediately=false){
    active=true;
    if(dragging)return;
    if(manual){
      // Flush OrbitControls' remaining touch inertia before the follow rig takes over.
      const damping=controls.enableDamping;
      eye.copy(camera.position);target.copy(controls.target);
      controls.enableDamping=false;controls.update();controls.enableDamping=damping;
      camera.position.copy(eye);controls.target.copy(target);
    }
    if(immediately||!haveAnchor)yaw=undefined;
    returning=!immediately&&(returning||manual||!haveAnchor);
    manual=false;released=-Infinity;
  }

  function routeDirection(actor,trip,station){
    if(trip)sign=trip.to<trip.from?-1:1;
    const index=trip?.from??station,previous=index-sign;
    const key=previous+':'+index;
    if(previous>=0&&previous<layout.stops.length&&!approach.has(key)){
      const curve=leg(previous,index);
      approach.set(key,{curve,length:curve.getLength()});
    }
    const prior=approach.get(key);
    const priorPoint=distance=>prior.curve.getPointAt(T.MathUtils.clamp(1+distance/prior.length,0,1));
    if(!trip){
      const i=T.MathUtils.clamp(station+sign*.09,0,layout.stops.length-1);
      wanted.copy(layout.tangent(i)).multiplyScalar(sign);wanted.y=0;wanted.normalize();
      if(prior)wanted.lerp(back.copy(actor).sub(priorPoint(-3.10)).setY(0).normalize(),.86);
    }else{
      const along=Math.min(trip.length,trip.motion.distance(trip.t));
      const point=distance=>trip.curve.getPointAt(T.MathUtils.clamp(distance/trip.length,0,1));
      near.copy(point(along-.30));far.copy(point(along+.94));
      wanted.subVectors(far,near);wanted.y=0;
      if(wanted.lengthSq()<.0001)wanted.copy(trip.curve.getTangentAt(along/trip.length));
      wanted.y=0;wanted.normalize();
      // At a bend, the chord keeps the eye inside the path just travelled.
      back.copy(actor).sub(prior&&along<3.10?priorPoint(along-3.10):point(along-3.10));back.y=0;
      if(back.lengthSq()>.024)wanted.lerp(back.normalize(),prior?.86:.86*T.MathUtils.smoothstep(along,.12,1.10));
    }
    const gateZ=layout.stops[0].z-2.53,gateX=layout.stops[0].x-.35;
    const beyond=(gateZ-actor.z)*sign;
    if(station<=1){
      // Keep the eye on the open axis of the fixed marble arch while it
      // passes the pier. The camera may rotate, but the lens rig stays fixed.
      back.set(actor.x-gateX,0,-sign*Math.max(.35,beyond));
      const through=T.MathUtils.smoothstep(beyond,-.35,.55)*(1-T.MathUtils.smoothstep(beyond,2.50,3.55));
      wanted.lerp(back.normalize(),through);
    }
    return wanted;
  }

  function placeAnchor(actor,direction){
    anchor.copy(actor);
    const {x,z}=actor;
    // Sample the surface rather than the foot solver's frame-by-frame pelvis lift.
    let height=0;
    const spacing=.22;
    for(let i=-2;i<=2;i++)height+=(3-Math.abs(i))*layout.ground(x+i*spacing*direction.x,z+i*spacing*direction.z);
    anchor.y=height/9;
  }

  function update(dt,root,trip,station){
    if(!active)return false;
    const direction=routeDirection(root.position,trip,station);
    const nextYaw=Math.atan2(direction.x,direction.z);
    const weight=1-Math.exp(-7*dt);
    yaw=yaw===undefined?nextYaw:yaw+angleDifference(nextYaw,yaw)*weight;
    forward.set(0,0,1).applyAxisAngle(up,yaw);
    placeAnchor(root.position,forward);
    if(haveAnchor&&(manual||returning)){
      offset.subVectors(anchor,last);camera.position.add(offset);controls.target.add(offset);
    }
    if(manual&&!dragging&&trip&&performance.now()-released>680)reset();
    last.copy(anchor);haveAnchor=true;

    if(manual)controls.update();
    else {
      target.copy(anchor).addScaledVector(forward,lookAhead);target.y+=lookHeight;
      eye.copy(anchor).addScaledVector(forward,-followRadius);eye.y+=followHeight;
      if(returning){
        current.setFromVector3(offset.subVectors(camera.position,controls.target));
        fixed.setFromVector3(offset.subVectors(eye,target));
        current.theta+=angleDifference(fixed.theta,current.theta)*weight;
        current.phi=T.MathUtils.lerp(current.phi,fixed.phi,weight);
        current.radius=T.MathUtils.lerp(current.radius,fixed.radius,weight);
        controls.target.lerp(target,weight);
        camera.position.copy(offset.setFromSpherical(current)).add(controls.target);
        returning=camera.position.distanceTo(eye)>.015||controls.target.distanceTo(target)>.015;
      }else {
        controls.target.copy(target);camera.position.copy(eye);
      }
    }
    offset.copy(camera.position);
    obstacle=district.clipCamera(controls.target,camera.position);
    camera.lookAt(controls.target);
    return true;
  }

  function measure(){
    const horizontal=Math.hypot(anchor.x-camera.position.x,anchor.z-camera.position.z);
    return {horizontal,distance:anchor.distanceTo(camera.position),height:camera.position.y-anchor.y,
      pitch:Math.atan2(camera.position.y-controls.target.y,Math.hypot(camera.position.x-controls.target.x,camera.position.z-controls.target.z)),
      fov:camera.fov,zoom:camera.zoom,correction:offset.distanceTo(camera.position),returning,obstacle};
  }

  return {update,reset,measure,get active(){return active;},get manual(){return manual;},
    overview(){active=false;haveAnchor=false;},inspect(){if(!active){active=true;haveAnchor=false;}manual=true;}};
}
