import * as T from 'three';
import {solve} from './leg-solver.js';
import {profile} from './lunara-stride.js';
const {clamp,smootherstep:ease,lerp}=T.MathUtils;
const v=()=>new T.Vector3(), angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const sample=(values,f)=>{const i=Math.floor(f);return lerp(values[i],values[i+1]??values[i],f-i)};
export function plan(curve,yaw,p=profile,variant='D',pacing){
 const mode=['A','B','C'].includes(variant)?variant:'D';
 const jog=mode==='C'||mode==='D',cycle=jog?'run':'walk';
 const pace=mode==='A'?1:mode==='B'?1.35:mode==='C'?1.6:1.88;
 const length=curve.getLength(), d=curve.getTangentAt(0), raw=angle(Math.atan2(d.x,d.z)-yaw),delta=Math.abs(raw)>Math.PI-.01?Math.PI:raw;
 const phases=[];let end=0,dist=0;
 function add(name,rate,factor=1){
  const c=p.clips[name],duration=(c.advance.length-1)/(p.fps*rate);
  phases.push({name,c,rate,start:end,duration,offset:dist,factor});
  end+=duration;dist+=c.advance.at(-1)*p.scale*factor;
 }
 const degrees=Math.abs(delta)*180/Math.PI;
 if(degrees>25){
  const rate=degrees>135?(pacing?.reverseTurnRate??1.8*Math.min(pace,1.34)):1.55*Math.min(pace,1.34);
  add(degrees>135?'turn180':(delta>0?'left':'right')+(degrees>65?'90':'45'),rate);
 }
 const turnTime=end;
 const stride=n=>p.clips[n].advance.at(-1)*p.scale;
 const fixed=stride('start')+stride('stop');
 const steps=[];
 let lead=0;
 if(pacing){
  // Plan whole measured strides. Both the root distance and the sampled pose
  // advance through the same clip, also when a run gives way to a walk.
  const segments=pacing.segments;
  for(const segment of segments){
   const head=segment===segments[0]?stride('start'):0;
   const tail=segment===segments.at(-1)?stride('stop'):0;
   const span=(segment.until-lead)*length;
   if(!(span>0)||!['run','walk'].includes(segment.clip))throw Error('Ongeldig routeprofiel');
   const count=Math.max(1,Math.round((span-head-tail)/stride(segment.clip)));
   for(let i=0;i<count;i++){
    const rate=segment.rates?.[i]??segment.rate;
    steps.push({clip:segment.clip,rate,cue:segment.cue});
   }
   lead=segment.until;
  }
 }else{
  const count=Math.max(1,Math.round((length-fixed)/stride(cycle)));
  const rate=jog?(mode==='D'?1.84:1.57):p.walkRate*pace;
  for(let i=0;i<count;i++)steps.push({clip:cycle,rate});
 }
 const factor=length/(fixed+steps.reduce((n,step)=>n+stride(step.clip),0));
 add('start',p.entryRate*(pacing?.startPace??pace),factor);
 for(const {clip,rate,cue} of steps){
  add(clip,rate,factor);phases.at(-1).cue=cue;
 }
 add('stop',p.exitRate*(pacing?.endPace??pace),factor);
 function at(t){
  const part=phases.find(x=>t<x.start+x.duration)??phases.at(-1);
  const {name,c,start,rate,offset,factor}=part;
  const f=clamp((t-start)*rate*p.fps,0,c.advance.length-1);
  const distance=t>=end?length:offset+sample(c.advance,f)*p.scale*factor;
  const dir=curve.getTangentAt(clamp(distance/length,0,1));
  const spin=turnTime&&t<turnTime?sample(c.yaw,f)/c.yaw.at(-1):ease(t,0,.37);
  const heading=t<turnTime||(!turnTime&&t<.37)?yaw+delta*spin:Math.atan2(dir.x,dir.z);
  return {name,f,distance,heading,stance:c.contact[Math.floor(f)],rate,cue:part.cue};
 }
 const reveals=phases.filter(part=>part.cue==='reveal');
 return {length,duration:end,turnTime,laps:steps.length,factor,reverse:degrees>135,at,distance:t=>at(t).distance,
  reveal:reveals.length?{start:reveals[0].start,seconds:reveals.reduce((sum,part)=>sum+part.duration,0)}:null};
}

