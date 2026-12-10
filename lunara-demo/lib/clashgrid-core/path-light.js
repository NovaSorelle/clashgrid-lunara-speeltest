import * as T from 'three';

export function illuminatedPath({world,ground,color}){
  const group=new T.Group();
  group.name='Magische wandelroute';
  world.add(group);
  const fog=new T.Color(color);
  const uniforms={tick:{value:0},cursor:{value:0},strength:{value:0},tint:{value:fog},ceremony:{value:0},head:{value:0}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform float tick,cursor,strength,ceremony,head;uniform vec3 tint;
      void main(){float cross=abs(coord.y-.5)*2.;float stripes=exp(-cross*cross*5.)+.6*exp(-cross*cross*60.);
        float lead=pow(.5+.5*cos(coord.x*3.2-tick*5.2),12.);
        float tail=smoothstep(cursor-3.1,cursor-.65,coord.x);
        float current=exp(-pow((coord.x-head)*.72,2.));
        gl_FragColor=vec4(tint*(.85+1.6*lead+2.6*ceremony*current),stripes*tail*strength*(.20+.62*lead+ceremony*(.25+.68*current)));}`});
  const gold=new T.PointLight(color,0,3.8,2);
  const stableLight=document.body.hasAttribute('data-iphone-eindproef');
  (stableLight?world:group).add(gold);
  let ribbon,sparks,prepared;
  let dot;
  function sparkMaterial(){
    if(dot)return dot;
    const circle=document.createElement('canvas');circle.width=circle.height=24;
    const ctx=circle.getContext('2d'),glow=ctx.createRadialGradient(12,12,0,12,12,12);
    glow.addColorStop(0,'#fffacf');glow.addColorStop(.33,'#f9b359aa');glow.addColorStop(1,'#ffb55400');
    ctx.fillStyle=glow;ctx.fillRect(0,0,24,24);
    const texture=new T.CanvasTexture(circle);
    dot=new T.PointsMaterial({color,map:texture,size:.11,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    return dot;
  }
  let previous=0,display=0,duration=0,length=0,enhanced=false;
  function build(curve){
    const length=curve.getLength();
    const n=Math.ceil(length*18),position=[],uv=[],index=[],dots=[];
    for(const side of [-1,1]){
      const offset=position.length/3;
      for(let i=0;i<=n;i++){
        const point=curve.getPointAt(i/n),forward=curve.getTangentAt(i/n);
        for(const cross of [-1,1]){
          const x=point.x-forward.z*(side*.91+cross*.13),z=point.z+forward.x*(side*.91+cross*.13);
          position.push(x,ground(x,z)+.021,z);uv.push(i*length/n,(cross+1)/2);
        }
        if(i>0){const k=offset+i*2;index.push(k-2,k-1,k,k-1,k+1,k);}
        if(i%7===0){
          const x=point.x-forward.z*side*.92,z=point.z+forward.x*side*.92;
          dots.push(x,ground(x,z)+.10+.18*Math.sin(i*12.7)**2,z);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(index);geo.setAttribute('position',new T.Float32BufferAttribute(position,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const ribbon=new T.Mesh(geo,material);
    const points=new T.BufferGeometry();points.setAttribute('position',new T.Float32BufferAttribute(dots,3));
    return {curve,length,ribbon,sparks:new T.Points(points,sparkMaterial())};
  }
  function start(curve,celebration=false){
    ribbon?.geometry.dispose();ribbon?.removeFromParent();
    sparks?.geometry.dispose();sparks?.removeFromParent();
    const next=prepared?.curve===curve?prepared:build(curve);
    if(prepared&&next!==prepared){
      prepared.ribbon.geometry.dispose();prepared.sparks.geometry.dispose();
    }
    prepared=null;
    ({length,ribbon,sparks}=next);
    group.add(ribbon,sparks);
    uniforms.strength.value=0;previous=0;
    enhanced=celebration==='ceremony';
    duration=enhanced?3.2:celebration?2.45:0;display=duration;
    uniforms.cursor.value=0;
  }
  return {start,prepare(curve){
    if(prepared)return [];
    prepared=build(curve);
    return [prepared.ribbon,prepared.sparks];
  },update(time,dt,trip,root,quiet){
    if(!ribbon)return;
    display=Math.max(0,display-dt);
    previous+=(Number(Boolean(trip)||display>0)-previous)*(1-Math.exp(-dt*(trip?10:4)));
    uniforms.strength.value=previous*(quiet?.55:1);
    uniforms.tick.value=quiet?0:time;
    uniforms.ceremony.value=enhanced&&display>0?(quiet?.24:.95):0;
    uniforms.head.value=Math.max(0,1.30*(1-display/Math.max(duration,.001)))*length;
    if(trip)uniforms.cursor.value=trip.motion.distance(trip.t);
    sparks.visible=!quiet && previous>.02;
    sparks.material.opacity=previous*(.48+.18*Math.sin(time*5.4));
    group.visible=previous>.014;
    gold.position.copy(root.position);gold.position.y+=.36;gold.intensity=quiet||(stableLight&&!group.visible)?0:previous*1.1;
  }};
}

