import {foreground} from './foreground.js';
import * as T from 'three';
import {mesh,group,batchDetails,archBand} from './regalia.js';
const V=(...a)=>new T.Vector3(...a);
const tau=2*Math.PI;
function geo(p,uv,idx){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
export async function landscape(root,m,sector,loader,camera,branch){
 let seed=683922,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const tex=new T.TextureLoader(),tick={value:0},folder='./sector/';
 const [parts,valley,back,flow,roses,pinks,myrtle,cliffs]=await Promise.all([fetch(folder+'projection.json').then(r=>r.json()),...['vallei.webp','achterdoek.webp','stroom.png','roos.webp','roos2.webp','myrte.webp','klifgordel.webp'].map(f=>tex.loadAsync(folder+f))]);
 for(const map of [valley,back,roses,pinks,myrtle,cliffs]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;}
 const plate=map=>new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide});
 const branchPoints=branch.getSpacedPoints(72);
 const opening={
   setBack(x,z,extension){
     let closest=branchPoints[0],distance=Infinity;
     for(const p of branchPoints){
       const d=Math.hypot(p.x-x,p.z-z);
       if(d<distance){closest=p;distance=d;}
     }
     const limit=1.27+extension;
     if(distance>=limit)return {x,z};
     const dx=x-closest.x,dz=z-closest.z;
     if(distance<.001)return {x:x+limit*.7,z:z+limit*.72};
     return {x:closest.x+dx/distance*limit,z:closest.z+dz/distance*limit};
   }
 };
 const projectionFade=`
    float facing=dot(normalize(vProjectedWorld-cameraPosition),normalize(vec3(.4,.1,-1.)));
    float fade=smoothstep(.20,.65,facing)*(1.-smoothstep(1.7,8.0,cameraPosition.x));
    float edgeFade=1.-smoothstep(.42,.50,abs(vMapUv.x-.5));
    diffuseColor.a*=fade*edgeFade;
    if(diffuseColor.a<.004)discard;
 `;
 function fadeProjection(shader){
   shader.vertexShader='varying vec3 vProjectedWorld;\n'+shader.vertexShader.replace(
     '#include <worldpos_vertex>','#include <worldpos_vertex>\nvProjectedWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader='varying vec3 vProjectedWorld;\n'+shader.fragmentShader;
 }
 const scene=root.parent;
 scene.background=new T.Color('#ffeacd');
 const valleyMat=plate(valley);valleyMat.transparent=true;valleyMat.depthWrite=false;valleyMat.name='Zonnewaterval · camera';valleyMat.userData.flow=flow;
 valleyMat.onBeforeCompile=s=>{
  fadeProjection(s);
  s.uniforms.clock=tick;s.uniforms.stroom={value:flow};
  s.fragmentShader='uniform float clock; uniform sampler2D stroom;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   ${projectionFade}
   float power = texture2D(stroom,vMapUv).r;
   float t=vMapUv.y*430.+clock*5.+sin(vMapUv.x*420.+clock);
   vec2 streamUV=vMapUv+power*vec2(.0006*sin(t),.0014*cos(t));
   diffuseColor*=texture2D(map,streamUV);diffuseColor.rgb+=power*(.043+.045*sin(t));`);
 };
 const vista=group(root);vista.name='01 · DA3 projecties';
 for(const l of parts){const o=mesh(vista,geo(l.position,l.uv,l.index),valleyMat);o.name=l.name;}
 // An extended sky lining behind the discontinuities. The front facet uses the exact calibration rays.
 back.wrapS=T.MirroredRepeatWrapping;const wall=plate(back);wall.name='Beschutte zijtuinen';wall.transparent=true;wall.depthWrite=false;
 wall.onBeforeCompile=s=>{
   fadeProjection(s);
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`${projectionFade}
#include <map_fragment>`);
 };
 const h=Math.tan(77*Math.PI/360),pitch=sector.camera.pitchDown*Math.PI/180;
 const p=[],uv=[],idx=[];
 for(let k=0;k<=24;k++)for(let j=0;j<=32;j++){
  const u=j/32,v=k/24*.68;
  const r=V((2*u-1)*.75*h*2.5,(1.19-2*v)*h,-1).applyAxisAngle(V(1,0,0),-pitch);
  p.push(r.x*67,2.321+r.y*67,3.43+r.z*67);uv.push((u-.5)*2.5+.5,1-v);
  if(k*j){const i=k*33+j;idx.push(i-34,i-1,i,i-34,i,i-33);}
 }
 const backdrop=mesh(vista,geo(p,uv,idx),wall);backdrop.name='Achterdoek';backdrop.renderOrder=-2;
 const strip=group(root);strip.name='02 · Omringende tuin';
 cliffs.wrapS=T.RepeatWrapping;
 const horizon=plate(back);
 horizon.name='Omringende kliffen en watertuinen';horizon.userData.cliffs=cliffs;
 horizon.onBeforeCompile=shader=>{
   shader.uniforms.cliffAtlas={value:cliffs};
   shader.fragmentShader='uniform sampler2D cliffAtlas;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 viewPixel=texture2D(map,vMapUv);
      vec3 direction=normalize(vWorldPosition-mix(vec3(0.,0.,-6.),cameraPosition,.95+.05*smoothstep(76.,98.,cameraPosition.x)));
      float longitude=atan(direction.x,-direction.z)/6.2831853+.62;
      vec2 uvCliff=vec2(longitude,clamp(.46+asin(direction.y)*1.12,.02,.99));
      vec4 highlands=texture2D(cliffAtlas,uvCliff);
      diffuseColor*=mix(viewPixel,highlands,smoothstep(3.,16.,cameraPosition.x));`);
   shader.vertexShader='varying vec3 vWorldPosition;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWorldPosition=(modelMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader='varying vec3 vWorldPosition;\n'+shader.fragmentShader;
 };
 const ringP=[],ringUV=[],ringI=[];
 for(let i=0;i<=200;i++){
  const a=(i/200-.5)*tau;
  const x=Math.sin(a)*119,z=-6-Math.cos(a)*119,t=i/200*6+.68;
  const u=(Math.floor(t)%2?1-t%1:t%1);
  for(const [y,v] of [[-29,.37],[82,1]]){
   ringP.push(x,y,z);ringUV.push(.08+.84*u,v);
  }
  if(i){const k=i*2;ringI.push(k-2,k-1,k,k,k-1,k+1);}
 }
 mesh(strip,geo(ringP,ringUV,ringI),horizon).name='Zijpanorama';
 const deck=group(root);deck.name='03 · Ivoren wandelterras';
 const ivory=m.marble.clone();ivory.name='Zonsteen';ivory.color.set(0xfaf2e6);ivory.clearcoat=.08;ivory.roughness=.82;
 const marble=m.marble.clone();marble.name='Albast';marble.color.set(0xfff9ed);marble.clearcoat=.18;
 const gold=m.gold.clone();gold.name='Bies';gold.color.set(0xdf9a37);
 const shape=t=>{
   const pad=t<3.1?0:t<9.4?1:2;
   let cx=t<0?0:t<6.2?-.65*T.MathUtils.smoothstep(t,0,6.2):-.65+1.29*T.MathUtils.smoothstep(t,6.2,12.6);
   const d=Math.abs(t-[0,6.2,12.6][pad]);
   if(t>14.1||t< -3){const a=T.MathUtils.smoothstep(Math.abs(t-(t<0?0:12.6)),1.5,4.2);return [cx*(1-a),2.02-.88*a];}return [cx,1.24+.98*(1-T.MathUtils.smoothstep(d,.15,2.92))+.46*T.MathUtils.smoothstep(d,3.4,6)];
 };
 function ribbon(side,a,b,ma,nm,yA,yB){
  const pos=[],uv=[],id=[];
  for(let i=0;i<=217;i++){
   const t=i*.25-40,[x,w]=shape(t);
   for(const [s,y] of [[a,yA],[b,yB]]){pos.push(x+side*w*s,y,-t);uv.push((x+side*w*s)*.43,t*.43);}
   if(i){const k=i*2;id.push(...(side>0?[k-2,k-1,k,k,k-1,k+1]:[k-2,k,k-1,k,k+1,k-1]));}
  }
  const o=mesh(deck,geo(pos,uv,id),ma);o.name=nm;
 }
 for(const s of [-1,1]){
  ribbon(s,0,.922,ivory,'Beloopbaar',.015,.015);ribbon(s,.922,.944,gold,'Inleg',.015,.015);
  ribbon(s,.944,1.03,marble,'Kroonlijst',.015,.036);ribbon(s,1.03,1.03,marble,'Fundament',.036,-.74);
  ribbon(s,1.034,1.034,gold,'Waterlijst',-.085,-.145);
 }
 const wav=new T.ShaderMaterial({uniforms:{clock:tick,look:{value:back}},
 vertexShader:`varying vec3 w; void main(){vec4 a=modelMatrix*vec4(position,1.);w=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,
 fragmentShader:`uniform float clock;uniform sampler2D look;varying vec3 w;
 void main(){vec3 v=normalize(cameraPosition-w);vec2 p=w.xz;
 float a=sin(p.x*4.+p.y*9.+clock*1.1)+sin(p.y*14.-clock+p.x*2.)*.55;
 float b=sin(p.y*29.+a*2.7+clock*1.5)+sin(p.x*9.+p.y*41.+clock*.8);
 vec2 q=vec2(.5-.41*v.x,.57+.31*v.y+.012*a+.009*b);
 vec3 reflection=texture2D(look,q).rgb;
 vec3 c=mix(vec3(.008,.37,.45),vec3(.09,.77,.71),.5+.25*sin(p.x*1.2+p.y)+.11*b);
 c=mix(c,reflection,.12+.46*pow(1.-v.y,3.)); c+=.38*smoothstep(1.69,2.,b)*smoothstep(.0,.8,a);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`});
 wav.name='Rimpelend water';
 const water=mesh(root,new T.PlaneGeometry(260,240),wav,28,-.38,-34);water.rotation.x=-Math.PI/2;water.name='04 · Water';
 const stage=group(root);stage.name='05 · Tuingalerijen';
 function lathe(g,radii,mat,x,y,z,n=12){
  const o=mesh(g,new T.LatheGeometry(radii.map(([r,y])=>new T.Vector2(r,y)),n),mat,x,y,z);return o;
 }
 function pole(x,z,rise){
  const b=group(stage,x,0,z),t=rise;
  lathe(b,[[.28,-.48],[.28,.13],[.245,.19],[.24,.25],[.18,.32],[.144,t-.24],[.195,t-.2],[.255,t-.07],[.255,t],[0,t]],marble,0,0,0,16);
  for(const [y,r] of [[.18,.252],[.32,.19],[t-.19,.21],[t-.082,.26]])lathe(b,[[r,y-.024],[r+.008,y],[r,y+.024]],gold,0,0,0);
  return b;
 }
 for(const [t,h] of [[-6,2.42],[3.16,2.2],[11.3,2.5]]){
  const [x]=shape(t),r=2.54;
  const a=group(stage,x,0,-t);
  for(const s of [-1,1]){
   const b=pole(x+s*r,-t,h);
   mesh(b,new T.BoxGeometry(.61,.15,.61),marble,0,h-.006,0);
   mesh(b,new T.OctahedronGeometry(.106),m.crystalFacet,0,h-.14,.26,1,1.85,1);
   mesh(b,new T.CylinderGeometry(.41,.55,.44,12),marble,0,-.20,0);
  }
  archBand(a,r-.135,r+.134,.342,h,marble,.014);
  for(const side of [-1,1])archBand(a,r-.094,r-.055,.039,h,gold,.004,side*.18);
 }
 const premium=true;
 const wind=premium?foreground(root,shape,tick,sector,opening):null;
 let near=false;
 const bloom=plate(roses),heather=plate(pinks);heather.name="Pioen";heather.color.set(0xd0b8ff);
 bloom.name='Rozenperken';
 for(const mat of [bloom,heather]){mat.alphaTest=.51;mat.depthWrite=true;}
 const bed=group(root);bed.name='06 · Bloeilagen';
 function cut(g,x,y,z,w,h,ang,mat,flip=false){
  const o=mesh(g,new T.PlaneGeometry(w,h),mat,x,y,z);o.rotation.y=ang;
  if(flip)o.scale.x=-1;return o;
 }

 const moss=plate(myrtle);moss.color.set(0xbde2ac);moss.name='Myrte';
 const vine=plate(myrtle);vine.color.set(0xfafab9);vine.name='Laurier';
 const leafGeo=new T.IcosahedronGeometry(1,0);leafGeo.computeVertexNormals();
 const glowing=m.lampGlass.clone();glowing.name='Zonnekristal';
 const line=(a,b,r,mat)=>{
  const d=b.clone().sub(a),c=a.clone().lerp(b,.5);
  const o=mesh(stage,new T.CylinderGeometry(r,r,d.length(),8),mat,c.x,c.y,c.z);
  o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
 };
 function bouquet(x,y,z,r,side,ma=bloom){
  if(premium&&near){rand();rand();return}
  if(z<-11.7&&y<2.1){
    const moved=opening.setBack(x,z,.55*r+.07);x=moved.x;z=moved.z;
  }
  mesh(bed,leafGeo,rand()>.57?vine:moss,x,y-r*.11,z,r*.48,r*.28,r*.46);
  const a=rand()*.57;
  for(const rot of [a,a+Math.PI*.5]){
    const o=cut(bed,x,y+.03*r,z,r,r*.75,rot,ma,side>0);o.rotation.x=-.14;
  }
 }
 for(const s of [-1,1]){
  near=true;
  for(let i=0;i<77;i++){
   const t=-7+i*.285,[cx,w]=shape(t),r=.56+rand()*.36;
   const x=cx+s*(w+.24+rand()*.24);
   const y=.18+.19*Math.sin(t*1.35+s)+rand()*.18;
   if(!premium||t< -4.5)mesh(bed,leafGeo,moss,x,y*.26-.29,-t,.52,.52,.52);
   if(t>14.9||t< -4.7)continue;
   bouquet(x,y,-t,r,s,Math.sin(t*.92+s)>.1?heather:bloom);
   if(i%3===0)bouquet(x+s*.36,y+.16,-t,r*1.16,s);
  }
  for(const t of [-6,3.16,11.3]){
   near=t>0;
   const [x]=shape(t),px=x+s*2.54;
   for(let j=0;j<20;j++){
    const a=1.1+j*.29,r=.27+.14*rand();
    bouquet(px+Math.cos(a)*.23,j*.131,-t+Math.sin(a)*.214,r,s,j%4?bloom:heather);
   }
   for(let i=0;i<18;i++){
    const a=i/17*1.22;
    bouquet(x+s*2.59*Math.cos(a),(t===3.16?2.2:t>5?2.5:2.42)+2.59*Math.sin(a),-t,.46+rand()*.34,s,i%4?heather:bloom);
   }
  }
  near=false;
  for(let i=0;i<14;i++){
   const t=-10+i*2.52,x=s*(5.6+rand()*2.2),height=2.3+rand()*2.5;
   if(s>0&&t>=12.5&&t<24)continue;
   mesh(bed,leafGeo,moss,x,-.4,-t,2.24,1.46,2.3);
   for(let j=0;j<8;j++)bouquet(x+rand()*2-1,.54+rand()*.67,-t+rand()*2-1,1.8,s,i%3?bloom:heather);
   if(i%3===0){
    pole(x,-t,height);
    lathe(stage,[[.13,height],[.64,height+.23],[1.29,height+.45]],marble,x,0,-t);
   }
   if(i%3===0){
    for(let n=0;n<11;n++){
     const a=n*2.39;bouquet(x+.99*Math.cos(a),height+.34+Math.sin(a*2.7)*.53,-t+1.34*Math.sin(a),1.85+rand()*.77,s,i%2?heather:bloom);
    }
   }
  }
  for(const sign of [-1,1]){
   if(sign>0)continue;
   const start=sign>0?16.8:-4.2;
   let prev;
   for(let i=0;i<29;i++){
    const t=start+sign*i*.66,[x,w]=shape(t),px=x+s*(w-.065),y=.62;
    if(i%6===0){
     mesh(stage,new T.BoxGeometry(.37,.78,.37),marble,px,.356,-t);
     mesh(stage,new T.BoxGeometry(.401,.068,.401),gold,px,.691,-t);
     lathe(stage,[[.07,.75],[.17,.77],[.12,.85],[.21,.96],[.23,1.07]],marble,px,0,-t);
     bouquet(px,1.22,-t,.78,s);
    }else lathe(stage,[[.115,0],[.12,.08],[.07,.126],[.095,.25],[.047,.456],[.105,.52],[.112,.59]],marble,px,0,-t,8);
    const pt=V(px,y,-t);if(prev){line(prev,pt,.078,marble);line(prev.clone().add(V(0,.068,0)),pt.clone().add(V(0,.068,0)),.025,gold);}
    prev=pt;
   }
  }
 }

 // The axial promenade ends at a water balcony; the visible crossing leaves to its right.
 const balcony=group(stage,-.39,0,-14.18);
 mesh(balcony,new T.BoxGeometry(1.63,.18,.27),marble,-.36,.10);
 mesh(balcony,new T.BoxGeometry(1.63,.11,.21),marble,-.36,.66);
 mesh(balcony,new T.BoxGeometry(1.69,.035,.23),gold,-.36,.735);
 for(const x of [-1.12,-.86,-.60,-.34,-.08,.18,.42]){
   lathe(balcony,[[.064,.17],[.067,.23],[.036,.35],[.052,.48],[.043,.57],[.067,.61]],marble,x,0,0,8);
 }
 for(const x of [-1.2,.48]){
   mesh(balcony,new T.BoxGeometry(.20,.78,.26),marble,x,.39,0);
   mesh(balcony,new T.BoxGeometry(.23,.075,.29),gold,x,.794,0);
 }
 
 // A different destination when the historical camera looks back toward the start.
 const sapphire=m.roof.clone();sapphire.color.set(0x285a93);sapphire.name='Saffierdak';
 for(const [tx,tz,r] of [[0,14.4,1],[-5.7,17,.64],[5.7,17,.64]]){
   const b=group(stage,tx,0,tz,r);
   lathe(b,[[3,-1],[3,.26],[2.84,.32],[2.78,.53],[0,.54]],marble,0,0,0,24);
   for(let j=0;j<8;j++){
    const a=(j+.5)*tau/8,x=2.36*Math.cos(a),z=2.36*Math.sin(a);
    lathe(b,[[.29,.49],[.26,.78],[.16,.94],[.125,3.77],[.27,3.99],[.28,4.14]],marble,x,0,z,10);
    lathe(b,[[.16,3.72],[.25,3.82],[.28,3.92]],gold,x,0,z,10);
   }
   lathe(b,[[2.6,4],[2.9,4.2],[2.7,4.41],[2.4,4.54]],marble,0,0,0,32);
   lathe(b,[[2.93,4.22],[2.89,4.33],[2.75,4.37]],gold,0,0,0,32);
   lathe(b,[[2.55,4.50],[2.38,4.99],[2,5.48],[1.56,5.75],[.79,6.12],[.2,6.79],[0,6.85]],sapphire,0,0,0,32);
   lathe(b,[[.35,6.58],[.28,6.93],[.125,7],[.17,7.36],[0,8.29]],gold,0,0,0,16);
   mesh(b,new T.OctahedronGeometry(.54),glowing,0,2.4,0,1,1.9,1);
 }
 for(const tree of [stage,deck,bed])tree.traverse(o=>{
   if(o.isMesh&&o.geometry.attributes.position.array.some(v=>!Number.isFinite(v)))throw Error('Ongeldige geometrie '+o.material.name);
 });
 batchDetails(stage);batchDetails(bed);batchDetails(deck);
 const petals=new T.InstancedMesh(new T.CircleGeometry(.033,6),new T.MeshBasicMaterial({side:T.DoubleSide,color:0xffbbc9,toneMapped:false}),100);
 petals.name='07 · Vallende bloesem';root.add(petals);petals.frustumCulled=false;
 const tmp=new T.Object3D(),items=Array.from({length:petals.count},()=>[rand()*9-4.5,rand()*4,7-rand()*28,rand()*tau]);
 return seconds=>{
   tick.value=seconds;wind?.();
   items.forEach(([x,y,z,phi],i)=>{
    const t=seconds+phi;tmp.position.set(x+.38*Math.sin(t),4-(seconds*.34+y)%4,z+.55*Math.cos(t*.8));
    tmp.rotation.set(t,phi,t*.83);tmp.scale.set(1,.55+.23*Math.sin(phi),1);tmp.updateMatrix();petals.setMatrixAt(i,tmp.matrix);
   });petals.instanceMatrix.needsUpdate=true;
 };
}