export function locomotion(actor,model,skin,mixer,ground,variant='full',p=profile){
 const stats={frames:0,phaseMs:0,groundMs:0,lockMs:0,ikMs:0,cameraMs:0};
 const actions={};let current,prior,blend=0,pose,hipShift=0;
 for(const name of ['idle',...Object.keys(p.clips)]){
  const clip=T.AnimationClip.findByName(model.animations,name);
  const a=actions[name]=mixer.clipAction(clip);
  a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.paused=true;a.play();a.setEffectiveWeight(0);
 }
 const legs=p.sides.map((side,i)=>{
  const joints=['UpLeg','Leg','Foot','ToeBase'].map(n=>model.scene.getObjectByName(side+n));
  const [hip,knee,ankle,toe]=joints;
  return {hip,knee,ankle,toe,joints,save:joints.map(()=>new T.Quaternion()),indices:p.indices[i],correction:v(),anchor:null};
 });
 const probe=v(),world=v(),q=v(),delta=v(),mid=v();
 let applied=false,idle=0;
 function align(dt){
  const now=performance.now();
  const x=actor.position.x,z=actor.position.z,dx=Math.sin(actor.rotation.y)*.07,dz=Math.cos(actor.rotation.y)*.07;
  let height=0;
  for(let i=-4;i<=4;i++)height+=(5-Math.abs(i))*ground(x+i*dx,z+i*dz);
  actor.position.y=height/25;actor.updateMatrixWorld(true);
  const stamp=performance.now();stats.groundMs+=stamp-now;
  let lower=0;
  for(const [i,l] of legs.entries()){
   const contact=!!pose.stance[i],a=l.ankle.getWorldPosition(world);
   let low=Infinity,idx=0;
   for(const id of l.indices){
    skin.getVertexPosition(id,probe);skin.localToWorld(probe);
    const gap=probe.y-ground(probe.x,probe.z);
    if(gap<low){low=gap;idx=id;}
   }
   if(!contact||pose.name==='idle'||(l.lastName!==pose.name&&pose.name==='start'))l.anchor=null;
   l.lastName=pose.name;
   if(contact&&pose.name!=='idle'&&!l.anchor){
    skin.getVertexPosition(idx,probe);skin.localToWorld(probe);
    l.anchor={id:idx,pos:probe.clone(),roll:l.ankle.getWorldQuaternion(new T.Quaternion())};
   }
   l.rawRoll=null;
   if(pose.name==='run'&&l.anchor){
    l.rawRoll=l.ankle.quaternion.clone();
    const local=l.knee.getWorldQuaternion(new T.Quaternion()).invert().multiply(l.anchor.roll);
    const plant=i===0?pose.f-10:(pose.f+2)%24;
    const support=ease(plant,0,2)*(1-ease(plant,6.8,11));
    l.ankle.quaternion.slerp(local,.62*support);l.ankle.updateWorldMatrix(true,true);
   }
   delta.set(0,0,0);
   if(l.anchor&&variant!=='ground'){
    skin.getVertexPosition(l.anchor.id,probe);skin.localToWorld(probe);
    delta.subVectors(l.anchor.pos,probe);delta.y=0;delta.clampLength(0,pose.name==='run'?.108:p.maxPin);
    l.correction.copy(delta);
   }else{l.correction.multiplyScalar(Math.exp(-dt*22));delta.copy(l.correction)}
   let gap=Infinity;
   for(const id of l.indices){
    skin.getVertexPosition(id,probe);skin.localToWorld(probe);
    gap=Math.min(gap,probe.y-ground(probe.x+delta.x,probe.z+delta.z));
   }
   const target=contact?clamp(.0007-gap,-.075,.095):Math.max(0,.001-gap);
   l.dy=contact?target:Math.max(target,(l.dy??0)*Math.exp(-dt*23));
   delta.y=l.dy;
   l.goal=a.clone().add(delta);
   const h=l.hip.getWorldPosition(q),k=l.knee.getWorldPosition(mid);
   const reach=h.distanceTo(k)+k.distanceTo(a)-.001;
   const lateral=(l.goal.x-h.x)**2+(l.goal.z-h.z)**2;
   lower=Math.min(lower,l.goal.y+Math.sqrt(Math.max(0,reach**2-lateral))-h.y);
  }
  const lock=performance.now();stats.lockMs+=lock-stamp;
  // During a run the pelvis must clear the support arc before toe-off.
  const jog=pose.name==='run';
  const need=Math.max(jog?-.076:-.052,lower-(jog?.003:0));
  hipShift=lerp(hipShift,need,1-Math.exp(-dt*(jog?45:29)));
  if(jog)hipShift=Math.min(hipShift,need);
  actor.position.y+=hipShift;actor.updateMatrixWorld(true);
  for(const l of legs){
   l.joints.forEach((b,j)=>l.save[j].copy(b.quaternion));
   solve(l,l.goal,l.ankle.getWorldQuaternion(new T.Quaternion()),l.toe.quaternion,1);
   if(l.rawRoll)l.save[2].copy(l.rawRoll);
  }
  applied=true;stats.ikMs+=performance.now()-lock;
 }
 function tick(dt,travel){
  const t=performance.now();stats.frames++;
  if(applied)for(const l of legs)l.joints.forEach((b,j)=>b.quaternion.copy(l.save[j]));
  if(travel){
   pose=travel.motion.at(travel.seconds);
   travel.curve.getPointAt(clamp(pose.distance/travel.length,0,1),actor.position);
   actor.rotation.y+=angle(pose.heading-actor.rotation.y);
   idle=0;
  }else{
   idle=(idle+dt)%actions.idle.getClip().duration;
   pose={name:'idle',f:idle*p.fps,stance:[1,1]};
  }
  const next=actions[pose.name];
  if(next!==current){
   if(prior)prior.setEffectiveWeight(0);
   prior=current;current=next;blend=prior?0:1;
  }
  blend=Math.min(1,blend+dt/(pose.name==='start'?.068:.115));
  current.time=pose.f/p.fps;current.setEffectiveWeight(ease(blend,0,1));
  if(prior)prior.setEffectiveWeight(1-current.getEffectiveWeight());
  mixer.update(0);stats.phaseMs+=performance.now()-t;
  if(variant==='stride'){actor.position.y=ground(actor.position.x,actor.position.z);return}
  align(dt);
 }
 return {tick,stats,pose:()=>pose};
}
