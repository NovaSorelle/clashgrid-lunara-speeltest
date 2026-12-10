import * as T from 'three';

const tau=Math.PI*2;
function arch(r,h){
  const s=new T.Shape();
  s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,h);
  s.bezierCurveTo(r,h+r*.42,r*.5,h+r*.7,0,h+r*1.17);
  s.bezierCurveTo(-r*.5,h+r*.7,-r,h+r*.42,-r,h);s.closePath();
  return s;
}

export function distantPalace(style,floor,m){
  const palace=new T.Group();palace.position.set(3.55,floor(1,-21.6)-.09,-21.6);style.add(palace);
  const box=new T.BoxGeometry(1,1,1);
  const stone=m.marble.clone();stone.color.set(0xdac6bc);stone.roughness=.65;
  const carved=m.blush.clone();carved.color.set(0xc196a1);
  const gilt=m.gold.clone();gilt.roughness=.31;
  const domeMat=m.roof.clone();domeMat.color.set(0x51396f);domeMat.roughness=.29;
  const glass=new T.MeshStandardMaterial({color:0xf9b781,roughness:.27,metalness:.24,
    emissive:0xff9a5c,emissiveIntensity:1.55});
  const shadow=new T.MeshStandardMaterial({color:0x50335b,roughness:.77});
  function put(parent,g,mat,x,y,z,sx=1,sy=sx,sz=sx){
    const obj=new T.Mesh(g,mat);obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);parent.add(obj);return obj;
  }
  const opening=new T.ShapeGeometry(arch(.23,.70),10),frame=new T.ShapeGeometry(arch(.292,.71),10);
  function windowAt(parent,x,y,z,scale,yaw=0){
    const a=new T.Group();a.position.set(x,y,z);a.scale.setScalar(scale);a.rotation.y=yaw;parent.add(a);
    put(a,frame,gilt,0,0,.002);put(a,opening,glass,0,.025,.018);
    put(a,box,shadow,0,.36,.031,.023,.70,.02);put(a,box,gilt,0,.41,.035,.45,.025,.03);
  }
  function level(parent,r0,r1,h,y,mat,n=24){
    return put(parent,new T.CylinderGeometry(r1,r0,h,n),mat,0,y+h/2,0);
  }
  function pavilion(x,z,r,h,dome,angle){
    const g=new T.Group();g.position.set(x,0,z);g.rotation.y=angle;palace.add(g);
    level(g,r*1.09,r,.34,0,carved,12);level(g,r,r,h,.34,stone,12);
    for(const f of [.17,.56,.90,1.0])level(g,r*1.04,r*1.06,.105,h*f,carved,12);
    level(g,r*1.10,r*1.12,.08,h+.21,gilt,24);
    const shell=[[.98,0],[1.04,.07],[1.045,.16],[1,.26],[.86,.41],[.65,.55],[.43,.68],[.25,.78],[.16,.90],[.10,.99],[.002,1.10]];
    const profile=shell.map(([u,v])=>new T.Vector2(u*r,v*dome));
    const roofBase=h+.27;
    put(g,new T.LatheGeometry(profile,32),domeMat,0,roofBase,0);
    for(let i=0;i<12;i++){
      const a=i/12*tau;
      const line=new T.CatmullRomCurve3(shell.map(([u,v])=>new T.Vector3((u*r+.008)*Math.sin(a),roofBase+v*dome,(u*r+.008)*Math.cos(a))));
      put(g,new T.TubeGeometry(line,18,.018,4),gilt,0,0,0);
    }
    for(let i=0;i<8;i++){
      const a=i/8*tau;
      windowAt(g,Math.sin(a)*r*.993,h*.58,Math.cos(a)*r*.993,Math.min(r*.76,h*.33),a);
    }
    level(g,.10,.018,.48,roofBase+dome*1.09,gilt);
    put(g,new T.OctahedronGeometry(.10),m.amethyst,0,roofBase+dome*1.09+.49,0,.79,1.4,.79);
  }
  for(const [x,z,r,h,cap,angle] of [[-.5,-3.3,1.62,5.75,2.0,.13],[-4.5,-1.7,.98,3.54,1.75,.19],
    [3.45,-1.65,1.07,4.05,1.77,.13],[6.40,-2,.67,4.42,2.01,-.07],[-6.72,-3,.74,4.54,1.45,.09],
    [1.71,-4.75,.66,6.21,2.35,.2],[-2.90,-5.1,.56,6.86,2.13,.14]])pavilion(x,z,r,h,cap,angle);
  // An open gallery in front of the palace retains real sight lines through its pointed arches.
  const gal=new T.Group();gal.position.set(-.6,.02,-.35);palace.add(gal);
  put(gal,box,stone,0,.23,0,11.1,.47,1.25);
  const spandrel=new T.Shape();spandrel.moveTo(-.56,0);spandrel.lineTo(-.56,1.21);spandrel.lineTo(.56,1.21);
  spandrel.lineTo(.56,0);spandrel.lineTo(.44,0);
  spandrel.bezierCurveTo(.44,.49,.21,.69,0,.87);spandrel.bezierCurveTo(-.21,.69,-.44,.49,-.44,0);spandrel.closePath();
  const span=new T.ExtrudeGeometry(spandrel,{depth:.30,bevelEnabled:false,curveSegments:8});
  for(let i=-4;i<=4;i++){
    const x=i*1.12;
    put(gal,span,stone,x,1.42,.28);
    put(gal,box,gilt,x,2.50,.59,1.12,.048,.045);
    for(const side of [-.49,.49])put(gal,new T.CylinderGeometry(.065,.087,1.01,8),carved,x+side,.95,.45);
    windowAt(gal,x,.53,-.42,.83);
  }
  put(gal,box,domeMat,0,2.72,.05,10.65,.16,1.29);
  put(gal,box,gilt,0,2.82,.05,10.72,.044,1.31);
}

