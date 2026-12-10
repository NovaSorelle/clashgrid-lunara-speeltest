export function deferredArea(load) {
  let current, pending, lastProfile;
  return {
    get ready(){return Boolean(current);},
    get placement(){return current?.placement;},
    ensure(){
      if(!pending)pending=Promise.resolve().then(load).then(area=>{
        current=area;
        if(lastProfile)current.apply(lastProfile);
        return current;
      }).catch(error=>{pending=null;throw error;});
      return pending;
    },
    apply(profile){lastProfile=profile;current?.apply(profile);},
    update(time,camera){current?.update(time,camera);},
    tickShaders(time){current?.tickShaders?.(time);},
    surfaceAt(x,z,profile){return current?.surfaceAt(x,z,profile);},
  };
}
