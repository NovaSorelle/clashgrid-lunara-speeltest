import * as T from 'three';
import {times,weather,skies} from './profiles.js';

const clamp=T.MathUtils.clamp;
const mix=T.MathUtils.lerp;
const ease=t=>t*t*(3-2*t);

const skyFragment=`
varying vec3 ray;
uniform vec3 zenith,horizon,sunDir,moonDir,light;
uniform float opacity,clouds,clock,night,mode,optics,moonPhase,rays,dawn;
uniform sampler2D dawnClouds;
float hash(vec2 p){return fract(sin(dot(p,vec2(23.37,77.13)))*47314.73);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float fb(vec2 p){return noise(p)*.54+noise(p*2.08)*.28+noise(p*4.29)*.12+noise(p*8.15)*.06;}
void main(){
 vec3 dir=normalize(ray);float up=max(0.,dir.y),s=max(0.,dot(dir,sunDir));
 vec3 col=mix(horizon,zenith,pow(clamp((dir.y+.075)/.39,0.,1.),.76));
 if(abs(mode-2.)<.2)col+=vec3(.082,.029,.012)*exp(-up*9.);
 if(abs(mode-3.)<.2)col=mix(col,vec3(.57,.215,.18),exp(-up*7.)*.48);
 if(abs(mode-4.)<.2||abs(mode-5.)<.2)col=mix(col,vec3(.017,.027,.090),.72);
 col+=light*(pow(s,9.)*.14+pow(s,48.)*.22)*(1.-night);
 vec2 p=dir.xz/max(.13,dir.y+.21)*2.8+vec2(clock*.013,-clock*.008);
 float shape=dawn>.001?texture2D(dawnClouds,p*.15).r:fb(p);
 float thickness=smoothstep(.70-clouds*.29,.83-clouds*.20,shape)*smoothstep(-.04,.15,dir.y);
 vec3 mist=mix(zenith*.62,light*.87,smoothstep(.24,.83,shape));
 col=mix(col,mist,thickness*mix(.60,.88,clouds));
 if(dawn>.001){
  // A low, warm scattering layer and two cirrus bands keep the sky luminous without bleaching the terrain.
  float sunHalo=pow(s,14.)*exp(-abs(dir.y-sunDir.y)*3.2);
  vec3 air=mix(vec3(.58,.24,.31),vec3(1.,.51,.21),pow(s,12.));
  col=mix(col,air,dawn*sunHalo*.42);
  vec2 drift=vec2(clock*.0024,-clock*.0010);
  vec2 ribbon=vec2(dir.x+dir.z*.52,dir.y+(dir.x-dir.z)*.11);
  float cirrus=texture2D(dawnClouds,ribbon*vec2(.58,2.95)+drift+vec2(.35,.17)).r;
  float wisps=texture2D(dawnClouds,ribbon*vec2(1.05,4.42)-drift+vec2(.79,.70)).g;
  float layers=smoothstep(.45,.71,cirrus)*.64+smoothstep(.59,.79,wisps)*.36;
  float clearHorizon=smoothstep(.01,.12,dir.y)*(1.-smoothstep(.43,.75,dir.y));
  vec3 edges=mix(vec3(.43,.24,.43),vec3(.99,.52,.33),clamp(sunHalo*.86+layers*.33,0.,1.));
  col=mix(col,edges,clearHorizon*layers*dawn*.65);
 }
 col+=light*smoothstep(.99935,.99970,s)*(1.-night)*(1.-thickness*.80)*1.45;
 float m=dot(dir,moonDir);vec3 phaseDir=normalize(moonDir+vec3((moonPhase-.5)*.11,.008,0));
 float moon=smoothstep(.9991,.99927,m)*smoothstep(.9988,.99925,dot(dir,phaseDir));
 col+=vec3(.82,.86,1.)*moon*max(night,abs(mode-5.)<.2?1.9:.14)*(1.-thickness);
 vec2 cell=vec2(atan(dir.z,dir.x),asin(dir.y))*150.;
 float star=pow(max(0.,1.-length(fract(cell)-.5)*2.),5.)*step(.978,hash(floor(cell)));
 col+=star*max(night,abs(mode-4.)<.2?.94:0.)*3.*smoothstep(.02,.35,up)*(1.-thickness);
 if(abs(mode-6.)<.2){float a=sin(dir.x*7.+clock*.12)*.10+sin(dir.z*12.)*.05+.25;
  col+=vec3(.055,.54,.32)*exp(-abs(dir.y-a)*25.)*fb(dir.xz*18.);}
 if(abs(mode-7.)<.2)col+=vec3(.35,.14,.51)*pow(fb(dir.xz*3.+dir.y*2.),3.)*up;
 if(abs(mode-8.)<.2)col+=light*pow(s,24.)*(.06+.13*noise(vec2(atan(dir.y-sunDir.y,dir.x-sunDir.x)*28.,.8)))*rays;
 if(optics>1.5){float r=acos(clamp(dot(dir,-sunDir),-.999, .999));
  col+=vec3(.87,.41,.25)*exp(-abs(r-.73)*180.)*.42+vec3(.34,.57,.99)*exp(-abs(r-.718)*210.)*.38;}
 if(optics>.5&&optics<1.5)col+=vec3(.16,.18,.23)*pow(max(0.,sin(clock*.89)),72.);
 gl_FragColor=vec4(col,opacity);
 #include <colorspace_fragment>
}`;

