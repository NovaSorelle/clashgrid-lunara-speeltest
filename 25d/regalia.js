import * as T from 'three';
import {mergeGeometries} from '/clashgrid-lunara-speeltest/lib/three-addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from '/clashgrid-lunara-speeltest/lib/three-addons/loaders/GLTFLoader.js';
import {renderCompatibility} from '/clashgrid-lunara-speeltest/lib/clashgrid-core/render-compatibility.js';
import {crescent} from '/clashgrid-lunara-speeltest/lunara/v1/jewels.js';
import {lightCourtyard,pavedMarble} from '/clashgrid-lunara-speeltest/lunara/demo/courtyard-assets.js';
import {LEVEL_ONE_PROFILE,LEVEL_ONE_RADIUS,LEVEL_ONE_ENAMEL,LEVEL_ONE_ENAMEL_RADIUS} from '/clashgrid-lunara-speeltest/lunara/demo/tread-profile.js';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const tau=Math.PI*2;
const art='./art/';

export const spriteURLs=['moon','sapphire','leaf','drop','amethyst','blossom'].map(id=>new URL(art+id+'.webp',import.meta.url).href);
export const jewelNames=['Gouden maansikkel','Blauwe saffierster','Groen smaragdblad','Turquoise maandruppel','Paarse amethist','Rozenkwartsbloesem'];
export const jewelLabels=['Maansikkel','Saffierster','Smaragdblad','Maandruppel','Amethist','Rozenkwarts'];
export const heroPose={position:[-1.64,2.76,15.34],target:[-1.92,2.10,6.90],fov:52};

