import {bindEnvironmentRenderer} from './render.js';
import {soleContacts,surfaceAudio} from './surface.js';

export function connectEnvironment(settings,{scene,legacySky,feedback,art,groundSample,origin}){
  const render=bindEnvironmentRenderer(scene,{legacySky,applyTheme:art?.apply});
  const audio=surfaceAudio(feedback);
  const {profiles,duration}=settings;
  const experiments=new Map();
  const contacts=groundSample&&soleContacts(groundSample,(x,z)=>art?.surfaceAt(x,z,active)??active.ground,audio.foot);
  let active,previous,since=0,clockEnd,lastTime=0,visible=true,blend=1,less=false;

  function setProfile(next,seconds){
    previous=active??next;active=next;since=lastTime;
    clockEnd=next.clock?Object.freeze({...next,time:next.clock.to}):null;
    if(seconds===0)previous=next;
  }

  function entered(event){
    const profile=experiments.get(event.detail.id)??profiles.get(event.detail.id);
    if(profile&&active!==profile)setProfile(profile,event.detail.animate?duration:0);
  }
  document.addEventListener('clashgrid:area-transition',entered);
  window.addEventListener('pagehide',event=>{if(!event.persisted)document.removeEventListener('clashgrid:area-transition',entered);});

  return {
    select(id){const profile=profiles.get(id);if(profile)setProfile(profile,0);},
    experiment(id,overrides){
      const source=profiles.get(id);
      if(!source)return;
      const profile=Object.freeze({...source,...overrides,preserve:false});experiments.set(id,profile);
      if(active?.area===id)setProfile(profile,duration);
    },
    get profile(){return active;},contacts,
    visible(show){visible=show;audio.visible(show);if(active)audio.select(active,true);},
    unlock(){if(active)audio.select(active,false);},
    audition(surface){audio.foot(surface);},
    evidence(){return {area:active?.area,time:active?.time,season:active?.season,weather:active?.weather,
      ground:active?.ground,crystal:active?.crystals,ambience:active?.ambience,blend,reduced:less,footsteps:[...audio.events]};},
    update(time,camera,actor,reduced){
      lastTime=time;
      if(!active||!visible)return;
      const progress=Math.min(1,(time-since)/duration);
      const phase=progress;
      blend=phase;less=reduced;
      if(phase===1&&clockEnd){
        const cycle=Math.min(1,(time-since-duration)/active.clock.seconds);
        render(active,clockEnd,cycle,{time,camera,actor,reduced,near:true});
      }else render(previous,active,phase,{time,camera,actor,reduced,near:true});
      // Start the area audio fade at the same physical signal as the title.
      audio.select(active,reduced);
      audio.update(origin?actor.distanceTo(origin):0);
    },
  };
}