let dawnClouds;
function dawnCloudMap(){
  if(dawnClouds)return dawnClouds;
  const size=128,rgba=new Uint8Array(size*size*4);
  const fract=x=>x-Math.floor(x);
  const hashes=new Map();
  for(const cells of [6,12,24,48])for(let channel=0;channel<2;channel++){
    const seed=1.6+channel*.61;
    const values=Float64Array.from({length:cells*cells},(_,n)=>
      fract(Math.sin(n%cells*23.37+Math.floor(n/cells)*77.13+seed)*47314.73));
    hashes.set(cells+channel,values);
  }
  function noise(x,y,cells,channel){
    const u=x*cells,v=y*cells,i=Math.floor(u),j=Math.floor(v);
    const values=hashes.get(cells+channel);
    const ix=(i+1)%cells,iy=(j+1)%cells;
    const tx=ease(fract(u)),ty=ease(fract(v));
    return mix(mix(values[j*cells+i],values[j*cells+ix],tx),mix(values[iy*cells+i],values[iy*cells+ix],tx),ty);
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,i=(y*size+x)*4;
    for(let j=0;j<2;j++){
      rgba[i+j]=255*(.56*noise(u,v,6,j)+.26*noise(u,v,12,j)+.12*noise(u,v,24,j)+.06*noise(u,v,48,j));
    }
    rgba[i+3]=255;
  }
  dawnClouds=new T.DataTexture(rgba,size,size);
  dawnClouds.wrapS=dawnClouds.wrapT=T.RepeatWrapping;
  dawnClouds.magFilter=T.LinearFilter;dawnClouds.minFilter=T.LinearMipmapLinearFilter;
  dawnClouds.generateMipmaps=true;dawnClouds.needsUpdate=true;
  return dawnClouds;
}

function atmosphere(scene){
  const uniforms={zenith:{value:new T.Color()},horizon:{value:new T.Color()},light:{value:new T.Color()},
    sunDir:{value:new T.Vector3()},moonDir:{value:new T.Vector3()},opacity:{value:0},clouds:{value:.3},
    clock:{value:0},night:{value:0},mode:{value:0},optics:{value:0},moonPhase:{value:.72},rays:{value:1},dawn:{value:0},
    dawnClouds:{value:null}};
  const material=new T.ShaderMaterial({uniforms,side:T.BackSide,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader:skyFragment});
  const globe=new T.Mesh(new T.SphereGeometry(15,28,16),material);
 globe.frustumCulled=false;globe.renderOrder=-4;globe.visible=false;
  // Keep the transparent horizon behind opaque geometry in the opaque draw batch.
  material.transparent=false;material.blending=T.CustomBlending;material.blendSrc=T.SrcAlphaFactor;
  material.blendDst=T.OneMinusSrcAlphaFactor;
  scene.add(globe);
  return {globe,uniforms};
}