function mesh(parent,geometry,material,x=0,y=0,z=0,sx=1,sy=sx,sz=sx){
  const obj=new T.Mesh(geometry,material);
  obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);parent.add(obj);
  return obj;
}
function group(parent,x=0,y=0,z=0,scale=1){
  const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);return g;
}
function extrusion(shape,depth,bevel=.012){
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,steps:1,curveSegments:26});
}
const moonGeo=extrusion(crescent(),.075,.025);
const gemGeo=new T.OctahedronGeometry(1);
const sphere=new T.SphereGeometry(1,18,12);
const box=new T.BoxGeometry(1,1,1);
const plate=new T.CylinderGeometry(1,1,1,72);
function tube(parent,points,r,material){
  const path=new T.CatmullRomCurve3(points.map(([x,y,z=0])=>v(x,y,z)));
  const fine=material.userData.mobileFiligree&&r<=.035;
  const tiny=fine&&material.userData.gardenFiligree&&r<=.025;
  if(document.body.dataset.procedureleWereld&&fine){
    const segments=Math.max(9,points.length*(tiny?2:3));
    return mesh(parent,new T.TubeGeometry(path,segments,r,tiny?4:5),material);
  }
  return mesh(parent,new T.TubeGeometry(path,Math.max(tiny?7:fine?11:14,points.length*(tiny?2:fine?4:7)),r,tiny?4:fine?5:6),material);
}
function profile(parent,points,material,x=0,y=0,z=0,scale=1){
  const narrow=document.body.dataset.procedureleWereld&&points.every(([r])=>r*scale<1.6);
  return mesh(parent,new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),narrow?32:48),material,x,y,z,scale);
}
function hoop(parent,radius,y,material,r=.012,x=0,z=0){
  const fine=document.body.dataset.procedureleWereld&&r<=.034;
  const small=fine&&r<.018;
  const ring=mesh(parent,new T.TorusGeometry(radius,r,small?4:fine?5:7,fine&&radius<2?(small?48:56):72),material,x,y,z);
  ring.rotation.x=-Math.PI*.5;return ring;
}
function archBand(parent,inner,outer,depth,y,material,bevel=.014,z=0){
  const s=new T.Shape();
  s.absarc(0,0,outer,0,Math.PI,false);
  s.lineTo(-inner,0);
  s.absarc(0,0,inner,Math.PI,0,true);
  s.closePath();
  return mesh(parent,extrusion(s,depth,bevel),material,0,y,z-depth/2);
}
function crest(parent,x,y,z,scale,m,moon=false){
  const g=group(parent,x,y,z,scale);
  const b=mesh(g,gemGeo,m.gold,0,0,.025,.225,.38,.085);
  b.rotation.z=0;
  mesh(g,gemGeo,m.amethyst,0,0,.081,.167,.30,.089);
  for(const s of [-1,1]){
    tube(g,[[0,-.31],[s*.17,-.16],[s*.36,-.055],[s*.57,-.09],[s*.64,.075],[s*.49,.14],[s*.43,.065]],.026,m.gold);
    tube(g,[[s*.11,.07],[s*.25,.26],[s*.43,.29],[s*.55,.27],[s*.65,.36],[s*.59,.49],[s*.49,.44]],.023,m.gold);
    tube(g,[[s*.08,-.28],[s*.19,-.22],[s*.31,-.23],[s*.39,-.30],[s*.31,-.36]],.013,m.lightGold);
  }
  if(moon){
    const royalMoon=m.etched?.45:.58;
    const crown=group(g,.13,.62,.045,royalMoon);
    crown.rotation.z=.14;
    mesh(crown,moonGeo,m.crownGold??m.gold);
    if(m.etched){
      const rim=crescent().getPoints(15).filter((_,i)=>i%3===0);
      rim.push(rim[0]);
      tube(crown,rim.map(p=>[p.x,p.y,.079]),.018,m.lightGold);
      tube(crown,[[.19,.867],[-.16,.803],[-.58,.59],[-.79,.16],[-.78,-.31],[-.58,-.59],[-.22,-.74],[.15,-.77]]
        .map(([x,y])=>[x,y,.084]),.018,m.gold);
      for(const [x,y,a] of [[-.61,.43,.48],[-.71,.13,.20],[-.69,-.18,-.16],[-.58,-.43,-.48]]){
        const curl=group(crown,x,y,.086,.51);
        curl.rotation.z=a;
        tube(curl,[[0,-.17],[.12,-.07],[.15,.048],[.084,.13],[-.035,.10],[-.04,.034],[.019,.011]],.032,m.lightGold);
      }
    }
    for(let i=0;i<5;i++){
      const a=1.99+i*.52;
      const step=m.etched?.83:1;
      const inset=m.etched
        ?mesh(g,gemGeo,m.pearl,.065+Math.cos(a)*.38*step,.63+Math.sin(a)*.40*step,.11,.036,.041,.022)
        :mesh(g,gemGeo,m.pearl,.065+Math.cos(a)*.38,.63+Math.sin(a)*.40,.11,.041,.045,.024);
      inset.rotation.z=a;
    }
  }
  return g;
}
function sprig(parent,size,side,m){
  const points=[[0,0,0],[side*.12,.17,.015],[side*.19,.39,.02],[side*.25,.6,.015],[side*.33,.77,0]];
  tube(parent,points.map(p=>p.map(c=>c*size)),.009*size,m.gold);
  for(let i=1;i<=5;i++){
    const x=side*(.06+i*.052)*size,y=i*.125*size;
    for(const dir of [-1,1]){
      const obj=mesh(parent,gemGeo,m.gold,x+dir*.035*size,y+.043*size,.016,.027*size,.082*size,.012*size);
      obj.rotation.z=dir*-.58;
    }
  }
}
function roundPlatform(parent,spot,m,polished=false){
  const g=group(parent,spot.x,spot.y,spot.z);
  const courses=polished&&m.courses;
  const curve=polished?LEVEL_ONE_PROFILE:
    [[1.63,-.044],[1.63,.011],[1.55,.036],[1.55,.072],[1.47,.099],[1.46,.132],[1.37,.174],[1.30,.187],[0,.189]];
  if(polished){
    const stone=profile(g,curve,m.marble.clone());
    stone.material.vertexColors=true;
    const tint=[0xa28aa6,0xc0aac1,0xf5ebf5,0xd1beda,0xc9b3c8,0xf8ebf3,0xd8c6df,0xe6d6e5,0xfffcf7,0xffffff]
      .map(value=>new T.Color(value));
    const uv=stone.geometry.attributes.uv,colours=new Float32Array(uv.count*3);
    for(let i=0;i<uv.count;i++)tint[Math.round(uv.getY(i)*(tint.length-1))].toArray(colours,i*3);
    stone.geometry.setAttribute('color',new T.BufferAttribute(colours,3));
    for(let i=2;i<curve.length-1;i+=3){
      const [radius]=curve[i-1],[,height]=curve[i];
      const trim=new T.CylinderGeometry(radius+.002,radius+.002,courses ? .025 : .010,64,1,true);
      mesh(g,trim,courses?courses[(i-2)/3].material:m.gold,0,height-.024,0);
      if(courses){
        const band=mesh(g,new T.RingGeometry(radius-.053,radius-.006,96),courses[(i-2)/3].material,0,height+.0018,0);
        band.rotation.x=-Math.PI*.5;
      }
    }
  }else profile(g,curve,m.marble);
  const inner=polished?LEVEL_ONE_ENAMEL_RADIUS+.010:.79;
  const hoops=polished?[
    ...curve.filter(([r,h],i)=>i>0&&i<curve.length-1&&curve[i+1][1]===h).map(([r,h])=>[r+.004,h-.005,.005]),
    [LEVEL_ONE_RADIUS+.002,.024,.004],[inner,.200,.007],[inner-.035,.203,.004],
  ]:[[1.63,.012,.014],[1.55,.074,.013],[1.464,.125,.014],[1.37,.177,.019],[1.26,.197,.012],[inner,.205,.013],[.74,.205,.007]];
  for(const [r,y,t] of hoops){
    const course=r>1.5?0:r>1.2?1:2;
    hoop(g,r,y,courses?courses[course].material:m.gold,courses?Math.max(.009,t*1.65):t);
  }
  mesh(g,plate,m.enamel,0,polished?LEVEL_ONE_ENAMEL-.009:.192,0,inner-.01,.018,inner-.01);
  const glow=m.amethyst.clone();
  const ring=hoop(g,inner+.026,.205,glow,polished?.010:.022);
  ring.name='Aankomstring';
  const face=group(g,0,.208,0);face.rotation.x=-Math.PI/2;
  const scale=polished?.19:.36;
  const moon=mesh(face,moonGeo,polished?m.lightGold:m.gold,polished?-.53:0,polished?.12:0,0,scale,scale,.055);
  moon.rotation.z=-.42;
  if(polished){
    for(let i=0;i<36;i++){
      const a=i/36*tau,x=Math.cos(a),y=Math.sin(a);
      const dash=mesh(face,gemGeo,i%3===0?m.lightGold:m.gold,x*.774,y*.774,.003,.008,i%3===0?.025:.014,.006);
      dash.rotation.z=a-Math.PI/2;
    }
    for(const side of [-1,1]){
      const sweep=group(face,side*.54,-.48,.004);
      sweep.rotation.z=side*-.53;
      sprig(sweep,.19,side,m);
    }
    for(let i=0;i<10;i++){
      const a=(i+.5)*tau/10;
      const side=group(g,Math.sin(a)*LEVEL_ONE_RADIUS,.032,Math.cos(a)*LEVEL_ONE_RADIUS,.63);
      side.rotation.y=a;
      const rim=new T.Shape();
      rim.moveTo(-.08,-.050);rim.lineTo(.08,-.050);
      rim.quadraticCurveTo(.074,.006,0,.061);rim.quadraticCurveTo(-.074,.006,-.08,-.050);
      mesh(side,extrusion(rim,.007,.004),i%2?m.recess:m.lightGold,0,0,.010);
    }
  }
  const pins=polished?group(g,0,curve.at(-1)[1]+.002,0):face;
  if(polished)pins.rotation.x=-Math.PI/2;
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    const r=polished?Math.min(.94,curve.at(-2)[0]-.06):1.09;
    const pin=group(pins,Math.cos(a)*r,Math.sin(a)*r,0,polished?.54:1);
    pin.rotation.z=a-Math.PI/2;
    tube(pin,[[-.09,.07],[-.11,.015],[-.09,-.054],[0,-.117],[.09,-.054],[.11,.015],[.09,.07]],.008,m.gold);
    mesh(pin,gemGeo,m.amethyst,0,.09,.013,.047,.061,.018);
  }
  for(let i=0;i<5;i++){
    const a=tau*i/5;
    const radius=polished?LEVEL_ONE_RADIUS:1.375;
    const emblem=crest(g,Math.sin(a)*radius,courses?.length ? .078 : polished?.016:.141,
      Math.cos(a)*radius,courses?.length ? .35 : polished?.22:.38,m);
    emblem.rotation.y=a;
  }
  return {g,glow,courses,activeJewel:m.amethyst,activeCrystal:m.activeCrystal,
    reflection:m.gold.envMap,top:polished?LEVEL_ONE_ENAMEL:.201,radius:polished?LEVEL_ONE_RADIUS:1.63};
}

