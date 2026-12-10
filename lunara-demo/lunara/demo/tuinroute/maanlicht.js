import * as T from 'three';

export function moonGathering(arena, material, contact, pose, guardian) {
  const effects=new T.Group();
  effects.visible=false;
  arena.add(effects);
  const dustCount=88, positions=new Float32Array(dustCount*3);
  const particles=new T.BufferGeometry();
  particles.setAttribute('position',new T.BufferAttribute(positions,3));
  const dustMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{strength:{value:0}},
    vertexShader:`void main(){vec4 eye=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(28./-eye.z,1.5,4.2);}`,
    fragmentShader:`uniform float strength;void main(){float a=1.-smoothstep(.0,.49,length(gl_PointCoord-.5));
      gl_FragColor=vec4(.86,.64,1.,a*strength);}`
  });
  const dust=new T.Points(particles,dustMaterial);
  dust.frustumCulled=false;
  effects.add(dust);
  const floorGlow=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0},fade:{value:0}},
    vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;uniform float time;uniform float fade;
      void main(){vec2 q=(p-.5)*vec2(1.,.72);float r=length(q);
        float radius=.06+time*.28;
        float ring=exp(-pow((r-radius)*48.,2.))*smoothstep(.17,.61,time);
        float veil=exp(-r*r*31.)*(.44+.24*sin(19.*q.x+11.*q.y-time*6.)+.19*sin(32.*q.x-18.*q.y+time*2.7));
        gl_FragColor=vec4(.59,.29,1.,fade*(veil*.69+ring*.47)*(1.-smoothstep(.29,.50,length(p-.5))));}`
  });
  const crescent=new T.Mesh(new T.PlaneGeometry(7.5,5.25).rotateX(-Math.PI/2),floorGlow);
  crescent.position.set(-.33,.012,-3.93);
  effects.add(crescent);
  const smokeMaterial=floorGlow.clone();
  const mist=new T.Mesh(new T.PlaneGeometry(9.4,1.15),smokeMaterial);
  mist.position.set(0,.29,-5.7);
  effects.add(mist);
  const farMist=new T.Mesh(new T.PlaneGeometry(7.7,.74),smokeMaterial);
  farMist.position.set(-.26,.17,-7.03);
  effects.add(farMist);
  const antlerLight=new T.ShaderMaterial({
    transparent:true,depthWrite:false,alphaTest:.04,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{plate:{value:material.map},glow:{value:0}},
    vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;uniform sampler2D plate;uniform float glow;
      void main(){vec4 texel=texture2D(plate,p);float crown=smoothstep(.72,.80,p.y);
        gl_FragColor=vec4(.88,.64,1.,texel.a*crown*(.35+.65*max(texel.r,texel.b))*glow);}`
  });
  const antlers=new T.Mesh(guardian.geometry,antlerLight);
  antlers.position.copy(guardian.position);
  antlers.position.z+=.015;
  guardian.parent.add(antlers);
  antlers.visible=false;
  const smooth=T.MathUtils.smoothstep;
  return {
    show(t){
      effects.visible=true;
      antlers.visible=true;
      const fade=1-smooth(t,.69,1);
      const body=smooth(t,.25,.84);
      material.transparent=true;
      material.opacity=body;
      material.color.setRGB(.75+body*.25,.62+body*.38,1);
      contact.material.opacity=.27*smooth(t,.57,.99);
      antlerLight.uniforms.glow.value=smooth(t,.08,.28)*fade*1.72;
      floorGlow.uniforms.time.value=t;
      floorGlow.uniforms.fade.value=smooth(t,0,.24)*fade;
      mist.position.x=-.24*Math.sin(t*5);
      farMist.position.x=.55*Math.sin(t*4.1);
      smokeMaterial.uniforms.time.value=t;
      smokeMaterial.uniforms.fade.value=smooth(t,0,.3)*fade*.64;
      dustMaterial.uniforms.strength.value=smooth(t,.02,.22)*fade*.78;
      for(let i=0;i<dustCount;i++){
        const a=i*2.39996323+t*(3+i%3),r=(.35+2.55*((i*17%89)/89))*(1-smooth(t,.18,.82));
        const converged=i%11/11;
        const x=(converged-.5)*1.45,y=(i*19%83)/83*pose.height;
        positions[3*i]=Math.cos(a)*r+x;
        positions[3*i+1]=T.MathUtils.lerp(.09+(i%7)*.09,pose.spawnY+y,smooth(t,.13,.83));
        positions[3*i+2]=T.MathUtils.lerp(-4.2+Math.sin(a)*r,pose.spawnZ+.02,smooth(t,.10,.9));
      }
      particles.attributes.position.needsUpdate=true;
    },
    hide(){effects.visible=false;antlers.visible=false;},
  };
}

export function revelationSound(feedback){
  let context, output, noise;
  function unlock(){
    feedback.unlock();
    const graph=feedback.audioGraph();
    if(!graph||context)return;
    ({audio:context,effectsBus:output}=graph);
    noise=context.createBuffer(1,2*context.sampleRate,context.sampleRate);
    let sample=0,seed=14321;
    const values=noise.getChannelData(0);
    for(let i=0;i<values.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      sample=.83*sample+.17*(seed/2147483648-1);
      values[i]=sample;
    }
  }
  function layer({frequency,peak,duration,filter,timbre='sine',offset=0}){
    if(context?.state!=='running'||feedback.options.sound===false)return;
    const at=context.currentTime+offset;
    const src=filter?context.createBufferSource():context.createOscillator();
    const gain=context.createGain();
    let wire=src;
    if(filter){
      src.buffer=noise;src.loop=true;
      const eq=context.createBiquadFilter();eq.type='lowpass';eq.frequency.setValueAtTime(filter[0],at);
      eq.frequency.exponentialRampToValueAtTime(filter[1],at+duration*.77);
      src.connect(eq);wire=eq;
    }else{
      src.type=timbre;src.frequency.setValueAtTime(frequency[0],at);
      src.frequency.exponentialRampToValueAtTime(frequency[1],at+duration*.83);
    }
    wire.connect(gain);gain.connect(output);
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(peak,at+Math.min(.44,duration*.37));
    gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    src.start(at);src.stop(at+duration+.01);
    src.onended=()=>{src.disconnect();if(wire!==src)wire.disconnect();gain.disconnect();};
  }
  return {
    unlock,
    spawn(){
      layer({filter:[240,950],peak:.18,duration:2.22});
      layer({frequency:[76,158],peak:.085,duration:2.32});
      for(const [offset,note] of [[.33,440],[.58,659],[.92,880],[1.24,1318]])
        layer({frequency:[note,note*.992],peak:.032,duration:.72,offset});
      layer({frequency:[106,48],peak:.13,duration:.56,offset:1.75});
    },
    muffled(){layer({filter:[170,250],peak:.31,duration:1.02});},
    open(){
      layer({filter:[250,1550],peak:.34,duration:2.08});
      layer({frequency:[79,48],peak:.09,duration:1.5});
      layer({frequency:[277,277],peak:.04,duration:1.46,offset:.34});
      layer({frequency:[415,415],peak:.033,duration:1.69,offset:.54});
    }
  };
}

