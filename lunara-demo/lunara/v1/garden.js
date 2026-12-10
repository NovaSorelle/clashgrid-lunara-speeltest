import * as T from 'three';
import {GLTFLoader} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/loaders/GLTFLoader.js';
import {KTX2Loader} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/libs/meshopt_decoder.module.js';
import {placeRepeated, placeModel} from '/clashgrid-lunara-speeltest/lunara-demo/worlds/landing-assets.js';
import {crescent} from './jewels.js';
import {courtyardMaterials,pavedMarble} from '../demo/courtyard-assets.js';

const v = (x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const mats = {
  grass:new T.MeshStandardMaterial({color:0x668468,vertexColors:true,roughness:.98}),
  cream:new T.MeshStandardMaterial({color:0xffe6c6,roughness:.48}),
  stone:new T.MeshStandardMaterial({color:0xd9b39a,roughness:.84}),
  gold:new T.MeshStandardMaterial({color:0xe9a654,metalness:.67,roughness:.27,envMapIntensity:1.72}),
  enamel:new T.MeshStandardMaterial({color:0x6f4898,metalness:.36,roughness:.38}),
  moonlight:new T.MeshStandardMaterial({color:0xffe0b0,emissive:0xffb259,emissiveIntensity:1.4,roughness:.31}),
  water:new T.MeshPhysicalMaterial({color:0x68b4b8,roughness:.21,metalness:.35,clearcoat:1,envMapIntensity:1.4}),
  spray:new T.MeshStandardMaterial({color:0xe5fff9,emissive:0x7ab5c5,emissiveIntensity:.75,transparent:true,opacity:.74}),
};
for(const [name,material] of Object.entries(mats))material.name=name;
const pipe = new T.CylinderGeometry(1,1,1,12);
const box = new T.BoxGeometry(1,1,1);
const gem = new T.OctahedronGeometry(1);
const arcGeo = new T.TorusGeometry(1,.038,8,48,Math.PI);
const moonGeo = new T.ExtrudeGeometry(crescent(),{depth:.115,bevelSize:.028,bevelThickness:.028,bevelSegments:2,curveSegments:19});
function mesh(parent,geo,mat,x=0,y=0,z=0,sx=1,sy=sx,sz=sx) {
  const obj = new T.Mesh(geo,mat);
  obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);parent.add(obj);
  return obj;
}
function ring(parent,r,y,mat,thickness=.032,x=0,z=0){
  const item=mesh(parent,new T.TorusGeometry(r,thickness,8,72),mat,x,y,z);
  item.rotation.x=-Math.PI/2;
  return item;
}
function drum(parent,r,y,height,mat,x=0,z=0,sides=64){
  return mesh(parent,new T.CylinderGeometry(r,r,height,sides,1),mat,x,y,z);
}
function light(scene,strength=1) {
  scene.add(new T.HemisphereLight(0xffefd9,0x89749e,1.56*strength));
  const key=new T.DirectionalLight(0xffe6c8,2.03*strength);
  key.position.set(-11,14,9);scene.add(key);
  const rim=new T.DirectionalLight(0xefd4ff,.94*strength);
  rim.position.set(6,5,-11);scene.add(rim);
}

export const floor = (x,z)=>Math.sin((5-z)*.16)*.44+(5-z)*.022;
export const layout = {
  title:'De Betoverde Maantuinen',
  names:['De Tuinpoort','De Bloesemlaan','De Maanfontein','Het Lavendelhof','De Paleistrap'],
  points:[[-2.25,8],[-1.85,5.35],[.75,2.55],[2.25,-.65],[.40,-4.05],[-1.92,-7.2],[-.65,-10.65],[1.68,-13.6],[.26,-17.1]],
  stops:[0,2,4,6,8],
};
const routeCurve=new T.CatmullRomCurve3(layout.points.map(([x,z])=>v(x,floor(x,z),z)),false,'centripetal');
routeCurve.arcLengthDivisions=360;
export const stops=layout.stops.map(i=>routeCurve.getPoint(i/(layout.points.length-1)));