function marbleTexture(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d',{alpha:false}), surface=ctx.createImageData(512,512);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const u=x/512,v=y/512;
    const noise=Math.sin(33*u+22*v+Math.sin(7*u-13*v)*2.1)*.52+Math.sin(71*u-36*v)*.16;
    const formation=u*8.15+v*5.7+Math.sin(8*u-6*v)*1.13+Math.sin(v*18+u*5)*.49+noise*.21;
    const fissure=Math.pow(1-Math.abs(Math.sin(formation)),15)*.63+
      Math.pow(1-Math.abs(Math.sin(formation+Math.sin(u*18+v*3)*.51+.16)),29)*.32;
    const depth=1+Math.sin(13*u+8*v+noise*2)*.018+noise*.012;
    const index=4*(y*512+x);
    surface.data[index]=244*depth-62*fissure;
    surface.data[index+1]=222*depth-71*fissure;
    surface.data[index+2]=209*depth-60*fissure;
    surface.data[index+3]=255;
  }
  ctx.putImageData(surface,0,0);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;return texture;
}

function batchDetails(layer, partition=false,localSpace=false){
  layer.updateMatrixWorld(true);
  const materials=new Map(),output=new T.Group();
  const basis=localSpace?layer.matrixWorld.clone().invert():null;
  layer.traverse(obj=>{
    if(!obj.isMesh||obj.isSkinnedMesh||obj.isInstancedMesh||Array.isArray(obj.material)||obj.material.transparent||obj.userData.terrainTile)return;
    let dest=materials.get(obj.material);
    if(!dest){dest=new Map();materials.set(obj.material,dest);}
    const width=Number(document.body.dataset.ruimtelijkeWereld)||9;
    const depth=Number(document.body.dataset.ruimtelijkeWereld)||8;
    const point=obj.getWorldPosition(v());
    if(partition&&document.body.dataset.ruimtelijkeWereld){
      if(!obj.geometry.boundingBox)obj.geometry.computeBoundingBox();
      obj.geometry.boundingBox.getCenter(point).applyMatrix4(obj.matrixWorld);
    }
    const key=partition?`${Math.floor((point.x+4)/width)}:${Math.floor((point.z+4)/depth)}:${obj.castShadow}:${obj.receiveShadow}`:'single';
    const entries=dest.get(key)??[];
    if(!entries.length)dest.set(key,entries);
    entries.push(obj);
  });
  for(const [material,buckets] of materials)for(const entries of buckets.values()){
    if(entries.length<3)continue;
    const pieces=entries.map(obj=>{
      const geometry=!partition&&obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();
      const count=geometry.attributes.position.count;
      if(partition&&!geometry.index)geometry.setIndex(new T.Uint32BufferAttribute(Uint32Array.from({length:count},(_,i)=>i),1));
      geometry.applyMatrix4(basis?basis.clone().multiply(obj.matrixWorld):obj.matrixWorld);
      for(const name of Object.keys(geometry.attributes)){
        if(!['position','normal','uv'].includes(name)&&!(name==='color'&&obj.material.vertexColors))geometry.deleteAttribute(name);
      }
      if(!geometry.attributes.uv)geometry.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(2*count),2));
      return geometry;
    });
    const merged=mergeGeometries(pieces);
    if(merged){
      const mesh=new T.Mesh(merged,material);
      mesh.name='Wereldbatch · '+(material.name||material.type);
      mesh.castShadow=entries[0].castShadow;
      mesh.receiveShadow=entries[0].receiveShadow;
      output.add(mesh);
      for(const obj of entries)obj.removeFromParent();
    }
    for(const geometry of pieces)geometry.dispose();
  }
  layer.add(output);
}


