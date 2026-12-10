import * as T from 'three';
const smooth=T.MathUtils.smoothstep;
const tau=Math.PI*2;

export function gateEffects({world,gate,platform,lighting,ground,settings}){
  const mount=new T.Group();
  mount.name='Core · ceremonie en poortmagie';
  mount.position.copy(gate.position);mount.quaternion.copy(gate.quaternion);mount.scale.copy(gate.scale);
  world.add(mount);
  const gold=new T.Color(settings.gold),violet=new T.Color(settings.violet);
  const clock={value:0}, intensity={value:0}, course={value:0};
  const silk=new T.ShaderMaterial({
    uniforms:{clock,intensity,course,gold:{value:gold},violet:{value:violet}},
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 arc;void main(){arc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 arc;uniform float clock,intensity,course;uniform vec3 gold,violet;
      void main(){
        float width=1.-abs(arc.y*2.-1.);
        float vein=pow(width,5.);
        float pulse=pow(.5+.5*cos(arc.x*19.-clock*7.),8.);
        float charge=exp(-pow((arc.x-course)*8.,2.));
        vec3 hue=mix(gold*1.6,violet*1.9,smoothstep(.15,.80,abs(sin(arc.x*7.4+clock*.30))));
        gl_FragColor=vec4(hue+vec3(3.2,1.6,.52)*vein*(pulse+.42),
          intensity*width*(.13+.28*vein+.42*charge+.17*pulse));
      }`
  });
  const strips=new T.Group();mount.add(strips);
  for(let layer=0;layer<3;layer++){
    const vertex=[],uv=[],faces=[];
    for(let i=0;i<=88;i++){
      const u=i/88,angle=Math.PI*u,amplitude=.10*Math.sin(u*19+layer*2.7);
      const r=1.77+layer*.106+amplitude;
      for(const side of [-1,1]){
        const radius=r+side*(.04+.028*Math.sin(Math.PI*u));
        vertex.push(radius*Math.cos(angle),2.30+radius*Math.sin(angle),.48+layer*.14+.22*Math.sin(6*u+layer));
        uv.push(u,(side+1)/2);
      }
      if(i){const k=i*2;faces.push(k-2,k-1,k,k-1,k+1,k);}
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertex,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(faces);
    strips.add(new T.Mesh(geometry,silk));
  }
  const position=[],color=[];
  const particles=new T.BufferGeometry();
  for(let i=0;i<104;i++){
    position.push(0,0,0);
    const tint=i%5===0?violet:gold;
    color.push(tint.r,tint.g,tint.b);
  }
  const cloudPositions=new T.Float32BufferAttribute(position,3);
  cloudPositions.setUsage(T.DynamicDrawUsage);
  particles.setAttribute('position',cloudPositions);particles.setAttribute('color',new T.Float32BufferAttribute(color,3));
  const flecks=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,
    uniforms:{energy:intensity},
    vertexShader:`varying vec3 tint;uniform float energy;void main(){tint=color;
      vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(34./max(1.,-mv.z),2.,9.);}`,
    fragmentShader:`varying vec3 tint;uniform float energy;void main(){vec2 p=(gl_PointCoord-.5)*2.;
      float light=exp(-dot(p,p)*9.)+.36*exp(-abs(p.x)*15.-abs(p.y)*3.)+.36*exp(-abs(p.y)*15.-abs(p.x)*3.);
      gl_FragColor=vec4(tint*2.7,light*energy);}`
  });
  const motes=new T.Points(particles,flecks);motes.frustumCulled=false;mount.add(motes);
  const pink=new T.MeshBasicMaterial({color:settings.petals,transparent:true,side:T.DoubleSide,depthWrite:false,opacity:0});
  const petals=new T.InstancedMesh(new T.CircleGeometry(.058,7),pink,24);
  petals.frustumCulled=false;mount.add(petals);
  const pose=new T.Object3D();
  const radial=new T.ShaderMaterial({uniforms:{age:{value:0},power:{value:0},gold:{value:gold},violet:{value:violet}},
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 floorUV;void main(){floorUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float age,power;uniform vec3 gold,violet;varying vec2 floorUV;
      void main(){vec2 p=floorUV-.5;float r=length(p)*2.;float wave=age*.92;
        float echo=exp(-pow((r-wave+.10)*22.,2.));float crest=exp(-pow((r-wave)*36.,2.));
        float lace=.48+.52*pow(.5+.5*cos(atan(p.y,p.x)*24.-r*20.),4.);
        gl_FragColor=vec4(gold*2.5*crest+violet*1.8*echo,(crest+.52*echo)*lace*power);}`
  });
  const wave=new T.PlaneGeometry(17,17,28,28);wave.rotateX(-Math.PI/2);
  const points=wave.attributes.position;
  for(let i=0;i<points.count;i++){
    const x=gate.position.x+points.getX(i),z=gate.position.z+points.getZ(i);
    points.setXYZ(i,x,ground(x,z)+.085,z);
  }
  const halo=new T.Mesh(wave,radial);halo.visible=false;world.add(halo);
  const characterLight=new T.PointLight(settings.gold,0,3.8,2);world.add(characterLight);
  mount.visible=false;
  let opening=-Infinity,crossing=-Infinity,previous=-Infinity,lockPlayed=false,restoreLock=false;
  function tint(material,amount,color){
    if(!material)return;
    material.emissive.copy(color);
    material.emissiveIntensity=amount;
  }
  return {
    celebrate(now,reduced,preview=false){
      opening=now;previous=now;lockPlayed=false;
      restoreLock=preview&&Boolean(lighting.lock?.visible);
      platform.arrive(now);
      if(!preview)lighting.unlock(!reduced);
    },
    pass(now){crossing=now;},
    update(now,{approach,actor,reduced,cues}){
      const age=now-opening,pass=now-crossing;
      const power=smooth(age,.08,.75)*(1-smooth(age,2.1,3.2));
      const crossingPower=smooth(pass,0,.24)*(1-smooth(pass,.76,1.75));
      const entering=smooth(approach,.05,1)*.52;
      const strength=Math.max(power,crossingPower,entering);
      const crest=smooth(age,.68,1.26)*(1-smooth(age,2.22,3.18));
      const scale=reduced?.30:1;
      clock.value=reduced?0:now;course.value=(Math.sin(now*1.8)+1)*.5;
      intensity.value=strength*scale*.86;
      mount.visible=intensity.value>.006;
      halo.visible=!reduced&&(power>.01||crossingPower>.02);
      radial.uniforms.power.value=.68*Math.max(power,crossingPower);
      radial.uniforms.age.value=power>.01?Math.max(0,(age-.82)/1.93):Math.max(0,pass/1.76);
      if(mount.visible&&!reduced){
        for(let i=0;i<cloudPositions.count;i++){
          const a=i*2.39996,u=(now*(.30+i%7*.025)+i*.371)%1,spread=.32+u*1.66;
          cloudPositions.setXYZ(i,Math.sin(a)*spread,1.28+u*3.1+(i%7)*.15,
            .80+Math.cos(a)*spread*.55);
        }
        cloudPositions.needsUpdate=true;
        for(let i=0;i<petals.count;i++){
          const u=(now*(.21+i%4*.02)+i*.307)%1,a=i*2.4+u*1.4;
          pose.position.set(Math.sin(a)*(1+u*1.45),.38+u*3.7,.98+Math.cos(a)*.82);
          pose.rotation.set(now*.8+i,now*.37+i*.71,now*.52+i*.4);
          pose.scale.setScalar(.54+(i%4)*.24);pose.updateMatrix();petals.setMatrixAt(i,pose.matrix);
        }
        petals.instanceMatrix.needsUpdate=true;
      }
      motes.visible=!reduced;petals.visible=!reduced;pink.opacity=strength*.51;
      const ornament=Math.max(crest,crossingPower*.58,entering*.32)*scale;
      tint(lighting.crown,ornament*2.2,gold);
      tint(lighting.number,ornament*1.67,gold);
      lighting.crystals.forEach((group,i)=>{
        const glow=smooth(age,.71+.14*i,1.02+.14*i)*(1-smooth(age,2.17,3.03));
        group.forEach(material=>tint(material,Math.max(ornament*.33,glow)*1.46*scale,violet));
      });
      lighting.fountain(Math.max(crest,crossingPower*.4)*scale);
      if(lighting.lock&&!lockPlayed&&age>=0&&age<3){
        const lift=smooth(age,1.41,2.20);
        lighting.lock.visible=age<2.2;
        lighting.lock.position.y=.80+lift*.48*scale;
        lighting.lock.rotation.y=lift*1.08*scale;
        lighting.lock.scale.setScalar(1-lift*.90);
      }
      if(age>=2.2&&!lockPlayed&&Number.isFinite(opening)){
        lockPlayed=true;
        if(lighting.lock){
          const lock=lighting.lock;
          lock.visible=restoreLock;lock.position.y=.80;lock.rotation.y=0;lock.scale.setScalar(1);
        }
      }
      if(previous<opening+1.41&&now>=opening+1.41)cues?.('lock');
      previous=now;
      characterLight.position.copy(actor.position);
      characterLight.position.y+=1.05;characterLight.intensity=reduced?0:crossingPower*2.3;
    }
  };
}