// The path meets the horizontal landings before the first riser at either end.
export function fountainPathHeight(x,z){
  let height=floor(x,z);
  for(let i=0;i<2;i++){
    const stop=stops[i];
    const r=Math.hypot(x-stop.x,z-stop.z);
    height=T.MathUtils.lerp(stop.y-.012,height,T.MathUtils.smoothstep(r,1.84,2.60));
  }
  return height;
}

export function leg(from,to,heading) {
  const backwards=to<from, sign=backwards?-1:1;
  const start=layout.stops[from]/(layout.points.length-1), end=layout.stops[to]/(layout.points.length-1);
  const tail=routeCurve.getTangent(start).multiplyScalar(sign);
  const last=v(Math.sin(heading),0,Math.cos(heading));
  const path=[];
  if(tail.dot(last)<-.35){
    const side=v(last.z,0,-last.x), origin=stops[from], radius=.33;
    for(let i=0;i<12;i++){
      const a=i/12*Math.PI;
      const p=origin.clone().addScaledVector(last,radius*Math.sin(a)).addScaledVector(side,radius*(1-Math.cos(a)));
      p.y=floor(p.x,p.z);path.push(p);
    }
    for(let i=0;i<=80;i++){
      const p=routeCurve.getPoint(T.MathUtils.lerp(start,end,i/80)).addScaledVector(side,2*radius*(1-T.MathUtils.smootherstep(i,0,9)));
      p.y=floor(p.x,p.z);path.push(p);
    }
  }else{
    for(let i=0;i<=80;i++)path.push(routeCurve.getPoint(T.MathUtils.lerp(start,end,i/80)));
  }
  const curve=new T.CatmullRomCurve3(path);
  curve.arcLengthDivisions=400;
  return curve;
}

