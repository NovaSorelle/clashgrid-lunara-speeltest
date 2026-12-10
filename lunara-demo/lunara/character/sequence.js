const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=t=>t*t*(3-2*t);
export function ramp(samples,t){let i=clamp(Math.floor(t),0,samples.length-1);return samples[i]+(samples[Math.min(i+1,samples.length-1)]-samples[i])*clamp(t-i,0,1)}
export function sequence(records,length=4.2,reverse=false){
 const C=Object.fromEntries(records.map(c=>[c.id,c])),steps=[],overlap=8;
 function add(id,frames,offset=0){const prev=steps.at(-1),start=prev?prev.end-overlap:0;steps.push({id,start,end:start+frames,offset})}
 add('idle',27);if(reverse)add('turn180',C.turn180.frames-1);
 add('start',C.start.frames-1);
 const stride=C.walk.advance.at(-1),scale=.45,repeats=Math.max(1,Math.round((length/scale-C.start.advance.at(-1)-C.stop.advance.at(-1))/stride));
 const startPhase=C.start.phaseOut||0,stopPhase=C.stop.phaseIn||0;const adjust=((stopPhase-startPhase+16+33)%33)-16;
 add('walk',repeats*33+adjust+overlap,startPhase);add('stop',C.stop.frames-1);add('idle',48);const end=steps.at(-1).end;
 function parts(t){const seen=steps.filter(s=>t>=s.start&&t<=s.end);if(!seen.length)return [{key:'idle',f:Math.max(0,t-end+48)%(C.idle.frames-1),w:1}];
 return seen.map((s,i)=>{const a=seen.length>1?ease(clamp((t-seen[1].start)/overlap,0,1)):1;let f=t-s.start+s.offset;
 if(s.id==='walk'||s.id==='idle')f%=C[s.id].frames-1;return {key:s.id,f:clamp(f,0,C[s.id].frames-1),w:seen.length>1?(i?a:1-a):1}})}
 const dist=[0];for(let i=1;i<=end;i++){let speed=0;for(const p of parts(i-.5)){const c=C[p.key],n=Math.min(c.frames-2,Math.floor(p.f));
 if(['start','walk','stop'].includes(c.id))speed+=(c.advance[n+1]-c.advance[n])*p.w;}dist[i]=dist[i-1]+Math.max(0,speed)*scale}
 const factor=length/dist.at(-1);for(let i=0;i<dist.length;i++)dist[i]*=factor;
 const turn=steps.find(s=>s.id==='turn180');
 return {end,parts,steps,factor,distance:t=>ramp(dist,t),heading:t=>turn?ramp(C.turn180.yaw,clamp(t-turn.start,0,C.turn180.frames-1))*Math.PI/180:0}
}
