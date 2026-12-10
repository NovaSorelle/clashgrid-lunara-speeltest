import * as T from 'three';
import {surfaces,soundscapes} from './profiles.js';

const timbres={marble:[1180,.085,205,.24],stone:[540,.13,127,.51],grass:[770,.18,81,.69],
  earth:[360,.135,84,.58],snow:[1580,.24,72,1.05],ice:[2300,.18,408,.45],
  crystal:[2840,.22,720,.44],wood:[710,.12,177,.68]};

export function surfaceAudio(feedback){
  let graph,noise,character=0,sceneSound=[],weatherBed=null,ambience,visibility=true,cursor=0,subtle=false;
  const events=[];
  const next=()=>{character=(Math.imul(character,1664525)+1013904223)>>>0;return character/4294967296;};
  function audioGraph(){
    graph??=feedback.audioGraph();
    if(!graph||noise)return graph;
    const audio=graph.audio;
    noise=audio.createBuffer(1,Math.floor(audio.sampleRate*1.3),audio.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=next()*2-1;
    return graph;
  }
  function tone(at,from,to,seconds,level,type='sine'){
    const {audio,effectsBus}=graph,osc=audio.createOscillator(),gain=audio.createGain();
    osc.type=type;osc.frequency.setValueAtTime(from,at);osc.frequency.exponentialRampToValueAtTime(to,at+seconds*.74);
    gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(level,at+.013);
    gain.gain.exponentialRampToValueAtTime(.0001,at+seconds);
    osc.connect(gain).connect(effectsBus);osc.start(at);osc.stop(at+seconds+.005);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  function foot(surface,side='L',strength=1){
    const data=surfaces[surface];
    if(!data||!audioGraph()||!visibility)return;
    const {audio,effectsBus}=graph,[frequency,length,pitch,grit]=timbres[data[3]],now=audio.currentTime;
    const duration=length*(.85+next()*.27),source=audio.createBufferSource(),filter=audio.createBiquadFilter();
    const envelope=audio.createGain(),pan=audio.createStereoPanner();pan.pan.value=side==='L'?-.25:.25;
    source.buffer=noise;source.playbackRate.value=.83+next()*.39;
    filter.type='bandpass';filter.frequency.value=frequency*(.85+next()*.32);filter.Q.value=1.05;
    envelope.gain.setValueAtTime(.0001,now);envelope.gain.exponentialRampToValueAtTime(.095*grit*strength,now+.017);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+duration);
    source.connect(filter).connect(envelope).connect(pan).connect(effectsBus);
    source.start(now,next()*.85);source.stop(now+duration+.01);
    source.onended=()=>{source.disconnect();filter.disconnect();envelope.disconnect();pan.disconnect();};
    tone(now+.007,pitch*1.05,pitch*.68,duration,.055*strength,'triangle');
    if(data[3]==='crystal'||data[3]==='ice')tone(now+.021,pitch*2.7,pitch*2.18,duration,.018*strength);
    if(events.length===96)events.shift();
    events.push({surface,foot:side,at:now});
  }
  function bed(channel,level){
    const {audio,effectsBus}=graph,source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    source.buffer=noise;source.loop=true;source.playbackRate.value=channel==='rain'?1.09:.61;
    filter.type='bandpass';filter.Q.value=.49;
    filter.frequency.value={rain:1500,water:900,leaves:420,wind:235,ice:1050,bells:660}[channel]??620;
    gain.gain.value=0;gain.gain.setTargetAtTime(level,audio.currentTime,.61);
    source.connect(filter).connect(gain).connect(effectsBus);source.start(0,next()*.85);
    return {gain,source};
  }
  function fade(layer){
    const now=graph.audio.currentTime;
    layer.gain.gain.setTargetAtTime(0,now,.55);layer.source.stop(now+2.55);
    layer.source.onended=()=>{layer.source.disconnect();layer.gain.disconnect();};
  }
  function select(profile,reduced){
    subtle=reduced;
    if(!audioGraph())return;
    const key=visibility&&!profile.preserve?profile.ambience:null;
    const wet=visibility&&!profile.preserve&&['regen','zware-regen','onweer','regenboog'].includes(profile.weather);
    if(wet&&!weatherBed)weatherBed=bed('rain',.056);
    if(!wet&&weatherBed){fade(weatherBed);weatherBed=null;}
    if(ambience===key)return;
    sceneSound.forEach(fade);sceneSound=[];ambience=key;
    if(!key)return;
    const channel=soundscapes[key][0];
    sceneSound=[bed(channel,channel==='water'?.054:.044)];
  }
  let nextCall=0;
  return {foot,select,events,visible(show){visibility=show;},update(distance){
    if(!ambience||!visibility||document.hidden||!graph)return;
    const {audio}=graph,now=audio.currentTime;
    if(ambience==='water-ochtend'&&sceneSound[0]){
      const gain=sceneSound[0].gain.gain,target=.026+.06/(1+(distance*.16)**2);
      if(Math.abs(gain.value-target)>.009)gain.setTargetAtTime(target,now,.26);
    }
    if(now<nextCall||subtle)return;
    nextCall=now+3.1+next()*4;
    if(soundscapes[ambience][1]==='birds'){
      const pitch=1740+next()*610;
      for(let i=0;i<3;i++)tone(now+i*.16,pitch+i*190,pitch*.72+i*155,.12,.028/(1+i*.36));
    }else if(soundscapes[ambience][1]==='bells'){
      tone(now,770+(cursor++%3)*161,760,.68,.018);
    }
  }};
}

export function surfaceMaterials(marble,env) {
  const materials=new Map();
  return function material(id){
    if(materials.has(id))return materials.get(id);
    if(id==='marmer')return marble;
    const [base,dark,roughness]=surfaces[id],frost=id==='ijs'||id==='sneeuw';
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,256,256);
    let seed=381;
    const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<3500;i++){
      ctx.globalAlpha=.06+rand()*.21;ctx.fillStyle=i%3?dark:'#fffff0';
      const w=id==='hout'?1+rand()*2:1+rand()*5;
      ctx.fillRect(rand()*256,rand()*256,w,id==='hout'?9+rand()*88:1+rand()*4);
    }
    if(['hout','natuursteen','ijs','kristal'].includes(id)){
      ctx.strokeStyle=dark;
      for(let i=0;i<34;i++){
        const x=rand()*256,y=rand()*256;
        ctx.globalAlpha=.16+rand()*.36;ctx.lineWidth=.5+rand()*1.7;ctx.beginPath();ctx.moveTo(x,y);
        ctx.lineTo(x+(id==='hout'?2:rand()*90-40),y+5+rand()*25);ctx.lineTo(x+(id==='hout'?1:rand()*70-40),y+33+rand()*68);ctx.stroke();
      }
    }
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
    const result=new T.MeshPhysicalMaterial({map:texture,roughness,metalness:id==='goud'?.72:.08,
      envMap:env,envMapIntensity:frost?.95:.53,clearcoat:Math.max(.06,1-roughness*1.4),clearcoatRoughness:.22,
      normalMap:id==='natuursteen'?marble.normalMap:null,normalScale:new T.Vector2(.27,.27),side:T.DoubleSide});
    materials.set(id,result);return result;
  };
}

export function soleContacts(sample,resolve,play){
  let planted=[false,false],last=[-1,-1];
  return {reset(){planted=[false,false];last=[-1,-1];},update(now){
    for(let index=0;index<2;index++){
      const sole=sample(index);
      if(sole.gap>.038){planted[index]=false;continue;}
      if(planted[index]||sole.gap>.018||now-last[index]<.17)continue;
      planted[index]=true;last[index]=now;
      play(resolve(sole.x,sole.z),index===0?'L':'R');
    }
  }};
}