function surface(parent,mat,start,end,width,from=0,to=1,height=floor){
  const coords=[],uv=[],indices=[];
  const steps=Math.ceil(160*(to-from));
  for(let i=0;i<=steps;i++){
    const u=T.MathUtils.lerp(from,to,i/steps), p=routeCurve.getPointAt(u), right=routeCurve.getTangentAt(u).cross(v(0,1,0)).normalize();
    for(const edge of [start,end]){
      const q=p.clone().addScaledVector(right,edge);
      coords.push(q.x,height(q.x,q.z)+width,q.z);uv.push(edge+.5,u*14);
    }
    if(i>0){const j=i*2;indices.push(j-2,j-1,j,j,j-1,j+1);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  return mesh(parent,geo,mat);
}

function terrace(scene,ground,fountainEdition,region){
  // Resolve the narrow grade between flat marble terraces. Coarse triangles used to cut through the path.
  const detailed=region&&document.body.hasAttribute('data-twintig');
  const geo=new T.PlaneGeometry(134,126,detailed?280:96,detailed?272:98);
  geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position, colors=[];
  const shade=new T.Color('#456653'), sunny=new T.Color('#87965b');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)-11;
    const roadside=Math.min(1,Math.max(0,(Math.abs(x)-3.7)/10));
    const wobble=Math.sin(x*.31+Math.sin(z*.31)*1.1)*Math.cos(z*.37-x*.21);
    const glade=Math.exp(-.044*((x+1)**2))*Math.sin(z*.39)**2;
    const height=region?region.height(x,z):fountainEdition&&z<stops[0].z?fountainPathHeight(x,z):floor(x,z);
    p.setXYZ(i,x,height-.075+(region?0:roadside)*(wobble*.34+Math.sin(z*.15)*.29),z);
    const c=shade.clone().lerp(sunny,.5+wobble*.32+glade*.17);
    colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  mats.grass.color.set(0xd0d5c6);
  const material=ground?mats.grass.clone():mats.grass;
  if(ground){
    material.map=ground.color;
    material.normalMap=ground.normal;
    material.normalScale.set(.66,.66);
    material.color.set(0xa6a7a5);
  }
  if(document.body.hasAttribute('data-waterpaleis')&&detailed){
    const spacing=35,index=geo.index.array,cellRows=272,cellColumns=280;
    for(let startZ=0;startZ<cellRows;startZ+=spacing)for(let startX=0;startX<cellColumns;startX+=spacing){
      const endZ=Math.min(startZ+spacing,cellRows),endX=Math.min(startX+spacing,cellColumns);
      const indices=new Uint32Array((endZ-startZ)*(endX-startX)*6),part=new T.BufferGeometry();
      const bounds=new T.Box3(),point=v();let written=0;
      for(let z=startZ;z<endZ;z++)for(let x=startX;x<endX;x++){
        const k=(z*cellColumns+x)*6;
        for(let i=0;i<6;i++){
          const vertex=index[k+i];indices[written++]=vertex;
          bounds.expandByPoint(point.fromBufferAttribute(p,vertex));
        }
      }
      for(const [name,attribute] of Object.entries(geo.attributes))part.setAttribute(name,attribute);
      part.setIndex(new T.BufferAttribute(indices,1));part.boundingBox=bounds;
      part.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      const tile=mesh(scene,part,material);tile.name='Terreintegel · lokaal beeldbereik';tile.userData.terrainTile=true;
    }
    return;
  }
  mesh(scene,geo,material);
}

function plantBorders(scene,startAfterGate=false,integrated=false,moonEdition=false,fountainEdition=false){
  const bushMaterial=new T.MeshStandardMaterial({color:0xffffff,roughness:.89,flatShading:false});
  const leafMaterial=new T.MeshStandardMaterial({color:0xffffff,roughness:.76,side:T.DoubleSide});
  const low=new T.Color('#284c39'),high=new T.Color('#7b965e');
  const blooms=['#a44aca','#ce68b7','#b296e2','#f1a9c5','#f1d2b2'].map(c=>new T.Color(c));
  const bushes=[], leaves=[], buds=[];
  const chance=n=>{const f=Math.sin(n*127.1+31.7)*43758.5453;return f-Math.floor(f);};
  for(let i=1;i<91;i++){
    const t=i/94,p=routeCurve.getPointAt(t),right=routeCurve.getTangentAt(t).cross(v(0,1,0)).normalize();
    if(startAfterGate&&p.z>(moonEdition?-2.0:3.7))continue;
    for(const side of [-1,1]){
      const q=p.clone().addScaledVector(right,side*(2.08+.31*Math.cos(i*.38+side)));
      if(fountainEdition&&q.x>1.92&&q.z>-5.10&&q.z<2.1)continue;
      if(q.distanceTo(v(4.9,floor(4.9,-4.4),-4.4))<2.1)continue;
      if(stops.some(s=>s.distanceTo(q)<1.55)||i%22===3||i%22===4)continue;
      const h=.23+chance(i*side)*.20;
      for(let j=0;j<3;j++){
        const x=q.x+(j-1)*.23,z=q.z+Math.sin(j*2.7+i)*.3;
        const y=floor(x,z)-.02;
        bushes.push([x,y+h*.50,z,.34+chance(i+j)*.09,h*.83,.32+chance(i-j)*.12,low.clone().lerp(high,chance(i*3+j)*.6)]);
        for(let k=0;k<8;k++){
          const a=k*Math.PI*2/8+j*.8, r=.14+chance(i*7+k*side)*.25;
          const size=.13+chance(i*k-j)*.09;
          leaves.push([x+Math.cos(a)*r,y+h*(.86+chance(i*k+j)*.56),z+Math.sin(a)*r,size,size,size,low.clone().lerp(high,.28+chance(i*k+j)*.70)]);
        }
        for(let k=0;k<4;k++){
          const a=chance(i*k*3.7+j*7+side)*Math.PI*2,r=.09+chance(i*k+j-19)*.21;
          const size=.066+chance(i+j*k-side)*.060;
          buds.push([x+Math.sin(a)*r,y+h*(1.16+chance(k+j*3)*.65),z+Math.cos(a)*r,size,size,size,blooms[Math.floor(chance(i+j+k*2.8)*blooms.length)]]);
        }
      }
    }
  }
  const leaf=new T.BufferGeometry();
  leaf.setAttribute('position',new T.Float32BufferAttribute([-.68,0,0,-.26,.06,.36,.25,.02,.28,.96,.12,0,.29,-.06,-.27,-.28,.05,-.36,0,.22,0],3));
  leaf.setIndex([1,0,6,2,1,6,3,2,6,4,3,6,5,4,6,0,5,6]);leaf.computeVertexNormals();
  const flower=new T.BufferGeometry();
  const coordinates=[0,-.13,0], indices=[];
  for(let i=0;i<30;i++){
    const a=2*Math.PI*i/30,r=.70+.30*Math.cos(5*a);
    coordinates.push(r*Math.cos(a),.12+.32*(r-.7),r*Math.sin(a));
    indices.push(0,(i+1)%30+1,i+1);
  }
  flower.setAttribute('position',new T.Float32BufferAttribute(coordinates,3));
  flower.setIndex(indices);flower.computeVertexNormals();
  const dummy=new T.Object3D();
  for(const [array,geometry,material] of [[bushes,new T.IcosahedronGeometry(1,integrated?1:2),bushMaterial],[leaves,leaf,leafMaterial],[buds,flower,leafMaterial]]){
    const model=new T.InstancedMesh(geometry,material,array.length);
    for(const [i,[x,y,z,sx,sy,sz,color]] of array.entries()){
      dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(chance(i)*.45,chance(i*7)*6.28,0);
      dummy.updateMatrix();
      model.setMatrixAt(i,dummy.matrix);model.setColorAt(i,color);
    }
    model.computeBoundingSphere();scene.add(model);
  }
}

function pedestal(parent, spot, radius=1.28) {
  const g=new T.Group();g.position.copy(spot);parent.add(g);
  drum(g,radius+.16,.035,.15,mats.stone);
  drum(g,radius+.065,.123,.07,mats.gold);
  drum(g,radius,.157,.068,mats.cream);
  const glow=mats.enamel.clone();
  ring(g,radius-.115,.199,glow,.037);
  ring(g,radius-.23,.199,mats.gold,.015);
  ring(g,radius*.46,.198,mats.gold,.014);
  const emblem=mesh(g,moonGeo,mats.gold,0,.203,0,.29,.29,.06);
  emblem.rotation.x=-Math.PI/2;
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.cos(a),z=Math.sin(a);
    const leaf=mesh(g,gem,i%3?mats.gold:mats.enamel,x*(radius-.32),.198,z*(radius-.32),.09,.025,.052);
    leaf.rotation.y=-a;
  }
  return {glow,g};
}