export function gardenTerraces(style,first,floor,m,fountain=false){
  const box=new T.BoxGeometry(1,1,1);
  const contour=[[.093,0],[.105,.036],[.083,.067],[.052,.101],[.052,.17],[.084,.24],[.073,.28],[.048,.32],[.062,.37],[.08,.40]];
  const spindle=new T.LatheGeometry(contour.map(([r,y])=>new T.Vector2(r,y)),10);
  const bases=[],columns=[],basesGold=[];
  const placed=(x,y,z,sx,sy,sz,a=0)=>{
    const o=new T.Object3D();o.position.set(x,y,z);o.rotation.y=a;o.scale.set(sx,sy,sz);o.updateMatrix();return o.matrix;
  };
  for(const side of [-1,1]){
    const rail=t=>new T.Vector3(first.x+side*(4.42+.064*(t-5)**2),0,first.z+2.65-t*1.14);
    for(let i=0;i<13;i++){
      const a=rail(i),b=rail(i+1),mid=a.clone().lerp(b,.5),length=a.distanceTo(b);
      if(fountain&&side>0&&mid.z<4.2&&mid.z>-5.9)continue;
      const y=floor(mid.x,mid.z)-.075,angle=Math.atan2(b.x-a.x,b.z-a.z);
      for(const [h,w,th] of [[.12,.34,.24],[.69,.24,.085],[.76,.29,.066]])bases.push(placed(mid.x,y+h,mid.z,w,th,length+.012,angle));
      basesGold.push(placed(mid.x,y+.786,mid.z,.294,.014,length,angle));
      for(const f of [.18,.52,.86]){
        const p=a.clone().lerp(b,f);columns.push(placed(p.x,y+.238,p.z,1,1,1));
      }
      if(i%3===0){
        bases.push(placed(a.x,y+.451,a.z,.36,.91,.36));
        basesGold.push(placed(a.x,y+.86,a.z,.40,.044,.40));
        const finial=new T.Mesh(new T.OctahedronGeometry(.106),m.gold);finial.position.set(a.x,y+1.01,a.z);style.add(finial);
      }
    }
  }
  for(const [transforms,geometry,mat] of [[bases,box,m.blush],[columns,spindle,m.marble],[basesGold,box,m.gold]]){
    const row=new T.InstancedMesh(geometry,mat,transforms.length);
    transforms.forEach((mx,i)=>row.setMatrixAt(i,mx));row.computeBoundingSphere();row.receiveShadow=true;row.name='Balustrade langs de tuin';style.add(row);
  }
}

