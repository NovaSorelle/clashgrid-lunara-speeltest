const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function at(samples,u){
  const n=clamp(u,0,1)*(samples.length-1),i=Math.floor(n);
  return samples[i]+((samples[i+1]??samples[i])-samples[i])*(n-i);
}

// Keep the released entry phases on the sprint, brake and stop clips.
export function planSprint(definition,walk,length,settleDistance,throughGate=false,departure){
  const segments=definition.segments, cycle=(walk.frames-1)/30, entry=.45;
  const walkLength=walk.advance.at(-1)*definition.world;
  const walkAdvance=u=>at(walk.advance,u)*definition.world;
  const tail=walkLength-walkAdvance(entry);
  const start='Sprint Start', sprint='Sprint Loop', brake='Sprint rem 0.75';
  const step='Rustige ren naar Happy Walk L', stop='Happy Walk naar idle';
  const fixed=[start,brake,step,stop].reduce((sum,key)=>sum+segments[key].distance,0);
  const jog=departure?.run;
  const jogDistance=jog?jog.advance.at(-1)*definition.world:0;
  const jogCycle=jog?(jog.frames-1)/30/1.19:0;
  const launch=departure?.startSeconds??segments[start].duration;
  const build=departure?.sprintRampSeconds??0;
  const sourceRate=segments[start].duration/launch;
  const rampPhase=t=>t*(sourceRate+(1-sourceRate)*(t/Math.max(build,.001))**2*(1-.5*t/Math.max(build,.001)));
  // Integral of smoothstep velocity from the slowed launch to full cadence.
  const rampLength=rampPhase(build);
  let best;
  const candidates=Math.floor((length-fixed)/segments[sprint].distance);
  for(let laps=candidates;laps>=1;laps--){
    const sprintLength=laps*segments[sprint].distance;
    for (const stride of [1,.99,1.01,.98,1.02,.97,1.03,.96,1.04]){
      const available=length-fixed-sprintLength*stride;
      const maxJog=jog&&!throughGate?Math.min(4,Math.floor((available-settleDistance)/jogDistance)):0;
      for(let jogLoops=0;jogLoops<=maxJog;jogLoops++){
        const distance=available-jogLoops*jogDistance;
        if(distance<settleDistance || distance<tail*.88)continue;
        const loops=Math.max(0,Math.round((distance-tail)/walkLength));
        const rate=distance/(tail+loops*walkLength);
        if(Math.abs(rate-1)>.105 || (throughGate&&laps<2))continue;
        const total=launch+build-rampLength+laps*segments[sprint].duration+segments[brake].duration+
          jogLoops*jogCycle+segments[step].duration+cycle*(1-entry+loops)+segments[stop].duration;
        const score=total+Math.abs(rate-1)+Math.abs(stride-1)*11;
        if(!best||score<best.score)best={laps,loops,rate,stride,jogLoops,score};
      }
    }
  }
  if(!best)return null;
  const plan=[];
  let end=0,moved=0;
  function add(name,duration,distance,progress,poseTime=t=>t){
    plan.push({name,start:end,end:end+duration,p0:moved,progress,poseTime});
    end+=duration;moved+=distance;
  }
  function released(name,stride=1){
    const clip=segments[name];
    add(name,clip.duration,clip.distance*stride,t=>at(clip.advance,t/clip.duration)*stride);
  }
  const startCurve=segments[start],sprintCurve=segments[sprint];
  add(start,launch,startCurve.distance,t=>at(startCurve.advance,t/launch),t=>t*sourceRate);
  for(let i=0;i<best.laps;i++){
    if(i===0&&build){
      add(sprint,build+sprintCurve.duration-rampLength,sprintCurve.distance*best.stride,t=>
        at(sprintCurve.advance,(t<build?rampPhase(t):rampLength+t-build)/sprintCurve.duration)*best.stride,
      t=>t<build?rampPhase(t):rampLength+t-build);
    }else released(sprint,best.stride);
  }
  released(brake);
  if(jog&&best.jogLoops){
    const advance=u=>{const whole=Math.floor(u);return whole*jogDistance+at(jog.advance,u-whole)*definition.world;};
    for(let i=0;i<best.jogLoops;i++)add('run',jogCycle,jogDistance,t=>advance(.55+t/jogCycle)-advance(.55),
      t=>((.55+t/jogCycle)%1)*(jog.frames-1)/30);
  }
  released(step);
  const walkStarts=moved;
  for(let i=0;i<=best.loops;i++){
    const u=i===0?entry:0;
    add('walk',cycle*(1-u),(walkLength-walkAdvance(u))*best.rate,t=>
      (walkAdvance(u+t/cycle)-walkAdvance(u))*best.rate,t=>u*cycle+t);
  }
  released(stop);
  const frame=t=>{
    const time=t/30;
    return plan.find(clip=>time<clip.end)??plan.at(-1);
  };
  return {
    end:end*30,moveFrames:end*30,factor:best.rate,stride:best.stride,walkStarts,jogLoops:best.jogLoops,
    acceleration:launch+build,
    distance(t){const c=frame(t);return Math.min(length,c.p0+c.progress(clamp(t/30-c.start,0,c.end-c.start)));},
    parts(t){const c=frame(t);return t>=end*30?[{key:'idle',f:0,w:1}]:
      [{key:c.name,f:c.poseTime(t/30-c.start)*30,w:1}];},
    contactClips:jog?{walk,run:jog}:{walk},
  };
}