function lantern(parent,x,y,z,scale=1){
  const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);
  mesh(g,pipe,mats.stone,0,.098,0,.20,.196,.20);
  mesh(g,pipe,mats.gold,0,.52,0,.035,.74,.035);
  mesh(g,pipe,mats.enamel,0,.86,0,.116,.07,.116);
  mesh(g,gem,mats.moonlight,0,1.08,0,.124,.193,.124);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    mesh(g,pipe,mats.gold,.137*Math.cos(a),1.06,.137*Math.sin(a),.013,.29,.013);
  }
  mesh(g,new T.ConeGeometry(.21,.18,6),mats.gold,0,1.285,0);
  mesh(g,gem,mats.enamel,0,1.424,0,.041,.09,.041);
}

function gardenArch(parent,x,y,z,width,height,turn=0){
  const group=new T.Group();group.position.set(x,y,z);group.rotation.y=turn;parent.add(group);
  const radius=width*.5, post=height-radius;
  for(const side of [-1,1]){
    const at=radius*side;
    mesh(group,box,mats.stone,at,.13,0,.69,.26,.66);
    mesh(group,pipe,mats.cream,at,post*.52,0,.20,post,.20);
    for (let k=0;k<8;k++){
      const a=k*Math.PI/4;
      mesh(group,pipe,mats.stone,at+.194*Math.cos(a),post*.54,.194*Math.sin(a),.023,post*.86,.023);
    }
    for(const oy of [.31,post-.04,post+.03])mesh(group,pipe,mats.gold,at,oy,0,.255,.065,.255);
    mesh(group,gem,mats.enamel,at,post-.28,.21,.066,.12,.038);
  }
  const trim=new T.TorusGeometry(radius,.185,12,52,Math.PI);
  mesh(group,trim,mats.cream,0,post,0);
  for(const r of [radius-.15,radius+.14])mesh(group,arcGeo,mats.gold,0,post,.15,r, r, .62);
  const emblem=mesh(group,moonGeo,mats.gold,0,height-.15,.27,.39);
  emblem.rotation.z=-.42;
  mesh(group,gem,mats.enamel,.23,height-.11,.28,.112,.14,.08);
  return group;
}

