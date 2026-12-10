import * as T from 'three';
import {LEVEL_ONE_DECK,LEVEL_ONE_RADIUS,stepSurface} from '../tread-profile.js';

const tau=Math.PI*2;
const soleVertices=[[49389,40446,32944,22372,7925],[32370,7002,6742,37363,21695]];
let commonDust,commonWave;

export function goldCourses(gold,center){
  return Array.from({length:3},(_,i)=>{
    const material=gold.clone(), strength={value:0}, time={value:0};
    material.name='Lichtdragende goudlijst '+(i+1);
    material.emissive.set(0xff982f);material.emissiveIntensity=.08;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{rimCharge:strength,rimClock:time,rimOrigin:{value:new T.Vector2(center.x,center.z)}});
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 rimXZ;')
        .replace('#include <project_vertex>','rimXZ=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec2 rimXZ; uniform vec2 rimOrigin; uniform float rimCharge,rimClock;')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
           vec2 offset=rimXZ-rimOrigin;float angle=atan(offset.y,offset.x);
           float crest=pow(.5+.5*cos(angle*2.-rimClock*2.7),10.);
           totalEmissiveRadiance+=rimCharge*(vec3(2.4,.78,.09)+crest*vec3(3.0,1.8,.46));`);
    };
    return {material,strength,time};
  });
}

function dustGeometry(){
  const count=82,geo=new T.BufferGeometry(),positions=new Float32Array(count*3),seeds=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    const f=n=>{const v=Math.sin(i*17.39+n)*8743.52;return v-Math.floor(v);};
    seeds.set([f(1.7),f(16.2),f(31.3)],i*3);
  }
  geo.setAttribute('position',new T.BufferAttribute(positions,3));
  geo.setAttribute('seed',new T.BufferAttribute(seeds,3));
  return geo;
}

function particleField(platform,pooled){
  const geo=pooled?(commonDust??=dustGeometry()):dustGeometry();
  const uniforms={t:{value:0},power:{value:0},peak:{value:0},still:{value:0}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`attribute vec3 seed;uniform float t,power,peak,still;varying float fade;varying vec3 tint;
      void main(){float age=fract(seed.x+t*(.24+seed.z*.24)*(1.-still));
       float a=seed.y*6.283+age*.40;float radius=mix(.92,1.72,seed.z)+peak*age*.45;
       vec3 p=vec3(cos(a)*radius,.14+age*(.20+seed.x*.50+peak*.25),sin(a)*radius);
       vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
       gl_PointSize=clamp((16.+seed.z*16.)/-mv.z,1.,9.);
       fade=sin(age*3.14159)*power*(1.-still*.82);tint=seed.z>.67?vec3(2.35,.49,3.8):vec3(4.,2.15,.42);}`,
    fragmentShader:`varying float fade;varying vec3 tint;void main(){vec2 p=(gl_PointCoord-.5)*2.;
      float r=dot(p,p);float s=exp(-r*5.)+.52*exp(-abs(p.x)*18.-abs(p.y)*2.)+.52*exp(-abs(p.y)*18.-abs(p.x)*2.);
      gl_FragColor=vec4(tint,fade*s*(1.-smoothstep(.55,1.,r)));}`
  });
  const cloud=new T.Points(geo,material);cloud.frustumCulled=false;cloud.name='Goudstof en amethistvonken';platform.add(cloud);
  if(pooled)cloud.visible=false;
  return {cloud,uniforms};
}

function waveGeometry(){
  const radii=[.03,.30,.62,.80,.838,.843,1.038,1.044,1.05,1.36,1.371,1.38,1.70,1.709,1.719,1.91,2.2,2.58];
  const positions=[],indices=[];
  for(let j=0;j<radii.length;j++){
    const r=radii[j],height=stepSurface(r)+.012;
    for(let i=0;i<=72;i++){
      const a=tau*i/72;positions.push(Math.cos(a)*r,height,Math.sin(a)*r);
      if(i<72&&j+1<radii.length){const k=j*73+i;indices.push(k,k+1,k+73,k+1,k+74,k+73);}
    }
  }
  const geo=new T.BufferGeometry();geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  return geo;
}

function travellingWave(platform,pooled){
  const geo=pooled?(commonWave??=waveGeometry()):waveGeometry();
  const u={wave:{value:-1},power:{value:0}};
  const material=new T.ShaderMaterial({uniforms:u,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 localXZ;void main(){localXZ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float wave,power;varying vec2 localXZ;void main(){float r=length(localXZ);
      float angle=atan(localXZ.y,localXZ.x);float width=.065+wave*.018;
      float d=(r-wave-.014*sin(8.*angle))/width;
      float glow=exp(-d*d)+.18*exp(-.10*d*d);
      gl_FragColor=vec4(mix(vec3(2.1,.38,1.6),vec3(4.,1.9,.35),exp(-d*d)),glow*power);}`});
  const mesh=new T.Mesh(geo,material);mesh.name='Lichtgolf op het trapmarmer';platform.add(mesh);
  if(pooled)mesh.visible=false;
  return {mesh,u};
}

