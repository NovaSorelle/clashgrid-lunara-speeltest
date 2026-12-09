import * as T from 'three';
// Adapted from the Maanfontein petal surface (ochtendtuin.js) and Tuinpoort parterre palettes.
// Folded, individually coloured leaves and cupped petals share a single opaque shader.
const tau=2*Math.PI,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const rose=[0xff86ac,0xffbbd2,0xec6d9c,0xffc7cf,0xfff1de],lilac=[0xb273df,0xe3b5fc,0xab9de6,0x948ce8,0xfff7f0,0x91caff];
export function botanical(type){
 const pos=[],col=[],idx=[],flex=[];
 function vertex(v,c,b=1,f=1){
  pos.push(...v.toArray());col.push(...new T.Color(c).multiplyScalar(b).toArray());flex.push(Math.max(0,v.y)*f);return flex.length-1;
 }
 function oval(o,r,h,tint,shade=1,n=6){
  const base=vertex(o.clone().add(V(0,-h)),tint,shade*.42);
  vertex(o.clone().add(V(0,h)),tint,shade*1.35);
  for(let i=0;i<n;i++){
   const a=tau*i/n;vertex(o.clone().add(V(r*Math.cos(a),0,r*Math.sin(a))),tint,shade*(.9+.18*Math.cos(a)));
   const k=base+2+i,j=base+2+(i+1)%n;idx.push(base,k,j,base+1,j,k);
  }
 }
 function stem(o,q,r){
  const k=flex.length;
  for(let i=0;i<4;i++){
   const a=tau*i/4,d=V(r*Math.sin(a),0,r*Math.cos(a));
   vertex(o.clone().add(d),0x22633a,.55);vertex(q.clone().addScaledVector(d,.61),0x79a746,1.1);
   const j=k+i*2,l=k+(i+1)%4*2;idx.push(j,l,l+1,j,l+1,j+1);
  }
 }
 function blade(o,a,length,width,lift,tint,isLeaf,lean=0){
  const e=V(Math.cos(a),0,Math.sin(a)),side=V(-e.z,0,e.x);
  const k=flex.length;
  // The original folded profile sampled along the ridge and outer silhouette.
  const point=(i,y)=>{
    const w=width*(.021+Math.sin(Math.PI*y)**.72*.34);
    const p=o.clone().addScaledVector(e,length*y).addScaledVector(side,w*i);
    p.y+=lift*y+length*((isLeaf?-.41:.19)*y*y+.15*i*i*Math.sin(Math.PI*y))+lean*(p.x-o.x);
    vertex(p,tint,(isLeaf?.42:.51)+y*(isLeaf?.72:.64)+(i===0?.12:-.04)+.09*Math.cos(a),isLeaf?1:1.55);
  };
  point(0,0);point(-1,.52);point(0,.54);point(1,.52);
  idx.push(k,k+1,k+2,k,k+2,k+3);
  if(isLeaf){
    point(0,1);idx.push(k+1,k+4,k+2,k+2,k+4,k+3);
  }else{
    point(-.86,.87);point(0,1);point(.86,.87);
    idx.push(k+1,k+4,k+2,k+2,k+4,k+5,k+2,k+5,k+6,k+2,k+6,k+3);
  }
 }
 function plant(x,z,h,size,turn,species){
  const o=V(x*.48,-.04,z*.48),head=V(x,h,z);stem(o,head,.012);
  for(let i=0;i<4;i++){
   const a=turn+2.4*i;blade(o.clone().lerp(head,.13+i*.15),a,.155-i*.013,.148-i*.015,.16-i*.018,[0x548948,0x729f43,0x388054,0x9ebd50][i],true);
  }
  if(species===2){
   for(let j=0;j<13;j++){
    const a=turn+j*2.39996,r=.047-j*.0023;
    oval(head.clone().add(V(Math.cos(a)*r*.77,-.21+j*.017,Math.sin(a)*r*.77)),r,r*1.14,0xffffff,.64+.045*j,5);
   }
   return;
  }
  const n=species===0?7:5;
  for(let j=0;j<n+(species===0?5:0);j++){
   const outer=j<n,a=turn+j*tau/n+.04*j;
   const s=size*(outer?1:.62)*(1+.082*Math.cos(a*4));
   blade(head,a,s,s*(species===0?1.52:1.98),s*(outer?.11:.64),0xffffff,false,.47*Math.sin(turn));
  }
  oval(head.clone().add(V(0,size*.27)),.29*size,.245*size,0xffba39,1.18);
 }
 if(type===0){plant(.016,0,.385,.132,.86,0);plant(-.15,.095,.284,.096,-1.47,1);plant(.15,-.11,.244,.098,1.7,1)}
 if(type===1){plant(0,0,.575,.09,1,2);plant(.122,.09,.345,.09,1.5,1);plant(-.123,-.092,.27,.078,2.1,1)}
 if(type===2){plant(0,0,.178,.122,1.2,1);for(let i=0;i<5;i++)blade(V(),i*2.4,.175,.19,.16,0x568b44,true)}
 if(type===3){
  oval(V(0,-.24),.495,.49,0x42774a,.83,9);
  for(let i=0;i<9;i++){
   const a=i*2.4,r=.14+.16*(i%3)/2;
   blade(V(r*.54*Math.cos(a),.08,r*.54*Math.sin(a)),a,.205,.226,.13+.14*Math.sin(a*3+1),[0x66923e,0x48835a,0x85ac4b][i%3],true);
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,arr,size] of [['position',pos,3],['color',col,3],['bend',flex,1]])g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
 g.setIndex(idx);g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function botanicalMaterial(clock){
 const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{clock},
 vertexShader:`attribute float bend;uniform float clock; varying vec3 dye;
 void main(){
   vec4 p=instanceMatrix*vec4(position,1.);
   vec3 anchor=instanceMatrix[3].xyz;
   float t=clock*1.37+dot(anchor.xz,vec2(2.42,1.49));
   p.x+=bend*.023*(sin(t)+.36*sin(1.7*t+anchor.x));
   p.z+=bend*.012*cos(t*1.11);
   float floral=step(.49,color.b)*step(.45,color.r);
   float sun=clamp(.94-.15*position.x+.14*position.y+.05*sin(anchor.x*9.+anchor.z*2.7),.76,1.14);
   dye=color*mix(vec3(1.),instanceColor,floral)*sun;
   gl_Position=projectionMatrix*modelViewMatrix*p;
 }`,
 fragmentShader:`varying vec3 dye;
 void main(){gl_FragColor=vec4(dye,1.);
 #include <colorspace_fragment>
 }`});
 material.name='Bloemzijde · zon en bladschaduw';
 return material;
}
export function foreground(root,shape,clock,sector,opening){
 let seed=sector.foreground.seed;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const geometries=[0,1,2,3].map(botanical),groups=new Map(),tmp=new T.Object3D();
 const material=botanicalMaterial(clock);
 const facts={instances:0,heads:0,shrubs:0,climbers:0,geometries:4,materials:1,triangles:0,draws:0,visible:0,submitted:0,minPad:99,minDeck:99,wind:0,types:geometries.map(g=>g.index.count/3)};
 const beds=new T.Group();beds.name='08 · Zonnetuin in reliëf';root.add(beds);
 function put(type,x,y,z,s,a,color,tilt=0){
  if(type!==2||tilt===0&&y<.12){
   const side=Math.sign(x-shape(-z)[0])||1;
   let move=0;
   tmp.rotation.set(tilt,a,0,'YXZ');
   const points=geometries[type].attributes.position,v=V();
   for(let j=0;j<points.count;j++){
    v.fromBufferAttribute(points,j).multiplyScalar(s).applyQuaternion(tmp.quaternion);
    if(v.y+y<.035)continue;
    const [cx,w]=shape(-z-v.z);
    const margin=side*(x+v.x-cx)-1.03*w;
    move=Math.max(move,.035-margin);
   }
   x+=side*move;
   facts.maxSetback=Math.max(facts.maxSetback||0,move);
   for(let j=0;j<points.count;j++){
    v.fromBufferAttribute(points,j).multiplyScalar(s).applyQuaternion(tmp.quaternion);
    if(v.y+y<.035)continue;
    const [cx,w]=shape(-z-v.z);
    facts.minDeck=Math.min(facts.minDeck,side*(x+v.x-cx)-1.03*w);
    for(const {position:[px,,pz]} of sector.padPositions)facts.minPad=Math.min(facts.minPad,Math.hypot(x+v.x-px,z+v.z-pz)-settings.clearance);
   }
  }
  if(opening&&z<-11.7&&y<1.6){
    const changed=opening.setBack(x,z,.51*s+.04);
    facts.openingMoved=(facts.openingMoved??0)+Number(changed.x!==x||changed.z!==z);
    x=changed.x;z=changed.z;
  }
  const k=(type===2?'boog':Math.floor((-z+4.8)/6.7))+':'+type;
  if(!groups.has(k))groups.set(k,{type,items:[]});
  tmp.rotation.set(tilt,a,0,'YXZ');tmp.position.set(x,y,z);tmp.scale.setScalar(s);tmp.updateMatrix();
  groups.get(k).items.push([tmp.matrix.clone(),new T.Color(color)]);
  facts.instances++;facts.triangles+=facts.types[type];
  if(type===3)facts.shrubs++;else facts.heads+=type===2?1:3;
  if(type===2&&y>.12)facts.climbers++;
 }
 const pick=p=>p[Math.floor(random()*p.length)];
 const settings=sector.foreground;
 for(const side of [-1,1]){
  for(let t=settings.begin;t<settings.end;t+=.32+.048*random()){
   const [cx,w]=shape(t),r=w*1.03+.33+.07*Math.sin(t*2+side),x=cx+side*r;
   put(3,x,-.034,-t,1.06+.06*random(),random()*tau,0xffffff);
  }
  for(let t=settings.begin+.07;t<settings.end;t+=.326+.113*random()){
   const [cx,w]=shape(t),wave=Math.sin(t*1.53+side*2.3)+.55*Math.cos(t*2.8);
   const s=.80+.30*random()+.10*wave;
   const r=w*1.03+.31+.064*Math.sin(t*2+side),x=cx+side*r;
   const type=wave<-.25?1:0;
   const dist=Math.min(...sector.padPositions.map(({position:p})=>Math.hypot(x-p[0],t+p[2])));

   if(dist<settings.clearance+.28*s || [3.16,11.3,-6].some(u=>Math.hypot(x-shape(u)[0]-side*2.54,t-u)<.48))continue;

   put(type,x,.145,-t,s,tau*random(),pick(type?lilac:rose));
   if(random()<.63)put(2,x+side*.18,.109,-t-.11,.8+.52*random(),random()*tau,pick(wave>0?lilac:rose));
  }
  for(const [t,h] of [[3.16,2.2],[11.3,2.5]]){
   const [cx]=shape(t);
   for(let i=0;i<14;i++){
    const a=i*.49+side*.72;
    put(2,cx+side*2.54+Math.sin(a)*.143,.34+i*.134,-t+Math.cos(a)*.143,.83+random()*.42,a,pick(i%5?rose:lilac),1.27);
   }
   for(let i=0;i<14;i++){
    const a=i*.092;
    put(2,cx+side*2.55*Math.cos(a),h+2.55*Math.sin(a),-t+.15,1.23+random()*.52,random()*tau,pick(i%3?lilac:rose),.59);
   }
  }
 }
 for(const {type,items} of groups.values()){
  const m=new T.InstancedMesh(geometries[type],material,items.length);
  m.name=['Tuinroos','Lupine','Sterbloem','Mirtestruik'][type];
  items.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,c)});
  m.computeBoundingSphere();m.boundingSphere.radius+=.04;
  m.onBeforeRender=()=>{facts.draws++;facts.visible+=m.count;facts.submitted+=m.count*facts.types[type]};
  beds.add(m);
 }
 facts.batches=beds.children.length;root.userData.vegetation=facts;
 return ()=>{facts.wind=clock.value;facts.draws=0;facts.visible=0;facts.submitted=0};
}