function fountain(parent,x,y,z,r=1.65) {
  const root=new T.Group();root.position.set(x,y,z);parent.add(root);
  drum(root,r+.25,.08,.19,mats.stone);
  drum(root,r,.21,.25,mats.cream);
  ring(root,r-.02,.34,mats.gold,.041);
  drum(root,r-.09,.347,.014,mats.water);
  drum(root,.42,.51,.34,mats.cream);
  const profile=[[.37,.45],[.25,.62],[.16,.83],[.20,1.03],[.60,1.15],[.69,1.26],[.59,1.29],[.45,1.20],[.18,1.12]]
    .map(([a,b])=>new T.Vector2(a,b));
  mesh(root,new T.LatheGeometry(profile,40),mats.cream);
  ring(root,.65,1.245,mats.gold,.033);
  ring(root,.94,.361,mats.spray,.012);
  const sculpture=mesh(root,moonGeo,mats.gold,0,1.69,0,.47);
  sculpture.rotation.z=-.3;
  const arcs=[];
  for(let i=0;i<9;i++){
    const a=(i/9)*Math.PI*2;
    const curve=new T.CatmullRomCurve3([v(.16*Math.sin(a),1.20,.16*Math.cos(a)),v(.46*Math.sin(a),1.24,.46*Math.cos(a)),
      v(.86*Math.sin(a),.99,.86*Math.cos(a)),v(1.20*Math.sin(a),.36,1.20*Math.cos(a))]);
    mesh(root,new T.TubeGeometry(curve,19,.012,5),mats.spray);
    arcs.push(curve);
  }
  const droplets=new T.InstancedMesh(new T.IcosahedronGeometry(.025,0),mats.spray,arcs.length*3);
  droplets.frustumCulled=false;root.add(droplets);
  const dummy=new T.Object3D();
  return time=>{
    for(let i=0;i<droplets.count;i++){
      const lane=i%arcs.length;
      dummy.position.copy(arcs[lane].getPointAt((time*.55+lane*.13+Math.floor(i/arcs.length)/3)%1));
      dummy.scale.set(1,1.55,1);dummy.updateMatrix();droplets.setMatrixAt(i,dummy.matrix);
    }
    droplets.instanceMatrix.needsUpdate=true;
  };
}

async function assets() {
  const load=new T.TextureLoader();
  const [colorMap,normalMap]=await Promise.all([
    load.loadAsync('/clashgrid-lunara-speeltest/lunara-demo/assets/marble_01_diff.jpg'),load.loadAsync('/clashgrid-lunara-speeltest/lunara-demo/assets/marble_01_nor_gl.jpg'),
  ]);
  colorMap.colorSpace=T.SRGBColorSpace;
  for(const map of [colorMap,normalMap]){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;}
  return {colorMap,normalMap,crystal:new T.Group()};
}