import * as lighting from '/clashgrid-lunara-speeltest/lunara/demo/maanpoort/platformlicht.js';
import {courtyardMaterials} from '/clashgrid-lunara-speeltest/lunara/demo/courtyard-assets.js';
import {numeralCaster} from '/clashgrid-lunara-speeltest/lunara/demo/tuinroute/inleg.js';
const goldCourses=lighting.goldCourses, V=v;
export async function regalia(renderer,world,stops,skin){
  const integrated=true,moonEdition=true,asset={},courtyard=await courtyardMaterials(renderer);
  const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.48,...extra});
  const veins=marbleTexture();
  const m={
    marble:new T.MeshPhysicalMaterial({color:0xffeee6,map:veins,normalMap:asset.normalMap,
      normalScale:new T.Vector2(.18,.18),roughness:.32,clearcoat:.58,clearcoatRoughness:.29,envMapIntensity:1.04}),
    blush:mat(0xf4c5c6,{map:veins,roughness:.42}),
    gold:mat(0xeeb15a,{metalness:.78,roughness:.24,envMapIntensity:1.65}),
    lightGold:mat(0xffdf8f,{metalness:.63,roughness:.23,envMapIntensity:1.75}),
    amethyst:mat(0xaf55ee,{metalness:.29,roughness:.21,flatShading:true,emissive:0x7422ad,emissiveIntensity:.39,envMapIntensity:1.49}),
    crystalFacet:new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,metalness:.47,roughness:.15,flatShading:true,
      side:T.DoubleSide,clearcoat:1,iridescence:.24,emissive:0x6928a8,emissiveIntensity:.20,envMapIntensity:1.55}),
    pearl:mat(0xc9d8ff,{metalness:.25,roughness:.12}),
    enamel:mat(0x563087,{metalness:.52,roughness:.31,map:asset.colorMap,envMapIntensity:1.45}),
    lampGlass:mat(0xffdfa0,{emissive:0xffa53a,emissiveIntensity:2.9,roughness:.25}),
    rock:mat(0x705876,{roughness:.83,map:asset.colorMap}),
    hedge:mat(0x455b36,{roughness:.91}),
    flower:mat(0xffffff,{roughness:.69,side:T.DoubleSide}),
    rose:mat(0xec7fbf,{roughness:.68,side:T.DoubleSide}),
    lilac:mat(0xbc75ea,{roughness:.67,side:T.DoubleSide}),
  };
  if(courtyard){
    const envMap=courtyard.reflection.texture;
    Object.assign(m.marble,{color:new T.Color(0xfff1de),map:courtyard.color,
      normalMap:courtyard.normal,roughnessMap:courtyard.roughness,roughness:.58,
      clearcoat:.51,clearcoatRoughness:.23,envMap,envMapIntensity:.97});
    m.marble.normalScale.set(.35,.35);
    m.paving=pavedMarble(m.marble.clone());
    Object.assign(m.blush,{map:courtyard.color,roughnessMap:courtyard.roughness,roughness:.77,envMap,envMapIntensity:.56});
    Object.assign(m.gold,{metalness:.90,roughness:.25,envMap,envMapIntensity:1.68,emissive:new T.Color(0x9b582d),emissiveIntensity:.07});
    Object.assign(m.lightGold,{metalness:.89,roughness:.19,envMap,envMapIntensity:1.69});
    m.crownGold=mat(0xeeb15a,{metalness:.68,roughness:.27,envMap,envMapIntensity:1.26,
      emissive:0x8c4a24,emissiveIntensity:.09});
    Object.assign(m.amethyst,{envMap,envMapIntensity:1.42});
    Object.assign(m.crystalFacet,{envMap,envMapIntensity:1.30,metalness:.31,roughness:.15,emissiveIntensity:.34});
    Object.assign(m.enamel,{map:courtyard.color,normalMap:courtyard.normal,roughnessMap:courtyard.roughness,
      color:new T.Color(0x57317d),roughness:.39,envMap,envMapIntensity:1.16});
    m.enamel.normalScale.set(.20,.20);
    m.recess=mat(0x3e214c,{map:courtyard.color,metalness:.28,roughness:.57,envMap,envMapIntensity:.78});
    m.roof=mat(0x46356d,{metalness:.51,roughness:.32,envMap,envMapIntensity:1.15});
    m.blossom=mat(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.58,emissive:0x49274d,emissiveIntensity:.16});
    m.leaf=mat(0xffffff,{side:T.DoubleSide,roughness:.45,envMap,envMapIntensity:.35});
    m.crystalRibbon=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.64,
      depthWrite:false,blending:T.AdditiveBlending});
    m.hedge.color.set(0x324329);
    m.lampGlass.emissiveIntensity=2.35;
  }
  if(integrated)for(const [name,material] of Object.entries(m))material.name='Maantuinen · '+name;
  if(integrated)for(const material of [m.gold,m.lightGold,m.hedge])material.userData.mobileFiligree=true;
  m.etched=Boolean(courtyard);
  let botany,palaceArt,orchard;
  if(moonEdition){
        m.grafts=[];
    m.courses=lighting.goldCourses(m.gold,stops[0]);
    for(const material of [m.gold,m.lightGold,m.hedge])material.userData.gardenFiligree=true;
    m.activeCrystal=m.crystalFacet.clone();m.activeCrystal.emissive.set(0xa734fb);
    m.crystalFacet.color.set(0xe4c3ff);m.crystalFacet.roughness=.23;m.crystalFacet.metalness=.21;
    m.activeCrystal.color.copy(m.crystalFacet.color);m.activeCrystal.roughness=.24;m.activeCrystal.metalness=.14;
    m.enamel.color.set(0x361846);m.enamel.metalness=.32;m.enamel.roughness=.34;
    m.enamel.emissive.set(0x602368);m.enamel.emissiveIntensity=.48;
    const interior=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 facetUV;')
        .replace('#include <uv_vertex>','#include <uv_vertex>\nfacetUV=uv;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 facetUV;')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
           vec2 p=facetUV;float tilt=normalize(vViewPosition).x*.10;
           float cut=abs(p.x-.15-.66*p.y-tilt);
           float field=smoothstep(.03,.46,p.y)*(1.-smoothstep(.72,1.,p.y));
           float edge=pow(1.-min(1.,2.*min(p.x,1.-p.x)),10.);
           float core=field*(.19+.50*exp(-cut*14.)+.22*step(cut,.18));
           totalEmissiveRadiance*=.32+core*1.6;
           totalEmissiveRadiance+=vec3(.69,.17,1.1)*core+edge*vec3(.38,.09,.43);
         `);
    };
    m.crystalFacet.onBeforeCompile=interior;m.activeCrystal.onBeforeCompile=interior;
    m.marble.color.set(0xf6e5d7);m.marble.clearcoat=.67;m.marble.clearcoatRoughness=.19;
  }
  const baseMat={...m,amethyst:m.amethyst.clone(),activeCrystal:m.activeCrystal.clone(),courses:goldCourses(m.gold,V())};
  const template=roundPlatform(new T.Group(),V(),baseMat,true);
  batchDetails(template.g,true);
  // Two jewel settings flank each local inlay and share its foot-contact light.
  for(const side of [-1,1]){
    const cut=mesh(template.g,gemGeo,baseMat.activeCrystal,side*1.52,.109,.57,.07,.155,.066);
    cut.rotation.z=-side*.38;
  }

  const caster=await numeralCaster(m.gold);
  const pads=stops.map((centerPoint,i)=>{
    const g=template.g.clone(),center=stops[i],courses=goldCourses(m.gold,center);
    const glow=template.glow.clone(),jewel=baseMat.amethyst.clone(),facet=baseMat.activeCrystal.clone();
    const replace=new Map([[template.glow,glow],[baseMat.amethyst,jewel],[baseMat.activeCrystal,facet],
      ...courses.map((c,n)=>[baseMat.courses[n].material,c.material])]);
    g.traverse(o=>{if(replace.has(o.material))o.material=replace.get(o.material);});
    g.position.copy(center);g.name="Level "+(21+i);world.add(g);
    const p={...template,g,glow,courses,activeJewel:jewel,activeCrystal:facet};

    const face=caster(p,21+i,0);
    return {...p,face,magic:lighting.platformMagic(p,face,skin,center,i,false)};
  });
  return {pads,m,courtyard};
}
export {batchDetails,crest,archBand,hoop,mesh,group,profile};
