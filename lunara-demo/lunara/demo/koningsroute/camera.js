import * as T from 'three';

export function gardenCamera(camera,controls,district,layout){
  const at=new T.Vector3(),behind=new T.Vector3(),forward=new T.Vector3(),last=new T.Vector3();
  const wish=new T.Vector3(),anchor=new T.Vector3(),orbit=new T.Spherical(),desired=new T.Spherical();
  const candidate=new T.Vector3(),probe=new T.Vector3(),best=new T.Vector3();
  let shoulder=0,lastSign=1,dragged=false,released=-Infinity,active=false,manual=false,havePosition=false;
  controls.enablePan=false;
  controls.addEventListener('start',()=>{dragged=true;manual=true;});
  controls.addEventListener('end',()=>{dragged=false;released=performance.now();});
  function reset(){
    active=true;manual=false;released=-Infinity;
  }
  function update(dt,root,trip,station){
    if(!active)return false;
    const pos=root.position;
    if(havePosition){
      const offset=at.subVectors(pos,last);
      camera.position.add(offset);controls.target.add(offset);
    }
    last.copy(pos);havePosition=true;
    const p=trip?Math.min(1,trip.motion.distance(trip.t)/trip.length):1;
    function departure(i,sign){
      const f=T.MathUtils.clamp(i+sign*.17,0,layout.stops.length-1);
      const dir=layout.tangent(f).multiplyScalar(sign);
      // The final terrace looks across the court to the royal pavilion.
      if(i===layout.stops.length-1&&sign>0)dir.applyAxisAngle(new T.Vector3(0,1,0),.44);
      return dir;
    }
    const future=departure(station,lastSign);
    if(trip){
      lastSign=trip.to<trip.from?-1:1;
      const direction=trip.curve.getTangentAt(p);
      const look=trip.curve.getPointAt(Math.min(1,p+1.55/trip.length));
      forward.subVectors(look,pos);forward.y=0;
      if(forward.lengthSq()<.001)forward.copy(direction);
      forward.normalize().lerp(direction,.28);
      if(p>.76){
        const ahead=departure(trip.to,lastSign);
        forward.lerp(ahead,T.MathUtils.smoothstep(p,.76,.98));
      }
    }else forward.copy(future);
    forward.y=0;forward.normalize();
    anchor.copy(pos).addScaledVector(forward,.55);anchor.y+=.68;
    const tall=camera.aspect<.87;
    const quiet=!dragged&&(!manual||trip&&performance.now()-released>680);
    if(quiet){
      manual=false;
      const distance=tall?3.72:4.15;
      wish.copy(forward).multiplyScalar(-distance);
      if(trip&&p*trip.length>.15){
        const back=Math.max(0,p-distance/trip.length);
        const along=trip.curve.getPointAt(back).sub(pos);
        along.y=0;
        if(along.lengthSq()>.02)wish.lerp(along.normalize().multiplyScalar(distance),.34*(1-T.MathUtils.smoothstep(p,.76,.97)));
      }
      wish.y=tall?1.42:1.55;
      const test=(offset,lift)=>{
        candidate.copy(anchor).add(wish);
        candidate.x-=forward.z*offset;candidate.z+=forward.x*offset;candidate.y+=lift;
        probe.copy(candidate);district.clipCamera(anchor,probe);
        return probe.distanceTo(anchor)-.22*Math.abs(offset)-.24*lift;
      };
      let reach=test(0,0);
      if(reach<wish.length()*.83){
        best.copy(wish);
        for(const [side,lift] of [[0,.82],[.72,.60],[-.72,.60],[0,1.42]]){
          const score=test(side,lift)+(side!==0&&Math.sign(side)===shoulder?.08:0);
          if(score>reach+.09){reach=score;best.subVectors(candidate,anchor);shoulder=Math.sign(side);}
        }
        wish.copy(best);
      }else shoulder=0;
      const amount=1-Math.exp(-4.3*dt);
      controls.target.lerp(anchor,1-Math.exp(-6*dt));
      orbit.setFromVector3(behind.subVectors(camera.position,controls.target));
      desired.setFromVector3(wish);
      orbit.theta+=Math.atan2(Math.sin(desired.theta-orbit.theta),Math.cos(desired.theta-orbit.theta))*amount;
      orbit.phi=T.MathUtils.lerp(orbit.phi,desired.phi,amount);
      orbit.radius=T.MathUtils.lerp(orbit.radius,desired.radius,amount);
      camera.position.copy(controls.target).add(behind.setFromSpherical(orbit));
    }
    controls.update();
    district.clipCamera(controls.target,camera.position);
    camera.lookAt(controls.target);
    return true;
  }
  return {update,reset,get active(){return active;},get manual(){return manual;},overview(){active=false;havePosition=false;},inspect(){if(!active){active=true;havePosition=false;}manual=true;}};
}