function greenery(scene, asset, startAfterGate=false, integrated=false,moonEdition=false,fountainEdition=false) {
  const positions=arr=>arr.map(([x,z,h,turn=0,spread=1])=>[x,floor(x,z)-.02,z,h,turn,spread]);
  const trees=[[-6,3,5.0,.13],[6,5,4.7,1.7],[5,-4,4.3,.28],[-5.7,-9,4.5,2.7],[-5.6,-16,5.2,.9],[6.9,-17,4.6,.6],
    [10,-8,4.6,2.1],[-9,-4,4.9,.61],[9,-21,5.6,.5],[-10,-21,5.7,3]];
  if(integrated){
    for(const side of [-1,1])for(const nearEntrance of [true,false]){
      const patch=trees.filter(([x,z])=>Math.sign(x)===side&&(z>-5)===nearEntrance&&(!moonEdition||z< -12));
      if(patch.length)placeRepeated(scene,'Bloesembomen',asset.tree,positions(patch),'#e7afd0');
    }
  }else placeRepeated(scene,'Bloesembomen',asset.tree,positions(trees),'#e7afd0');
  const feld=[],rocks=[],crystals=[];
  for(let i=1;i<35;i++){
    const p=routeCurve.getPointAt(i/37),right=routeCurve.getTangentAt(i/37).cross(v(0,1,0)).normalize();
    if(startAfterGate&&p.z>3.7)continue;
    for(const side of [-1,1]){
      const q=p.clone().addScaledVector(right,side*(1.55+.52*Math.sin(i*1.82+side)**2));
      if(fountainEdition&&(Math.hypot(q.x-.75,q.z-2.55)<2.78||Math.hypot(q.x-4.62,q.z+1.52)<3.05))continue;
      if(q.distanceTo(v(5,floor(5,-3.6),-3.6))<1.96)continue;
      feld.push([q.x,q.z,.55+.55*Math.sin(i*1.28-side)**2,i*2,.93+Math.cos(i)*.16]);
      if(i%11===0)rocks.push([q.x+side*.35,q.z-.32,.27+Math.sin(i)*.11,i*.7]);
      if(i%7===0)crystals.push([q.x+side*.24,q.z,.59+Math.cos(i)*.15,i*.6]);
    }
  }
  for(const [x,z] of [[-4,-.8],[5.3,-4.5],[4.4,-12],[-4.9,-13],[4.1,-19]]){
    if(fountainEdition&&x===5.3)continue;
    rocks.push([x,z,.56,1]);
    crystals.push([x-.38,z+.29,.87,-1.3]);
  }
  placeRepeated(scene,'Lavendelperken',asset.bloom,positions(feld),'#efc6ff');
  if(integrated){
    const stones=asset.rock.children.filter(stone=>stone.isMesh);
    for(const [slot, stone] of stones.entries()){
      const placements=rocks.filter((_,i)=>i%stones.length===slot);
      if(placements.length)placeRepeated(scene,'Mosrotsen',stone,positions(placements),'#edddb9');
    }
  }else placeRepeated(scene,'Mosrotsen',asset.rock,positions(rocks),'#edddb9');
  placeRepeated(scene,'Maankristallen',asset.crystal,positions(crystals),'#eeaef4');
}

