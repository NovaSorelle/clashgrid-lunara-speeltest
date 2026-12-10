// Arrival state and media playback never write campaign rewards.
export function createEncounter(profile, config, {owner, save}) {
  const values=profile.encounters;
  let phase=values[config.id]==='present'||values[config.id]==='pending'?'present':'unseen';
  function remember(value){
    if(owner)return;
    values[config.id]=value;
    save();
  }
  return {
    get phase(){return phase;},
    get needsArrival(){return phase==='unseen';},
    pending(){
      if(phase!=='unseen')return false;
      phase='pending';
      remember('pending');
      return true;
    },
    play(){
      if(phase!=='pending')return false;
      phase='playing';
      return true;
    },
    continue(){
      if(!['pending','playing'].includes(phase))return false;
      phase='present';
      remember('present');
      return true;
    },
    reset(){
      if(owner)phase='unseen';
    },
    show(){
      phase='present';
      remember('present');
    },
  };
}

export function cinematicOverlay(root,config,{finish,report}) {
  const video=root.querySelector('#arrival-video');
  const skip=root.querySelector('#arrival-skip');
  const passage=root.querySelector('#arrival-passage');
  const lessMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let stage='idle',time=0,settle=0,buffer=0,epoch=0,attached=false,started=false;
  let lastVideoTime=0,stalled=0,reason=null;
  function preload(){
    if(attached||!config.video)return;
    attached=true;
    video.src=config.video;
    video.preload='auto';
  }
  function stopVideo(){
    video.pause();
    video.classList.remove('show');
  }
  function fallback(why){
    if(stage!=='arming'&&stage!=='video')return;
    if(config.fallback==='guardian-present'){
      resolve(why);
      return;
    }
    if(stage==='video')time=Math.min(config.duration,video.currentTime);
    stopVideo();
    stage='live';
    reason=why;
    report('cinematic-live');
  }
  function resolve(why='afgespeeld'){
    if(stage==='idle'||stage==='settle')return;
    stage='settle';
    reason=why;
    time=config.duration;
    settle=0;
    stopVideo();
    skip.hidden=true;
    report('cinematic-einde');
  }
  function clear(){
    stopVideo();
    video.removeAttribute('src');
    video.load();
    attached=false;
    stage='idle';
    root.classList.remove('cinematic');
    skip.hidden=true;
    passage.hidden=true;
  }
  video.addEventListener('playing',()=>{
    if(stage!=='arming')return;
    stage='video';
    started=true;
    lastVideoTime=video.currentTime;
    video.classList.add('show');
    report('cinematic-video');
  });
  video.addEventListener('error',()=>fallback('videofout'));
  video.addEventListener('ended',()=>{
    if(stage!=='video')return;
    if(video.currentTime<config.duration*.85)fallback('video-eindigde-te-vroeg');
    else resolve();
  });
  skip.addEventListener('click',()=>resolve('overgeslagen'));
  document.addEventListener('visibilitychange',()=>{
    if(stage!=='video'&&stage!=='arming')return;
    if(document.hidden)video.pause();
    else video.play().catch(()=>fallback('hervatten-geweigerd'));
  });
  return {
    preload,
    start({useVideo=true,skipImmediately=false}={}){
      if(stage!=='idle')return false;
      const run=++epoch;
      time=buffer=settle=stalled=0;
      started=false;
      reason=null;
      root.classList.add('cinematic');
      skip.hidden=false;
      passage.hidden=false;
      stage='live';
      if(skipImmediately){resolve('overgeslagen');}
      else if(lessMotion.matches){
        resolve('verminderde-beweging');
      }else if(useVideo&&config.video){
        stage='arming';
        preload();
        if(video.readyState>=1&&video.currentTime!==0)video.currentTime=0;
        video.muted=true;
        video.play().catch(()=>{if(epoch===run)fallback('afspelen-geweigerd');});
      }else{
        if(config.fallback==='guardian-present')resolve('interactieve-bewaker');
        else{
          reason='interactieve-cinematic';
          report('cinematic-live');
        }
      }
      return true;
    },
    update(dt){
      if(stage==='arming'){
        buffer+=dt;
        if(buffer>1.1)fallback('preload-timeout');
      }else if(stage==='video'){
        const current=video.currentTime;
        time=current;
        stalled=current>lastVideoTime?0:stalled+dt;
        lastVideoTime=current;
        // Some WebKit and Chrome decoders enqueue ended after the last visible frame.
        // Once the real media clock reaches the authored end, release without waiting.
        const total=video.duration;
        if(Number.isFinite(total)&&total>=config.duration*.85&&current>=total-.060)resolve();
        else if(current>config.duration+.25||stalled>5)fallback('video-onverwachte-tijdlijn');
      }else if(stage==='live'){
        time+=dt;
        if(time>=config.duration)resolve(reason??'interactieve-cinematic');
      }else if(stage==='settle'){
        settle+=dt;
        if(settle>=.18){
          const result={reason,videoPlayed:started,seconds:time};
          clear();
          finish(result);
        }
      }
      const buffering=stage==='video'&&(video.readyState<3||video.paused);
      return {stage,progress:Math.min(1,time/config.duration),seconds:time,reason,videoPlayed:started,buffering};
    }
  };
}

// de Casteljau split preserves the approved path and tangent on both sides.
export function divideApproach(T,curve,fraction) {
  const t=curve.getUtoTmapping(fraction);
  const a=curve.v0.clone().lerp(curve.v1,t);
  const b=curve.v1.clone().lerp(curve.v2,t);
  const c=curve.v2.clone().lerp(curve.v3,t);
  const d=a.clone().lerp(b,t),e=b.clone().lerp(c,t);
  const middle=d.clone().lerp(e,t);
  return [
    new T.CubicBezierCurve3(curve.v0.clone(),a,d,middle),
    new T.CubicBezierCurve3(middle.clone(),e,c,curve.v3.clone()),
  ];
}

export function arrivalAudio(url) {
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!url||!Audio)return {unlock(){},preload(){},play(){},stop(){}};
  let context=null,clip=null,request=null,source=null,played=false;
  function settings(){
    try{return JSON.parse(window.lunaraDemoStorage.getItem('clashgrid:puzzelhof:feedback')??'{}');}
    catch{return {};}
  }
  function preload(){
    if(request||!context)return;
    request=fetch(url).then(response=>{
      if(!response.ok)throw Error('Landingsgeluid ontbreekt.');
      return response.arrayBuffer();
    }).then(data=>context.decodeAudioData(data)).then(value=>{clip=value;}).catch(()=>{});
  }
  document.addEventListener('visibilitychange',()=>{
    if(!source||!context)return;
    if(document.hidden)context.suspend().catch(()=>{});
    else context.resume().catch(()=>{});
  });
  return {
    preload,
    unlock(){
      if(settings().sound===false)return;
      context??=new Audio();
      context.resume().catch(()=>{});
      preload();
    },
    play(offset){
      const {sound,effectsVolume=.72}=settings();
      if(played||sound===false||context?.state!=='running'||!clip||offset>=clip.duration)return;
      const gain=context.createGain();
      gain.gain.value=Math.min(1,Math.max(0,Number(effectsVolume)||0))*.78;
      const node=context.createBufferSource();
      source=node;
      node.buffer=clip;
      node.connect(gain);gain.connect(context.destination);
      node.onended=()=>{node.disconnect();gain.disconnect();if(source===node)source=null;};
      node.start(0,Math.max(0,offset));
      played=true;
    },
    stop(){
      const node=source;
      source=null;
      node?.stop();
      played=false;
    }
  };
}
