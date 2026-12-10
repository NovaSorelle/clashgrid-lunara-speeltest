import * as T from 'three';
import {ramp} from '/clashgrid-lunara-speeltest/lunara-demo/lunara/character/sequence.js';

// Both source clips begin on the right support. Drive translation and clip
// playback from the same unwrapped phase, including acceleration and braking.
export function gardenGait(records,length,scale,variant='gemengd',efficient=false){
  const walk=records.find(c=>c.id==='walk'),run=records.find(c=>c.id==='run');
  const cycle=c=>c.frames-1;
  const advance=(clip,p)=>Math.floor(p)*clip.advance.at(-1)+ramp(clip.advance,(p%1)*cycle(clip));
  const dist=[0],phase=[0],weight=[0],energy=[0];
  const smooth=T.MathUtils.smoothstep;
  const eager=variant==='enthousiast';
  while(dist.at(-1)<length){
    const s=dist.at(-1),left=length-s;
    const mixed=efficient?smooth(s,.98,1.72)*smooth(left,1.09,1.80):smooth(s,1.10,1.95)*smooth(left,1.30,2.0);
    // Let the jog take over while leaving the first terrace. Blend back to
    // the walk before the receiving tread so the uphill contacts carry weight.
    const eagerRun=smooth(s,.59,1.48)*smooth(left,1.42,1.94);
    const runWeight=eager?eagerRun:variant==='rennen'?1:variant==='gemengd'?mixed:0;
    const amplitude=Math.min(smooth(s,0,eager?.13:.19)*.74+.26,smooth(left,.012,.27)*.75+.25);
    const rate=(1-runWeight)/cycle(walk)+runWeight/cycle(run);
    // A quicker cadence advances both the source phase and its displacement.
    const cadence=eager?1+(.09+.10*runWeight)*smooth(s,0,.24)*smooth(left,.11,.44):variant==='vlot'?1.07:1;
    const p0=phase.at(-1),p1=p0+rate*cadence;
    const step=T.MathUtils.lerp(advance(walk,p1)-advance(walk,p0),advance(run,p1)-advance(run,p0),runWeight)*scale*amplitude;
    dist.push(s+Math.max(.0001,step));phase.push(p1);weight.push(runWeight);energy.push(amplitude);
  }
  const move=dist.length-1, factor=length/dist[move];
  for(let i=1;i<=move;i++)dist[i]*=factor;
  function parts(t,idle){
    const p=ramp(phase,t)%1,r=ramp(weight,t),a=ramp(energy,t)*(1-smooth(t,move-3,move+3));
    return [{key:'walk',f:p*cycle(walk),w:a*(1-r)},{key:'run',f:p*cycle(run),w:a*r},
      {key:'idle',f:idle%283,w:1-a}].filter(v=>v.w>.00001);
  }
  return {end:move+3,moveFrames:move,contactClips:{walk,run},factor,parts,distance:t=>ramp(dist,t)};
}