const particles=['none','rain','rain-heavy','snow','leaves','ice','magic','magical-petal'];

function precipitation(scene){
  const count=240,geometry=new T.BufferGeometry(),seeds=new Float32Array(count*3);
  let seed=37;
  for(let i=0;i<seeds.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;seeds[i]=seed/4294967296;}
  geometry.setAttribute('position',new T.BufferAttribute(seeds,3));
  const uniforms={clock:{value:0},mode:{value:0},opacity:{value:0},gust:{value:0},extent:{value:9}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`uniform float clock,mode,gust,extent; varying float edge; varying float pattern;
      void main(){bool wet=mode<2.5;float fall=wet?1.90:(mode<4.5?.24:.42);vec3 p=position;
      p.y=fract(p.y-clock*fall*(.75+.48*p.z));
      p.x=fract(p.x+clock*.074*gust+(wet?.016:.07)*sin(clock+p.z*31.));
      edge=smoothstep(0.,.14,p.y)*smoothstep(1.,.80,p.y)*smoothstep(0.,.16,p.x)*smoothstep(1.,.84,p.x);
      vec4 view=modelViewMatrix*vec4(vec3((p.x-.5)*extent,p.y*5.-.75,(p.z-.5)*extent),1.);
      gl_Position=projectionMatrix*view;gl_PointSize=clamp((wet?67.:25.)/max(-view.z,.6),1.,22.);pattern=position.z;
      }`,
    fragmentShader:`uniform float mode,opacity;varying float edge,pattern;
      void main(){vec2 p=gl_PointCoord-.5;bool wet=mode<2.5;
      float a=wet?exp(-pow((p.x+.24*p.y)*19.,2.))*smoothstep(.5,.10,abs(p.y)):
        smoothstep(.49,.12,length(p))*(.82+.18*cos(p.x*19.+pattern));
      vec3 color=wet?vec3(.64,.83,1.):mode<3.5?vec3(.94,.98,1.):mode<4.5?vec3(.99,.48,.18):
        mode<5.5?vec3(.66,.93,1.):vec3(1.,.61,.91);
      gl_FragColor=vec4(color,a*opacity*edge*(wet?.60:1.));}`});
  const points=new T.Points(geometry,material);points.frustumCulled=false;points.visible=false;scene.add(points);
  return {points,uniforms};
}

function style(profile){
  const [zenith,horizon,fog,light,alt,key,ambient,reflection]=times[profile.time];
  const [clouds,haze,gust,fall,optics]=weather[profile.weather];
  const direction=profile.light.sun??[-.69,alt,-.72];
  return {colors:[zenith,horizon,fog,light].map((value,index)=>new T.Color(
    [profile.light.zenith,profile.light.horizon,profile.light.fog,profile.light.keyColor][index]??value)),
    dir:new T.Vector3(...direction).normalize(), moon:new T.Vector3(...(profile.light.moon??[.6,.47,-.5])).normalize(),
    cloud:profile.sky==='wolken'?Math.max(.66,clouds):profile.sky==='helder'?clouds*.82:clouds, haze,gust,fall,optics,
    night:clamp(-alt*1.52,0,1), mode:skies.indexOf(profile.sky),phase:profile.light.moonPhase??.72,rays:profile.light.rays??1,
    dawn:clamp(profile.light.dawn??0,0,1),
    key:(profile.light.key??key)*(1-.59*haze-.24*clouds), ambient:profile.light.ambient??ambient,
    reflection:profile.light.reflection??reflection};
}

