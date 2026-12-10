import {planSprint as planNormalSprint} from './movement-normal.js';
import {planSprint as planAreaSprint} from './movement.js';

export const normalLevelTravel='normal-level-travel';
export const areaTransitionTravel='area-transition-travel';

const sprint={
  validate(settings,transition){
    if(settings.scale!==.45)return ['Onbekende schaal voor sprint C.'];
    if(!transition)return [];
    const departure=transition.departure;
    if(!departure||!(departure.startSeconds>=.25&&departure.startSeconds<=.40)||
      !(departure.startSeconds+departure.sprintRampSeconds>=.5&&departure.startSeconds+departure.sprintRampSeconds<=.75))
      return ['Onbruikbare starttiming.'];
    return [];
  },
  connect(world,curves,records){
    const walk=records.find(c=>c.id==='walk');
    const run=records.find(c=>c.id==='run');
    if(!walk?.advance||!walk.contact||curves.world!==world.motion.scale||
      ['Sprint Start','Sprint Loop','Sprint rem 0.75','Rustige ren naar Happy Walk L','Happy Walk naar idle'].some(key=>!curves.segments[key]?.advance))
      throw Error('De vereiste fases voor sprint C met Happy Walk ontbreken.');
    if(world.transition&&!run?.advance)throw Error('De rootcurve voor de rustige renpas ontbreekt.');
    const departure=world.transition&&{...world.transition.departure,run};
    return {
      [normalLevelTravel]:{
        progressiveLaunch:false,
        plan:(length,reserve,passage)=>planNormalSprint(curves,walk,length,reserve,passage),
      },
      [areaTransitionTravel]:{
        progressiveLaunch:Boolean(departure),
        plan:(length,reserve,passage)=>planAreaSprint(curves,walk,length,reserve,passage,departure),
      },
    };
  },
};

export function movementAdapter(type,adapters){
  return type==='sprint'?sprint:adapters?.get(type);
}

export function connectTravel(world,curves,records,adapter){
  const provided=adapter.connect(world,curves,records),profiles={};
  for(const name of [normalLevelTravel,areaTransitionTravel]){
    if(typeof provided[name]?.plan!=='function')throw Error('Ontbrekend Core-reisprofiel: '+name);
    profiles[name]=Object.freeze({...provided[name],name});
  }
  return {
    profiles:Object.freeze(profiles),
    forLevels(fromLevel,toLevel){
      const areaFor=level=>world.areas.find(area=>level>=area.first&&level<=area.last);
      const from=areaFor(fromLevel),to=areaFor(toLevel);
      const crosses=world.transition&&from&&to&&from.id!==to.id;
      return profiles[crosses?areaTransitionTravel:normalLevelTravel];
    },
  };
}
