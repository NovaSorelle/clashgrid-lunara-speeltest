import * as T from 'three';
import {ramp} from './sequence.js';

const smooth=(x,a,b)=>T.MathUtils.smootherstep(x,a,b);
const scale=.45;

// Keep the middle of the trip at the approved cadence and amplitude. Only
// the weight and phase speed of the first and last steps are eased.
export function demoSequence(records,length=4.2,turn=false){
  const walk=records.find(r=>r.id==='walk'),stride=walk.advance.at(-1),cycle=walk.frames-1;
  const entry=turn?34:33,exit=36,rest=22,startPhase=10;
  const sampleDistance=p=>Math.floor(p/cycle)*stride+ramp(walk.advance,((p%cycle)+cycle)%cycle);
  function trial(steps){
    const phase=[startPhase],distance=[0],amp=[0];const move=steps;
    for(let i=1;i<=move;i++){
      const rampIn=smooth(i,3,entry),rampOut=smooth(move-i,2,exit);
      const bend=turn?1-smooth(distance.at(-1),.45,.99):0;
      const weight=rampIn*rampOut*(1-.49*bend);
      const cadence=(.43+.57*Math.min(rampIn,rampOut))*(1-.08*bend);
      const next=phase.at(-1)+cadence;phase.push(next);amp.push(weight);
      distance.push(distance.at(-1)+(sampleDistance(next)-sampleDistance(phase[i-1]))*scale*(amp[i-1]+weight)*.5);
    }
    return {phase,distance,amp,move};
  }
  let steps=Math.round(length/(stride*scale)*cycle+(entry+exit)*.57);
  let profile=trial(steps);
  for(let i=0;i<5;i++){
    const change=Math.round((length-profile.distance.at(-1))/(stride*scale/cycle));if(!change)break;
    steps=Math.max(entry+exit+4,steps+change);profile=trial(steps);
  }
  const {phase,distance,amp,move}=profile,factor=length/distance.at(-1);
  for(let i=1;i<distance.length;i++)distance[i]*=factor;
  function parts(t,idleOffset=0){
    t=T.MathUtils.clamp(t,0,move+rest);
    const w=t>=move?0:ramp(amp,t),f=ramp(phase,t)%cycle;
    const idleFrame=t<move/2?(idleOffset+t)%283:Math.max(0,t-move+exit)%283;
    if(w===0)return [{key:'idle',f:idleFrame,w:1}];
    if(w>=.999999)return [{key:'walk',f,w:1}];
    return [{key:'idle',f:idleFrame,w:1-w},{key:'walk',f,w}];
  }
  return {end:move+rest,idleEnd:rest+exit,steps:[{end:entry}],parts,factor,
    distance:t=>ramp(distance,t),heading:()=>0,
    label:t=>t<3?'Rust':t<entry?'Vertrekken':t<=move-exit?'Happy Walk':t<move?'Afremmen':'Rust'};
}

// Start a return trip facing the same way as at arrival. Walk a short arc
// around the platform and rejoin the existing road tangent in the other direction.
export function demoPath(coord,total,reverse,turn){
  const sample=s=>coord(reverse?total-s:s);
  if(!turn)return {length:total,at:s=>sample(s),direction:s=>sample(Math.min(total,s+.012)).sub(sample(Math.max(0,s-.012))).normalize()};
  const origin=sample(0),forward=sample(.02).sub(origin).normalize().negate();
  const side=new T.Vector3(forward.z,0,-forward.x),radius=reverse?.19:.14;
  const pts=[];
  for(let k=0;k<=24;k++){
    const a=k*Math.PI/24;
    pts.push(origin.clone().addScaledVector(forward,radius*Math.sin(a)).addScaledVector(side,radius*(1-Math.cos(a))));
  }
  for(let j=1;j<=75;j++){const s=total*j/75;pts.push(sample(s).addScaledVector(side,2*radius*(1-smooth(s,0,.92))));}
  const path=new T.CatmullRomCurve3(pts);path.arcLengthDivisions=460;
  const length=path.getLength(),u=s=>T.MathUtils.clamp(s/length,0,1);
  return {length,at:s=>path.getPointAt(u(s)),direction:s=>path.getTangentAt(u(s)),arc:Math.PI*radius};
}