export function bindEnvironmentRenderer(scene,{legacySky=[],applyTheme}={}){
  const {globe,uniforms:u}=atmosphere(scene),{points,uniforms:p}=precipitation(scene);
  const original=legacySky.map(object=>({object,material:object.material,opacity:object.material?.opacity??1}));
  const baseFog=scene.fog?.clone(),baseReflection=scene.environmentIntensity;
  const hemisphere=scene.children.find(o=>o.isHemisphereLight),key=scene.children.find(o=>o.isDirectionalLight);
  const baseLight=key&&{color:key.color.clone(),power:key.intensity,position:key.position.clone()};
  const baseHemisphere=hemisphere&&{color:hemisphere.color.clone(),ground:hemisphere.groundColor.clone(),power:hemisphere.intensity};
  const direction=new T.Vector3(),moon=new T.Vector3(),temper=new T.Color(),fog=new T.Color();
  const styles=new WeakMap();
  const styled=profile=>{if(!styles.has(profile))styles.set(profile,style(profile));return styles.get(profile);};
  let lastTheme;

  return function render(from,to,t,{time,camera,actor,reduced,near=false}){
    const active=t<.5?from:to;
    const a=styled(from),b=styled(to),amount=ease(t);
    const weight=mix(from.preserve?0:1,to.preserve?0:1,amount);
    const rainfallA=particles.indexOf(a.fall),rainfallB=particles.indexOf(b.fall);
    globe.visible=weight>.001;
    if(globe.visible){
      globe.position.copy(camera.position);
      [u.zenith,u.horizon,null,u.light].forEach((value,i)=>value?.value.copy(a.colors[i]).lerp(b.colors[i],amount));
      direction.copy(a.dir).lerp(b.dir,amount).normalize();moon.copy(a.moon).lerp(b.moon,amount).normalize();
      u.sunDir.value.copy(direction);u.moonDir.value.copy(moon);u.clock.value=reduced?0:time;
      u.opacity.value=weight;u.clouds.value=mix(a.cloud,b.cloud,amount);u.night.value=mix(a.night,b.night,amount);
      const state=t<.5?a:b;u.mode.value=state.mode;u.moonPhase.value=mix(a.phase,b.phase,amount);
      u.rays.value=mix(a.rays,b.rays,amount);u.dawn.value=mix(a.dawn,b.dawn,amount);
      if(u.dawn.value>.001&&!u.dawnClouds.value)u.dawnClouds.value=dawnCloudMap();
      u.optics.value=state.optics==='rainbow'?2:state.optics==='storm'&&!reduced?1:0;
    }
    for(const entry of original){
      if(!entry.material)continue;
      entry.object.visible=weight<.97;
      if(entry.material.transparent)entry.material.opacity=entry.opacity*(1-weight);
      if(entry.material.uniforms?.legacyFade)entry.material.uniforms.legacyFade.value=1-weight;
    }
    temper.copy(a.colors[3]).lerp(b.colors[3],amount);
    fog.copy(a.colors[2]).lerp(b.colors[2],amount);
    if(scene.fog&&baseFog){
      const haze=mix(a.haze,b.haze,amount);
      scene.fog.color.copy(baseFog.color).lerp(fog,weight);
      scene.fog.near=mix(baseFog.near,mix(18,3.8,haze),weight);
      scene.fog.far=mix(baseFog.far,mix(86,29,haze),weight);
    }
    scene.environmentIntensity=mix(baseReflection,mix(a.reflection,b.reflection,amount),weight);
    if(key){
      key.color.copy(baseLight.color).lerp(temper,weight);
      key.intensity=mix(baseLight.power,mix(a.key,b.key,amount),weight);
      key.position.copy(baseLight.position).lerp(direction.multiplyScalar(baseLight.position.length()),weight);
    }
    if(hemisphere){
      hemisphere.color.copy(baseHemisphere.color).lerp(fog,weight*.64);
      hemisphere.groundColor.copy(baseHemisphere.ground).lerp(temper,weight*.36);
      hemisphere.intensity=mix(baseHemisphere.power,mix(a.ambient,b.ambient,amount),weight);
    }
    const falling=rainfallA===rainfallB?rainfallA:amount<.5?rainfallA:rainfallB;
    const fallOpacity=rainfallA===rainfallB?1:Math.abs(amount*2-1);
    points.visible=!reduced&&weight>.01&&falling>0;
    if(points.visible){
      points.position.copy(actor);points.position.y+=.70;p.clock.value=time;
      p.mode.value=falling;p.gust.value=mix(a.gust,b.gust,amount);
      p.opacity.value=weight*fallOpacity*(falling===1?.45:.76);points.geometry.setDrawRange(0,near?160:240);
    }
    if(lastTheme!==active){applyTheme?.(active);lastTheme=active;}
  };
}