// Low wooded terraces give the outer garden a skyline in every camera direction.
// The far canopy uses vertex colour and one instanced draw, including in the reflection bake.
export function woodedHorizon(world,first,floor){
  const cx=first.x,cz=first.z-11;
  const groundHeight=(r,a)=>{
    const bank=Math.exp(-((r-34)**2)/114);
    const ridge=4.15+1.23*Math.sin(a*5+.9)+1.08*Math.sin(a*9-.8)+.53*Math.cos(a*16+.4);
    return floor(cx+r*Math.sin(a),cz+r*Math.cos(a))-.76+bank*ridge;
  };
  const pos=[],rgb=[],idx=[],segments=180;
  const low=new T.Color(0x282e39),high=new T.Color(0x66748c),colour=new T.Color();
  for(let j=0;j<=13;j++){
    const r=18+j*2.7;
    for(let i=0;i<=segments;i++){
      const a=i/segments*tau,h=groundHeight(r,a);
      pos.push(cx+r*Math.sin(a),h,cz+r*Math.cos(a));
      const light=.37+.29*Math.sin(a*4+.7)+.12*Math.cos(r*.57+a*2)+h*.031;
      colour.copy(low).lerp(high,T.MathUtils.clamp(light,0,1));rgb.push(colour.r,colour.g,colour.b);
      const k=j*(segments+1)+i;
      if(i<segments&&j<13)idx.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);
    }
  }
  const land=new T.BufferGeometry();
  land.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  land.setAttribute('color',new T.Float32BufferAttribute(rgb,3));land.setIndex(idx);
  const slopes=new T.Mesh(land,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  slopes.name='Beboste heuvels buiten de paleistuin';world.add(slopes);
  const canopy=new T.IcosahedronGeometry(1,1),p=canopy.attributes.position,tones=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=1+.13*Math.sin(x*5.1+z*2)*Math.cos(3.1*y-z*4);
    p.setXYZ(i,x*w,y*w,z*w);
    const value=.66+.24*y-.13*x+.049*Math.cos(4*z+2*y);
    tones.push(value*.94,value,value*1.04);
  }
  canopy.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  const crowns=new T.InstancedMesh(canopy,new T.MeshBasicMaterial({vertexColors:true}),292);
  const palette=[0x39534f,0x405a61,0x566879,0x5c5b77,0x5b625b].map(c=>new T.Color(c)),obj=new T.Object3D();
  for(let i=0;i<crowns.count;i++){
    const a=2.39996*i,r=21.5+14*(.5+.5*Math.sin(i*12.3+.82)),s=.75+.62*(1+Math.sin(i*19.1));
    obj.position.set(cx+r*Math.sin(a),groundHeight(r,a)+.49*s,cz+r*Math.cos(a));
    obj.rotation.y=a*.79;obj.scale.set(s*(1.16+.31*Math.cos(i)),s*(.65+.21*Math.sin(i*.7)),s);obj.updateMatrix();
    crowns.setMatrixAt(i,obj.matrix);crowns.setColorAt(i,palette[i%palette.length]);
  }
  crowns.name='Gelaagde boomkruinen aan de horizon';crowns.computeBoundingSphere();world.add(crowns);
}

export function duskSky(world){
  const sky=new T.Mesh(new T.SphereGeometry(77,32,14),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 skyDir;void main(){skyDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 skyDir;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 b=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(b),hash(b+vec2(1,0)),f.x),mix(hash(b+vec2(0,1)),hash(b+1.),f.x),f.y);}
    void main(){vec3 n=normalize(skyDir);float y=smoothstep(-.05,.29,n.y);
      vec3 color=mix(vec3(.113,.087,.216),vec3(.005,.017,.089),y);
      vec2 p=n.xz/max(.13,n.y+.29)*vec2(3.2,6.5);
      float cloud=.56*noise(p)+.28*noise(p*2.08+3.)+.16*noise(p*4.4);
      color+=smoothstep(.47,.80,cloud)*vec3(.066,.065,.132)*(1.-y*.68);
      float halo=pow(max(0.,dot(n,normalize(vec3(-.096,.50,-1.)))),58.);
      color+=halo*vec3(.26,.142,.133);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  sky.name='Geschilderd avondlicht rond de 3D-tuin';sky.renderOrder=-5;world.add(sky);
}

