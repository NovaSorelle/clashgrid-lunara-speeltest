import * as campaign from '/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/wereldkoppeling.js';
const [{areas:[gebied]},puzzels]=await Promise.all(
  ['./wereld.json', './puzzels.json'].map(async name=>{
    const reply=await fetch(new URL(name,import.meta.url));
    if(!reply.ok)throw Error('De publieke Tuinpoort kon niet laden.');
    return reply.json();
  }));
export {gebied};
export const haltes=gebied.slots;
export const regions=[gebied];
export const levels=haltes.map(plot=>{
  const plan=puzzels[plot.puzzle];
  if(!plan||plan.id!==plot.puzzle)throw Error('Puzzel ontbreekt voor '+plot.id);
  return {...plan,name:plot.name};
});
// The first five rewards follow the integrated demo. Later stops reuse its
// repeatable 60-dust award and the existing 100-dust milestone.
export const prizes=haltes.map((plot,i)=>campaign?campaign.completionDust(Number(plot.puzzle.slice(9))):([30,40,50,60,100][i]??((i+1)%5===0?100:60)));
export function restore(record,legacy,developer,requested) {
  const historical=['campagne-001','campagne-002','campagne-006','campagne-004','campagne-005'];
  const saved=record?.scores??Object.fromEntries(historical.map((id,i)=>[id,legacy?.stars?.[i]??0]));
  const stars=haltes.map(plot=>Number.isInteger(saved[plot.puzzle])&&saved[plot.puzzle]>0&&saved[plot.puzzle]<=3?saved[plot.puzzle]:0);
  let station=Math.max(0,haltes.findIndex(plot=>plot.id===record?.halte));
  if(developer && Number.isInteger(requested)&&requested>=1&&requested<=haltes.length)station=requested-1;
  else if(!developer&&stars.indexOf(0)>=0)station=Math.min(station,stars.indexOf(0));
  const oldTotal=[30,40,50,60,100].reduce((sum,dust,i)=>sum+(legacy?.stars?.[i]>0?dust:0),0);
  const mappedTotal=stars.reduce((sum,n,i)=>sum+(n?prizes[i]:0),0);
  const dustOffset=record?.dustOffset??(!record&&legacy?oldTotal-mappedTotal:0);
  return {stars,station,dustOffset,arrived:developer||record?.arrived===true,stock:record?.stock??legacy?.stock};
}
export function serialize(state,previous) {
  const scores={...previous?.scores};
  haltes.forEach((plot,i)=>scores[plot.puzzle]=Math.max(scores[plot.puzzle]??0,state.stars[i]));
  return {schema:1,scores,dustOffset:state.dustOffset??0,halte:haltes[state.station].id,arrived:state.arrived,stock:state.stock};
}