function particles(scene) {
  const coords=Float32Array.from({length:192},(_,i)=>{
    const j=Math.floor(i/3), key=i%3, wave=Math.sin(j*78.324+key*19.28)*43758.5453;
    const r=wave-Math.floor(wave);
    return key===0?(r-.5)*16:key===1?r*4+.24:r*34-24;
  });
  const attr=new T.Float32BufferAttribute(coords,3);
  const geo=new T.BufferGeometry();geo.setAttribute('position',attr);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:`uniform float time; void main(){vec3 p=position;p.x+=sin(time*.51+p.z)*.46;p.y+=cos(time*.74+p.x)*.22;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(72./-mv.z,2.5,8.5);}`,
    fragmentShader:`void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.88,.59,(1.-smoothstep(.0,1.,r))*.85);}`});
  const points=new T.Points(geo,mat);scene.add(points);
  return t=>mat.uniforms.time.value=t;
}

async function groundTextures(){
  const loader=new T.TextureLoader();
  const prefix='/clashgrid-lunara-speeltest/lunara-demo/assets/verfijning/forest_floor-';
  const [color,normal]=await Promise.all([loader.loadAsync(prefix+'diffuse.jpg'),loader.loadAsync(prefix+'nor_gl.jpg')]);
  color.colorSpace=T.SRGBColorSpace;
  for(const map of [color,normal]){
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(28,26);
    map.anisotropy=4;
  }
  return {color,normal};
}