function bakeReflection(renderer,world,first){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return;
  const cube=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType});
  const capture=new T.CubeCamera(.08,77,cube);
  capture.position.copy(first).add(new T.Vector3(.08,.98,.44));
  capture.updateMatrixWorld();
  world.updateMatrixWorld(true);
  capture.update(renderer,world);
  const filter=new T.PMREMGenerator(renderer);
  const probe=filter.fromCubemap(cube.texture);
  cube.dispose();filter.dispose();
  return probe;
}

export async function courtyardReflection(renderer,world,first,platform,materials,resource='./avondreflectie.bin',bakeOption='reflectie-bakken'){
  let texture;
  const query=new URLSearchParams(location.search);
  const {renderCompatibility}=await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/render-compatibility.js');
  const compatible=renderCompatibility(renderer);
  if(compatible){
    texture=await compatible.probe(resource.endsWith('/waterreflectie.bin')?'waterhof':'tuinpoort');
  }else if(query.has(bakeOption)&&query.has('meting')){
    const probe=bakeReflection(renderer,world,first);
    if(!probe)return;
    texture=probe.texture;
    document.querySelector('.viewport').leesLichtprobe=()=>{
      const {width,height}=probe,half=new Uint16Array(width*height*4);
      renderer.readRenderTargetPixels(probe,0,0,width,height,half);
      const bytes=new Uint8Array(half.buffer);
      let raw='';
      for(let start=0;start<bytes.length;start+=16384)raw+=String.fromCharCode(...bytes.subarray(start,start+16384));
      return {width,height,data:btoa(raw)};
    };
  }else{
    const response=await fetch(new URL(resource,import.meta.url));
    if(!response.ok)throw Error('De gebakken tuinreflectie ontbreekt.');
    const bytes=await response.arrayBuffer(),header=new DataView(bytes);
    const w=header.getUint32(0,true),h=header.getUint32(4,true);
    if(bytes.byteLength!==8+w*h*8)throw Error('De gebakken tuinreflectie is onvolledig.');
    texture=new T.DataTexture(new Uint16Array(bytes,8),w,h,T.RGBAFormat,T.HalfFloatType);
    texture.mapping=T.CubeUVReflectionMapping;
    texture.minFilter=texture.magFilter=T.LinearFilter;
    texture.colorSpace=T.LinearSRGBColorSpace;
    texture.needsUpdate=true;
  }
  for(const material of materials){
    if(!material?.isMeshStandardMaterial)continue;
    material.envMap=texture;
    material.envMapIntensity=material.metalness>.48?1.38:.94;
  }
  platform.reflection=texture;
}

export function entranceApron(style,center,stone,gold){
  const p=[],uv=[],idx=[],rails=[[],[]],margin=[[],[]];
  for(let row=0;row<=10;row++){
    const t=row/10,w=2.18+t*.91;
    for(let i=0;i<=26;i++){
      const x=w*(i/13-1),start=Math.sqrt(3.64*3.64-x*x)-.012;
      const y=center.y+.006-.31*t*t,z=center.z+start+3.45*t;
      p.push(center.x+x,y,z);uv.push(x*.57,t*2);
      if(i===0||i===26){
        const side=i===0?0:1,dir=side?-1:1;
        rails[side].push(new T.Vector3(center.x+x+.07*dir,y+.009,z));
        margin[side].push(new T.Vector3(center.x+x+.11*dir,y+.009,z));
      }
      if(row<10&&i<26){const k=row*27+i;idx.push(k,k+27,k+1,k+1,k+27,k+28);}
    }
  }
  const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const floor=new T.Mesh(geo,stone);floor.name='Marmeren toegang tot de tuin';floor.receiveShadow=true;style.add(floor);
  for(const points of [...rails,...margin])style.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),28,.008,5),gold));
}