export function platformMagic(platform,inlayFace,skin,center,index=0,localBounce=true){
  const point=new T.Vector3(),{courses,activeCrystal,activeJewel}=platform;
  const pooled=document.body.dataset.procedureleWereld==='1';
  let motes=pooled?null:particleField(platform.g),wave=pooled?null:travellingWave(platform.g);
  const bounced=new T.PointLight(0xffaa52,0,3.30,2);
  bounced.position.set(.49,.53,.78);if(localBounce)platform.g.add(bounced);
  const state={active:false,step:0,foot:null,contact:null,charge:0,rings:[0,0,0],arrivals:0};
  let contactTime=0,peakTime=-Infinity,lastTime,fadeFrom=0,fadeTime=-Infinity,angle=0;
  const hold=(now,step)=>{
    if(!state.active){
      state.active=true;state.step=0;contactTime=now;state.charge=Math.max(state.charge,.76);
    }
    state.step=Math.max(step,state.step);
  };
  function leave(now){
    if(!state.active)return;
    fadeTime=now;fadeFrom=state.charge;state.active=false;peakTime=-Infinity;
  }
  return {
    state,
    walk(root,destination,now){
      const radius=Math.hypot(root.position.x-center.x,root.position.z-center.z);
      if(state.active&&destination!==index&&radius>LEVEL_ONE_RADIUS+.27){leave(now);return false;}
      if(radius>LEVEL_ONE_RADIUS+.29||state.step>=3&&state.active)return false;
      // These actual skinned vertices are also used by the independent stair QA.
      // An ankle, travel percentage or time mark cannot indicate sole contact.
      root.updateMatrixWorld(true);
      const before=state.active;
      for(let leg=0;leg<soleVertices.length;leg++){
        for(const index of soleVertices[leg]){
          skin.getVertexPosition(index,point);skin.localToWorld(point);
          const r=Math.hypot(point.x-center.x,point.z-center.z);
          const h=stepSurface(r),gap=point.y-(center.y+h);
          if(h<=LEVEL_ONE_DECK+.025||gap<-.007||gap>.0025)continue;
          if(!state.active){state.foot=leg?'rechts':'links';state.contact={x:point.x,y:point.y,z:point.z,gap,vertex:index};}
          hold(now,h>.17?3:h>.11?2:1);
        }
      }
      return !before&&state.active;
    },
    arrive(now){hold(now,3);peakTime=now;state.arrivals++;},
    rest(now){hold(now,3);},
    leave,
    update(now,reduced){
      if(pooled&&lastTime!==undefined&&!state.active&&!state.charge)return;
      const dt=Math.min(.14,Math.max(0,now-(lastTime??now)));lastTime=now;
      const age=Math.max(0,now-contactTime),peakAge=now-peakTime;
      if(state.active)state.charge=Math.min(1,.76+age*.24);
      else state.charge=Math.max(0,fadeFrom*(1-T.MathUtils.smoothstep(now-fadeTime,0,.92)));
      const q=state.charge,peak=!reduced&&peakAge<1.12?Math.sin(Math.PI*Math.max(.015,peakAge)/1.12):0;
      if(!reduced)angle+=dt;
      courses.forEach(({strength,time},i)=>{
        const target=q*(state.step>i?1:.14);
        state.rings[i]=i===0?target:T.MathUtils.lerp(state.rings[i],target,1-Math.exp(-dt*12));
        strength.value=state.rings[i]*(1+.30*peak);time.value=angle;
      });
      inlayFace.emissive.set(0xffb94e);inlayFace.emissiveIntensity=.30+q*(2.80+.9*peak);
      activeJewel.emissiveIntensity=.22+q*(1.15+.65*peak);
      activeCrystal.emissiveIntensity=.10+q*(.62+.42*peak);
      bounced.intensity=q*(.84+peak*.49);
      if(pooled&&q>.02&&!motes){
        motes=particleField(platform.g,true);wave=travellingWave(platform.g,true);
      }
      if(motes){
        motes.cloud.visible=q>.02;motes.uniforms.t.value=angle;motes.uniforms.power.value=q*.85;
        motes.uniforms.peak.value=peak;motes.uniforms.still.value=reduced?1:0;
        wave.mesh.visible=peak>0;wave.u.wave.value=.18+peakAge*2.32;wave.u.power.value=peak*.89;
      }
      if(!q&&!state.active)state.step=0;
    }
  };
}