export async function makeScenes(renderer,env,theme,integrated=false,moonEdition=false,fountainEdition=false) {
  const [asset,ground,courtyard]=await Promise.all([
    assets(),integrated&&!theme?.terraces?groundTextures():null,
    integrated?courtyardMaterials(renderer):null,
  ]);
  // The park's distant crystal scan would otherwise trigger a second render of the whole garden.
  if(integrated)asset.crystal.traverse(object=>{
    if(!object.isMesh)return;
    for(const material of [object.material].flat()){
      if(!material.transmission)continue;
      material.transmission=0;
      material.metalness=.22;
      material.roughness=.21;
      material.clearcoat=.88;
      material.envMapIntensity=1.38;
    }
  });
  const world=new T.Scene();world.environment=env;world.environmentIntensity=.58;
  world.fog=new T.Fog(0xe6b5b7,33,90);light(world);
  const marble=mats.cream;
  marble.map=asset.colorMap;marble.normalMap=asset.normalMap;marble.normalScale.set(.27,.27);
  const pathmat=marble.clone();pathmat.side=T.DoubleSide;
  const pathHeight=theme?.region?theme.region.height:fountainEdition?fountainPathHeight:floor;
  if(!theme?.terraces)terrace(world,ground,fountainEdition,theme?.region);
  if(!theme?.region){
    if(courtyard){
      const entranceStone=pavedMarble(new T.MeshPhysicalMaterial({
        map:courtyard.color,normalMap:courtyard.normal,normalScale:new T.Vector2(.21,.21),
        roughnessMap:courtyard.roughness,roughness:.58,clearcoat:.52,clearcoatRoughness:.22,
        color:0xffeadf,side:T.DoubleSide,envMap:courtyard.reflection.texture,envMapIntensity:.94,
      }));
      const entranceEnd=fountainEdition?.33:.205;
      surface(world,entranceStone,-1.025,1.025,.027,0,entranceEnd,pathHeight).receiveShadow=true;
      surface(world,pathmat,-1.025,1.025,.027,entranceEnd,1,pathHeight);
    }else surface(world,pathmat,-1.025,1.025,.027);
    for(const side of [-1,1]){
      surface(world,mats.gold,...[side*.925,side*.955].sort((a,b)=>a-b),.042,0,1,pathHeight);
      surface(world,mats.stone,...[side*.998,side*1.145].sort((a,b)=>a-b),.021,0,1,pathHeight);
    }
  }
  const platforms=(theme?.region?[stops[0]]:stops).map((p,i)=>theme&&i===0||fountainEdition&&i===1?null:pedestal(world,p));
  if(!theme?.region)greenery(world,asset,Boolean(theme),integrated,moonEdition,fountainEdition);
  if(!theme?.region)plantBorders(world,Boolean(theme),integrated,moonEdition,fountainEdition);
  const pond=fountainEdition||theme?.region?null:fountain(world,4.9,floor(4.9,-4.4),-4.4,1.67);
  if(!theme)gardenArch(world,-2.16,floor(-2.16,9.3),9.3,2.90,3.54,.08);
  if(!theme?.terraces)gardenArch(world,-2.24,floor(-2.24,-7.4),-7.4,2.65,3.22,.14);
  if(!theme?.terraces)gardenArch(world,.8,floor(.8,-19.2),-19.2,3.4,4.38);
  for(const [x,z] of theme?.terraces?[]:[[-3.4,7],[-.37,6.45],[-1.8,1.05],[3.75,.2],[3.4,-3.4],[6.7,-5.1],[-.35,-7],[-3.65,-8],[-1.9,-11.4],[3.6,-13],[-2.4,-17.5],[2.5,-17.8]]){
    if(fountainEdition&&Math.hypot(x-4.62,z+1.52)<2.95)continue;
    if(!theme||z<5){
      const seat=document.body.hasAttribute('data-koningsroute')?theme.region.freeSide(x,z,1.65):v(x,floor(x,z),z);
      lantern(world,seat.x,floor(seat.x,seat.z),seat.z,.82);
    }
  }
  const stoneTrim=(material)=>{
    const tint=material.clone();tint.color?.lerp(new T.Color('#fff0d9'),.54);return tint;
  };
  const palace=asset.palace&&!theme?.terraces?placeModel(world,asset.palace,11,v(.3,floor(0,-25)-.24,-25),0,stoneTrim):null;
  if(palace)palace.scale.x*=1.33;
  const towerPositions=[[-5.2,-23.7], [5.3,-24.3],[-7.3,-27],[7.2,-27.5]];
  for(const [i,[x,z]] of (moonEdition?[]:towerPositions).entries()){
    const y=floor(x,z),h=i<2?5.7:7.6;
    drum(world,1.07,y+h/2,h,mats.cream,x,z,12);
    for(const delta of [0.2,h-.68,h-.32])ring(world,1.07,y+delta,mats.gold,.048,x,z);
    mesh(world,new T.ConeGeometry(1.27,2.6,12),mats.enamel,x,y+h+1.05,z);
    mesh(world,gem,mats.gold,x,y+h+2.55,z,.15,.37,.15);
  }
  if(!theme){
    const moon=mesh(world,moonGeo,new T.MeshBasicMaterial({color:0xffeed0}),-7.2,11.4,-34,1.48);
    moon.rotation.z=-.30;
  }
  const sparkle=particles(world);
  const court=new T.Scene();court.environment=env;court.environmentIntensity=.70;court.fog=new T.Fog(0x995f97,7,23);light(court,.96);
  if(!theme){
    const tiles=pedestal(court,v(),2.13);
    tiles.glow.emissive.set(0x9954b1);tiles.glow.emissiveIntensity=.38;
    gardenArch(court,-.77,0,-1.98,3.75,3.8,.06);
    lantern(court,-2.15,0,-1,.87);lantern(court,2.27,0,-1.1,.98);
    placeRepeated(court,'Hofbloesem',asset.tree,[[-3.2,0,-3.8,4.6,1],[3.35,0,-3.65,4.3,3]]);
    placeRepeated(court,'Hofkristallen',asset.crystal,[[-2.1,0,.2,.81,2],[2,0,-.8,.67,-.8]]);
  }
  const royal=theme&&await theme.decorate({renderer,world,court,asset,courtyard,stops:theme.terraces?theme.region.stops:stops,placeRepeated,placeModel,palace,floor});
  if(royal)platforms[0]=royal.platform;
  if(royal?.second)platforms[1]=royal.second;
  return {world,court,platforms:royal?.district?.platforms??platforms,district:royal?.district,legacySky:royal?.legacySky,
    update:(t,camera)=>{pond?.(t);sparkle(t);royal?.update(t,camera);}};
}
