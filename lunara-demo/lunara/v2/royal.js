import * as T from 'three';
import {mergeGeometries} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/loaders/GLTFLoader.js';
import {renderCompatibility} from '/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/render-compatibility.js';
import {crescent} from '../v1/jewels.js';
import {lightCourtyard,pavedMarble} from '../demo/courtyard-assets.js';
import {LEVEL_ONE_PROFILE,LEVEL_ONE_RADIUS,LEVEL_ONE_ENAMEL,LEVEL_ONE_ENAMEL_RADIUS} from '../demo/tread-profile.js';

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
const flowerGeo=(()=>{
  // One lobed blossom wraps around a five-fold centre.
  const positions=[0,-.17,0],indices=[];
  for(let i=0;i<30;i++){
    const a=tau*i/30,r=.71+.29*Math.cos(a*5);
    positions.push(Math.cos(a)*r,.23*(r-.71),Math.sin(a)*r);
    indices.push(0,(i+1)%30+1,i+1);
  }
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  result.setIndex(indices);result.computeVertexNormals();return result;
})();
const blossomGeo=(()=>{
  const coordinates=[],indices=[],colors=[];
  const ring=[[.09,.055,.04],[.37,.23,-.025],[.70,.31,.05],[.91,.22,.11],[1,.035,.16]];
  for(let petal=0;petal<5;petal++){
    const angle=petal*tau/5+.13, start=coordinates.length/3;
    for(let i=0;i<ring.length;i++){
      const [radius,width,height]=ring[i];
      for(let j=0;j<3;j++){
        const across=j-1, offset=width*across;
        coordinates.push(Math.cos(angle)*radius-Math.sin(angle)*offset,
          height+.10*across*across+.025*Math.sin(petal+i),Math.sin(angle)*radius+Math.cos(angle)*offset);
        const shade=.48+.11*i+.037*Math.abs(across);
        colors.push(shade,shade*(.64+.07*i),shade*(.77+.045*i));
        if(i>0&&j>0){const at=start+i*3+j;indices.push(at-4,at,at-1,at-4,at-3,at);}
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(coordinates,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
})();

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
function stoneColumn(parent,x,z,m){
  const c=group(parent,x,0,z);
  for(const [w,h,y,d] of [[.98,.16,.08,.88],[.86,.13,.224,.80],[.74,.07,.323,.72],[.66,2.44,1.58,.65],
    [.74,.10,2.84,.71],[.91,.13,2.96,.79],[.96,.085,3.073,.86]]){
    mesh(c,box,m.marble,0,y,0,w,h,d);
    mesh(c,box,m.gold,0,y+h*.54,0,w+.022,.025,d+.02);
  }
  for(const side of [-1,1]){
    mesh(c,box,m.blush,0,1.61,side*.334,.50,2.15,.016);
    for(const parallel of [-.25,.25])mesh(c,box,m.gold,parallel,1.60,side*.355,.025,2.14,.019);
    const f=group(c,0,1.36,side*.364);f.rotation.y=side===1?0:Math.PI;
    crest(f,0,0,0,.36,m);
    sprig(f,.50,-1,m);sprig(f,.50,1,m);
  }
  profile(c,[[.36,0],[.44,.045],[.34,.10],[.22,.16],[.09,.26],[.016,.36]],m.gold,0,3.115,0);
  mesh(c,gemGeo,m.gold,0,3.53,0,.042,.08,.045);
  return c;
}
function lantern(parent,x,y,z,scale,m){
  const g=group(parent,x,y,z,scale);
  const half=.13, small=.092, sides=6;
  const core=new T.CylinderGeometry(half,small,.30,sides,1);
  mesh(g,core,m.lampGlass,0,-.17,0);
  for(const [height,r] of [[-.325,.115],[-.286,.108],[-.035,.151],[-.008,.151],[.038,.115]]){
    mesh(g,new T.CylinderGeometry(r,r,.027,sides,1),m.gold,0,height,0);
  }
  profile(g,[[.10,0],[.13,.027],[.115,.046],[.065,.10],[.030,.14],[.007,.17]],m.gold,0,.018,0);
  profile(g,[[.006,0],[.035,.032],[.040,.055],[.105,.084],[.108,.109]],m.gold,0,-.425,0);
  const eye=mesh(g,new T.TorusGeometry(.042,.010,6,16),m.gold,0,.219,0);
  eye.rotation.y=Math.PI/2;
  mesh(g,gemGeo,m.amethyst,0,-.47,0,.030,.057,.032);
  for(let i=0;i<sides;i++){
    const a=tau*i/sides;
    const x=Math.sin(a),z=Math.cos(a);
    tube(g,[[x*small,-.305,z*small],[x*.117,-.20,z*.117],[x*.143,-.035,z*.143]],.011,m.gold);
    const trim=group(g,x*.126,-.13,z*.126);trim.rotation.y=a;
    tube(trim,[[-.043,-.055],[-.032,.04],[0,.068],[.029,.04],[.043,-.055]],.008,m.lightGold);
  }
  return g;
}
function lanternBracket(parent,x,y,z,scale,m,side){
  const g=group(parent,x,y,z,scale);
  const rail=group(g);rail.rotation.y=side*Math.PI/2;
  tube(rail,[[0,-.06],[0,.18],[.15,.27],[.30,.25],[.38,.12],[.29,.047],[.22,.10]],.021,m.gold);
  tube(rail,[[0,-.25],[.104,-.16],[.23,-.04],[.297,.14]],.014,m.gold);
  lantern(rail,.31,.033,0,.84,m);
}
function banner(parent,x,y,z,material,m){
  const g=group(parent,x,y,z);
  if(m.grafts){g.scale.set(1.13,1.42,1);g.position.z+=.038;}
  const geo=new T.PlaneGeometry(.53,1.05,12,24);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    p.setZ(i,Math.sin(x*50)*.025*Math.sin((.53-y)*2.9)+.035*Math.sin((.54-y)*3));
  }
  geo.computeVertexNormals();
  mesh(g,geo,material,0,-.45,0);
  const pole=mesh(g,new T.CylinderGeometry(.026,.026,.625,12),m.gold,0,.021,-.011);
  pole.rotation.z=Math.PI/2;
  for(const s of [-1,1])mesh(g,gemGeo,m.gold,s*.327,.021,-.011,.053,.041,.036);
}

function canopy(g,m,center,radius,seed=1,count=70){
  if(m.grafts){m.grafts.push({parent:g,center:center.clone(),radius});return;}
  const dummy=new T.Object3D();
  if(m.blossom)count=Math.floor(count*.59);
  const array=new T.InstancedMesh(m.blossom?blossomGeo:flowerGeo,m.blossom??m.flower,count);
  const colors=(m.blossom?['#a655fa','#bf6aed','#de63aa','#ffa0d0','#bb9eff','#ffd0df']:
    ['#8c3dba','#b458da','#e375bc','#e6a3d4','#c494ef','#f2a5c1']).map(c=>new T.Color(c));
  for(let i=0;i<count;i++){
    const a=tau*((i*.618+seed)%1),h=(i+.45)/count,b=Math.acos(1-2*h),d=.60+.37*((i*11%23)/23);
    const x=Math.sin(b)*Math.cos(a),y=Math.cos(b),z=Math.sin(b)*Math.sin(a);
    dummy.position.set(center.x+x*radius*d,center.y+y*radius*.63*d,center.z+z*radius*d);
    dummy.rotation.set(1.05*z,tau*(i%9)/9,-.85*x);
    dummy.scale.setScalar((m.blossom?.061:.046)+(i*17%19)*.0034);dummy.updateMatrix();
    array.setMatrixAt(i,dummy.matrix);array.setColorAt(i,colors[i%colors.length]);
  }
  array.computeBoundingSphere();g.add(array);return array;
}

function glossyLeaves(parent,m,centers){
  const leaf=new T.BufferGeometry();
  leaf.setAttribute('position',new T.Float32BufferAttribute([
    -.53,0,0,-.24,.05,-.27,.23,.09,-.30,.78,-.04,0,.26,.07,.29,-.20,.04,.26,0,.16,0,
  ],3));
  leaf.setIndex([0,5,6,5,4,6,4,3,6,3,2,6,2,1,6,1,0,6]);leaf.computeVertexNormals();
  const perBed=30;
  const plants=new T.InstancedMesh(leaf,m.leaf,centers.length*perBed);
  const placement=new T.Object3D(),hues=[0x3e5229,0x53752e,0x4c6030,0x626137,0x7d793b].map(value=>new T.Color(value));
  for(const [bed,center] of centers.entries())for(let i=0;i<perBed;i++){
    const theta=i*2.399+bed*.57,r=.23+(i%7)*.034;
    placement.position.copy(center).add(v(Math.cos(theta)*r,.044+Math.sin(i*.88)*.073,Math.sin(theta)*r));
    placement.rotation.set(.16*Math.sin(i),theta,-.35+Math.sin(i*1.14)*.39);
    placement.scale.setScalar(.109+(i%5)*.021);placement.updateMatrix();
    plants.setMatrixAt(bed*perBed+i,placement.matrix);plants.setColorAt(bed*perBed+i,hues[(i+bed*3)%hues.length]);
  }
  plants.computeBoundingSphere();parent.add(plants);
}
function planter(parent,x,y,z,scale,m){
  const g=group(parent,x,y,z,scale);
  const form=[[.31,.0],[.35,.055],[.30,.11],[.21,.16],[.13,.215],[.14,.285],[.26,.36],
    [.37,.44],[.46,.57],[.47,.66],[.45,.71],[.39,.71],[.39,.67]];
  profile(g,form,m.marble);
  for(const [radius,height,t] of [[.34,.054,.024],[.27,.15,.016],[.149,.258,.011],[.386,.46,.014],[.468,.666,.023],[.445,.711,.024]])hoop(g,radius,height,m.gold,t);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    tube(g,form.slice(5,10).map(([r,y])=>[Math.sin(a)*r,y,Math.cos(a)*r]),.009,m.gold);
  }
  const badge=crest(g,0,.48,.443,.39,m);
  badge.scale.x*=.86;
  mesh(g,sphere,m.hedge,0,.734,0,.411,.13,.396);
  m.placeRepeated(g,'Bloesem op marmer',m.pink,[[.02,.73,-.04,.38,.45,1.16]],'#ffd4f7');
  canopy(g,m,v(0,.82,.055),.39,.18,69);
  m.placeRepeated(g,'Overhangende bloemen',m.hanging,[[-.36,.41,.13,.43,0],[.35,.49,-.13,.44,2.4]],'#dea7ff');
}
function crystal(parent,x,y,z,scale,m){
  const g=group(parent,x,y,z,scale);
  profile(g,[[.53,0],[.61,.07],[.51,.19],[.32,.22]],m.etched?m.marble:m.rock);
  hoop(g,.51,.133,m.gold,.019);
  if(m.etched)hoop(g,.594,.074,m.lightGold,.013);
  const ribbonPoints=[],ribbonColors=[];
  for (const [px,pz,h,r,tilt,turn] of [[0,0,.92,.19,.10,.10],[-.27,.08,.66,.126,.42,.3],[.22,-.11,.74,.134,-.44,-.7],[.25,.19,.45,.097,-.35,.4],[-.33,-.13,.36,.078,.38,-.2]]){
    const solid=new T.Group();
    solid.position.set(px,.15,pz);solid.rotation.set(tilt*.30,turn,tilt);solid.updateMatrix();g.add(solid);
    const stone=new T.BufferGeometry(), positions=[], shades=[],facetUV=[];
    const color=new T.Color(), sides=5;
    for(let i=0;i<sides;i++){
      const a=i*tau/sides,b=(i+1)*tau/sides;
      const p=[Math.sin(a)*r*.83,0,Math.cos(a)*r*.83],q=[Math.sin(b)*r*.83,0,Math.cos(b)*r*.83];
      const f=[Math.sin(a)*r,h*.70,Math.cos(a)*r],u=[Math.sin(b)*r,h*.70,Math.cos(b)*r];
      const crown=[r*.13,h,-r*.10];
      for(const [a,b,c,shade] of [[p,q,f,.72],[q,u,f,.43],[f,u,crown,.77]]){
        positions.push(...a,...b,...c);
        for(const vertex of [a,b,c]){
          facetUV.push(vertex===crown?.5:vertex===p||vertex===f?0:1,vertex[1]/h);
          const gradient=m.etched?(vertex[1]/h-.30)*.22:0;
          color.setHSL(.744+i*.020,.72,shade+(i%3)*.07+gradient);
          if(m.grafts)color.setHSL(.725+i*.018,.78,Math.min(.83,.27+.38*vertex[1]/h+.075*(i%3))).convertSRGBToLinear();
          if(m.paletteCrystal)color.setScalar(.32+shade*.64+(i%3)*.07);
          shades.push(color.r,color.g,color.b);
        }
      }
      if(m.crystalRibbon&&i%2===0){
        const base=v(...p),edge=v(...q).sub(base),rise=v(...f).sub(base);
        const offset=edge.clone().cross(rise).normalize().multiplyScalar(.0016);
        for(const [u,vv,glow] of [[.14,.20,.14],[.40,.43,.74],[.10,.83,.14],[.23,.47,.42],[.43,.44,.78],[.10,.83,.14]]){
          const point=base.clone().addScaledVector(edge,u).addScaledVector(rise,vv).add(offset).applyMatrix4(solid.matrix);
          ribbonPoints.push(...point);
          if(m.paletteCrystal)ribbonColors.push(.78*glow,.84*glow,.95*glow);
          else ribbonColors.push(.46*glow,.19*glow,.95*glow);
        }
      }
    }
    stone.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    stone.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    if(m.grafts)stone.setAttribute('uv',new T.Float32BufferAttribute(facetUV,2));
    stone.computeVertexNormals();
    mesh(solid,stone,m.crystalFacet);
    for(let i=0;i<3;i++){
      const a=tau*i/5;
      tube(solid,[[Math.sin(a)*r*.83,0,Math.cos(a)*r*.83],[Math.sin(a)*r*.87,h*.095,Math.cos(a)*r*.87],[Math.sin(a)*r*.98,h*.25,Math.cos(a)*r*.98]],.010,m.gold);
    }
  }
  if(ribbonPoints.length){
    const glow=new T.BufferGeometry();
    glow.setAttribute('position',new T.Float32BufferAttribute(ribbonPoints,3));
    glow.setAttribute('color',new T.Float32BufferAttribute(ribbonColors,3));
    mesh(g,glow,m.crystalRibbon);
  }
  canopy(g,m,v(.27,.18,.12),.29,.34,31);
}

function gate(parent,x,y,z,m,matBanner,fittedTitle=false){
  const g=group(parent,x,y,z);
  const inner=1.45,out=1.94,spring=2.27;
  if(fittedTitle){
    const mount=group(g,0,spring+out-.115,.439);
    mount.name='Tuinpoort · montagelijn';
  }
  for(const s of [-1,1]){
    stoneColumn(g,s*2.08,0,m);
    stoneColumn(g,s*1.67,-.29,m).scale.set(.53,.755,.91);
    banner(g,s*2.08,2.65,.431,matBanner,m);
    lanternBracket(g,s*2.44,2.53,.39,1.12,m,s);
    lanternBracket(g,s*1.57,2.16,.39,.79,m,-s);
    for(let i=0;i<5;i++){
      const yy=.62+i*.32;
      const leaf=mesh(g,gemGeo,m.gold,s*1.62,yy,.46,.035,.092,.03);
      leaf.rotation.z=s*(-.43+i*.08);
    }
  }
  archBand(g,inner,out,.63,spring,m.marble,.025);
  archBand(g,inner-.026,inner+.052,.73,spring,m.blush,.012);
  archBand(g,inner+.069,inner+.103,.79,spring,m.gold,.007);
  archBand(g,inner+.129,inner+.165,.69,spring,m.lightGold,.008);
  archBand(g,out-.052,out-.016,.71,spring,m.gold,.008);
  archBand(g,out+.016,out+.047,.66,spring,m.gold,.010);
  for(const zSide of [-1,1]){
    const front=group(g,0,0,zSide*.407);front.rotation.y=zSide===1?0:Math.PI;
    if(!fittedTitle)crest(front,0,spring+out-.01,.036,m.grafts ? .63 : 1.03,m,true);
    for(let i=1;i<13;i++){
      if(i>5&&i<8)continue;
      const a=Math.PI*i/13,r=1.71;
      const leaf=group(front,Math.cos(a)*r,spring+Math.sin(a)*r,0,.22);
      leaf.rotation.z=a-Math.PI/2;
      sprig(leaf,.77,1,m);sprig(leaf,.77,-1,m);
    }
  }
  for(let i=0;i<=18;i++){
    const a=(i*.058+.003)*Math.PI;
    if(a>Math.PI||Math.abs(a-Math.PI/2)<.18)continue;
    const x=Math.cos(a)*2.00,y=spring+Math.sin(a)*1.99;
    mesh(g,sphere,m.hedge,x,y,-.02,.24,.17,.45);
    canopy(g,m,v(x,y+.045,.21),.34,i*.21,47);
    if(i%2!==0){
      for(let j=0;j<4;j++){
        const n=.22+j*.075;
        const xx=x-.19+j*.105;
        const stem=group(g,xx,y-.08,.37+(j%2)*.10);
        tube(stem,[[0,0],[.027,-n*.38],[-.022,-n*.72],[.024,-n]],.007,m.hedge);
        for(let k=0;k<5;k++){
          const blossom=mesh(stem,m.blossom?blossomGeo:flowerGeo,k%2?m.rose:m.lilac,.022+(k%2?-.038:.022),-k*n/5,.014,.060-k*.007);
          blossom.rotation.x=1.39;
        }
      }
    }
  }
  m.placeRepeated(g,'Paarse trossen langs de kroon',m.hanging,[
    [-1.52,2.75,.41,.59,.22],[-1.27,3.03,.41,.61,2.8],[-1.02,3.36,.41,.49,0],
    [1.01,3.40,.41,.47,1.3],[1.32,2.98,.42,.69,-.93],[1.58,2.66,.35,.60,2.7],
  ],'#e4acff');
  return g;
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

function deck(parent,x,y,z,m,scale=1){
  const g=group(parent,x,y,z,scale);
  const geo=new T.CircleGeometry(3.64,72);
  const floor=mesh(g,geo,m.paving??m.marble);
  floor.rotation.x=-Math.PI/2;
  for(const r of [2.67,2.73,3.38,3.57])hoop(g,r,.009,m.gold,.009);
  for(let i=0;i<14;i++){
    const a=tau*i/14;
    const q=group(g,Math.sin(a)*3.31,.011,Math.cos(a)*3.31,.25);
    q.rotation.set(-Math.PI/2,0,-a);
    mesh(q,gemGeo,m.gold,0,0,0,.091,.20,.009);
  }
}

function sky(scene,polished=false,moonEdition=false,environment=false){
  const colors=Float32Array.from({length:465},(_,i)=>{
    const rank=Math.floor(i/3),axis=i%3,twk=Math.sin((rank+1)*117.243+axis*16.52)*54718.18392;
    const w=twk-Math.floor(twk);
    return axis===0?(w-.5)*100:axis===1?4+w*32:-36-w*34;
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(colors,3));
  const stars=new T.Points(g,new T.PointsMaterial({color:0xf8e8ff,size:.068,transparent:true,opacity:.8,depthWrite:false,fog:false}));
  scene.add(stars);
  const moonMaterial=new T.ShaderMaterial({
    uniforms:environment?{legacyFade:{value:1}}:{},transparent:environment,depthWrite:!environment,
    vertexShader:`varying vec3 n;void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;${environment?'uniform float legacyFade;':''}
      float hash(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      float noise(vec3 p){vec3 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(a),hash(a+vec3(1,0,0)),f.x),mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),f.x),f.y),
        mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),f.x),mix(hash(a+vec3(0,1,1)),hash(a+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec3 p=normalize(n);float gray=.61+.30*noise(p*6.)-.36*pow(noise(p*11.),3.)+.11*noise(p*37.);
        gl_FragColor=vec4(mix(vec3(.47,.36,.65),vec3(1.,.92,.8),gray),${environment?'legacyFade':'1.'});}`,
  });
  const disc=mesh(scene,sphere,moonMaterial,polished?4.65:3.1,polished?12.35:10.6,-28,polished?1.70:2.14);
  if(moonEdition)disc.position.set(-2.76,14.85,-28);
  return [stars,disc];
}

function glowSprite(scene,x,y,z,size,color,texture,opacity=.70){
  const mat=new T.SpriteMaterial({map:texture,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false});
  const spr=new T.Sprite(mat);spr.position.set(x,y,z);spr.scale.setScalar(size);scene.add(spr);
  return spr;
}
function glowTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d');
  const g=ctx.createRadialGradient(48,48,1,48,48,47);
  for(const [t,a] of [[0,1],[.14,.77],[.32,.35],[.64,.065],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  return new T.CanvasTexture(canvas);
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

function batchBlossoms(layer,material,centerX){
  layer.updateMatrixWorld(true);
  const banks=[[],[]], location=new T.Vector3();
  layer.traverse(flower=>{
    if(!flower.isInstancedMesh||flower.material!==material)return;
    location.copy(flower.boundingSphere.center).applyMatrix4(flower.matrixWorld);
    banks[location.x<centerX?0:1].push(flower);
  });
  const local=new T.Matrix4(),transform=new T.Matrix4(),colour=new T.Color();
  for(const bank of banks){
    if(!bank.length)continue;
    const count=bank.reduce((total,flower)=>total+flower.count,0);
    const joined=new T.InstancedMesh(blossomGeo,material,count);
    joined.name='Tuinpoort · bloesems';
    let offset=0;
    for(const flower of bank){
      for(let i=0;i<flower.count;i++){
        flower.getMatrixAt(i,local);flower.getColorAt(i,colour);
        joined.setMatrixAt(offset,transform.multiplyMatrices(flower.matrixWorld,local));
        joined.setColorAt(offset,colour);offset++;
      }
      flower.removeFromParent();
    }
    joined.computeBoundingSphere();layer.add(joined);
  }
}

function carvedArch(entrance,m){
  archBand(entrance,1.608,1.764,.681,2.27,m.recess,.010);
  archBand(entrance,1.600,1.628,.737,2.27,m.gold,.006);
  archBand(entrance,1.748,1.787,.737,2.27,m.lightGold,.006);
  for(let i=1;i<=13;i++){
    const a=i*Math.PI/14,r=1.69;
    const sign=group(entrance,Math.cos(a)*r,2.27+Math.sin(a)*r,.393);
    sign.rotation.z=a-Math.PI/2;
    mesh(sign,gemGeo,m.gold,0,0,0,.065,.044,.020);
    mesh(sign,gemGeo,i%3===1?m.amethyst:m.lightGold,0,0,.015,.037,.026,.018);
  }
  for(const side of [-1,1]){
    const scroll=group(entrance,0,3.98,.462);
    tube(scroll,[[0,-.10],[side*.20,-.093],[side*.43,-.023],[side*.69,.046],[side*.81,.18],
      [side*.74,.287],[side*.60,.265],[side*.56,.19],[side*.63,.15],[side*.68,.19]],.024,m.gold);
    tube(scroll,[[side*.14,-.145],[side*.36,-.16],[side*.60,-.12],[side*.83,-.073],[side*.93,.04],
      [side*.90,.13],[side*.815,.128]],.012,m.lightGold);
    const accent=group(scroll,side*.37,-.092,.018,.22);
    accent.rotation.z=side*-.96;
    sprig(accent,.72,side,m);
    const panel=group(entrance,side*2.08,.86,.48);
    crest(panel,0,0,.009,.52,m,false);
    for(const dx of [-.22,.22]){
      tube(panel,[[dx,-.60],[dx,.47],[dx*.7,.61],[0,.66]],.008,m.lightGold);
      tube(panel,[[dx*.87,-.59],[dx*.87,.44],[dx*.63,.55],[0,.60]],.007,m.recess);
    }
  }
}

function platformLantern(parent,x,y,z,m){
  const g=group(parent,x,y,z);
  profile(g,[[.27,0],[.27,.05],[.21,.09],[.19,.13],[.16,.52],[.23,.56],[.23,.62]],m.marble);
  for(const [r,y] of [[.27,.05],[.20,.12],[.23,.59]])hoop(g,r,y,m.gold,.012);
  crest(g,0,.33,.15,.25,m);
  lantern(g,0,1.03,0,1.05,m);
}

function moonPool(parent,x,y,z,m){
  const pool=group(parent,x,y-.02,z);
  profile(pool,[[0,0],[1.33,0],[1.31,.04],[1.19,.06],[1.18,.12],[1.04,.13],[1.02,.16],[0,.16]],m.marble);
  profile(pool,[[.82,.16],[.99,.16],[1.01,.22],[.92,.25],[.96,.29],[.98,.33],[.82,.33],[.78,.30],[.79,.19]],m.marble);
  for(const [r,h,t] of [[1.21,.082,.011],[1.01,.217,.015],[.981,.33,.018],[.832,.33,.012]])hoop(pool,r,h,m.gold,t);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    const trim=mesh(pool,gemGeo,m.amethyst,Math.sin(a)*.979,.255,Math.cos(a)*.979,.034,.041,.018);
    trim.rotation.y=a;
  }
  const water=new T.MeshPhysicalMaterial({color:0x9caee0,metalness:.27,roughness:.19,clearcoat:1,
    envMap:m.gold.envMap,envMapIntensity:1.55,emissive:0x473d9c,emissiveIntensity:.23});
  mesh(pool,plate,water,0,.286,0,.827,.012,.827);
  profile(pool,[[.32,.292],[.29,.34],[.21,.38],[.13,.53],[.15,.66],[.22,.74],[.45,.81],
    [.51,.89],[.49,.94],[.43,.94],[.41,.907],[.24,.862],[.10,.88]],m.marble);
  for(const [r,h,t] of [[.28,.347,.013],[.166,.663,.011],[.507,.892,.016],[.450,.934,.017]])hoop(pool,r,h,m.gold,t);
  mesh(pool,plate,water,0,.907,0,.454,.012,.454);
  const emblem=mesh(pool,moonGeo,m.crownGold,0,1.13,0,.197);
  emblem.rotation.z=-.36;
  mesh(pool,gemGeo,m.amethyst,.055,1.12,.025,.048,.083,.045);
  const waterLight=new T.MeshBasicMaterial({color:0xc9c7ff,transparent:true,opacity:.48,
    depthWrite:false,blending:T.AdditiveBlending});
  for(let i=0;i<7;i++){
    const a=tau*i/7;
    const stream=group(pool);stream.rotation.y=a;
    tube(stream,[[.44,.912,0],[.495,.904,0],[.558,.81,0],[.65,.565,0],[.714,.309,0]],.008,waterLight);
  }
  const ripples=[.41,.61,.77].map(r=>hoop(pool,r,.306,waterLight.clone(),.007));
  return time=>ripples.forEach((ripple,i)=>{ripple.material.opacity=.13+.22*Math.sin(time*1.9-i*.9)**2;});
}

function moonPavilion(parent,x,y,z,m){
  const pavilion=group(parent,x,y,z);
  pavilion.name='Maanpaviljoen · doorkijk van de Tuinpoort';
  const columnProfile=[[.16,0],[.17,.085],[.14,.11],[.108,.17],[.083,1.42],[.115,1.53],[.155,1.60],[.16,1.66]];
  const dome=[[1.49,2.38],[1.54,2.45],[1.46,2.52],[1.34,2.74],[1.16,2.98],[.91,3.21],
    [.59,3.37],[.32,3.48],[.18,3.59],[.09,3.67],[0,3.67]];
  profile(pavilion,[[0,0],[1.60,.025],[1.57,.108],[1.49,.142],[0,.144]],m.marble);
  profile(pavilion,[[1.25,2.255],[1.43,2.255],[1.47,2.325],[1.47,2.385],[1.24,2.385]],m.marble);
  profile(pavilion,dome,m.roof);
  for(const [r,h,t] of [[1.52,.087,.013],[1.43,2.259,.023],[1.465,2.322,.023],[1.545,2.443,.025],[.17,3.586,.016]])
    hoop(pavilion,r,h,m.gold,t);
  const points=Array.from({length:6},(_,i)=>v(Math.cos(i*tau/6+.19)*1.32,0,Math.sin(i*tau/6+.19)*1.32));
  for(const [i,p] of points.entries()){
    const next=points[(i+1)%points.length];
    const arch=group(pavilion,(p.x+next.x)*.5,0,(p.z+next.z)*.5);
    arch.rotation.y=-Math.atan2(next.z-p.z,next.x-p.x);
    profile(pavilion,columnProfile,m.marble,p.x,.109,p.z);
    for(const [r,h] of [[.132,.22],[.142,1.724],[.158,1.762]])hoop(pavilion,r,h,m.lightGold,.013,p.x,p.z);
    archBand(arch,.48,.665,.19,1.70,m.marble,.011);
    archBand(arch,.492,.518,.211,1.70,m.lightGold,.005);
    const cap=mesh(arch,gemGeo,m.amethyst,0,2.22,.117,.052,.086,.043);
    cap.rotation.z=.10;
    if(i%2===0)lantern(pavilion,p.x*.81,1.72,p.z*.81,.70,m);
    const a=i*tau/6+.19;
    tube(pavilion,dome.slice(0,-1).map(([r,h])=>[Math.cos(a)*r,h+.015,Math.sin(a)*r]),.016,m.gold);
  }
  lantern(pavilion,0,2.30,0,1.35,m);
  const cres=mesh(pavilion,moonGeo,m.crownGold,0,3.90,.06,.24);
  cres.rotation.z=.27;
  return pavilion;
}

export async function decorate({renderer,world,court,asset,courtyard,stops,placeRepeated,placeModel,palace,floor,integrated=false,moonEdition=false,fittedTitle=false,fountainEdition=false,extendGarden,siteLayout}){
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
    const [trees,architecture,lighting]=await Promise.all([
      import('../demo/maanpoort/bloesem.js'),import('../demo/maanpoort/paleis.js'),import('../demo/maanpoort/platformlicht.js'),
    ]);
    botany=trees;palaceArt=architecture;m.grafts=[];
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
  if(siteLayout){
    const {buildTerraces, localFlowers}=await import('../demo/tuinroute/terrassen.js');
    const {pink,hanging}=localFlowers();
    Object.assign(m,{pink,hanging,placeRepeated});
    const silk=mat(0x71428e,{side:T.DoubleSide,roughness:.72});
    const platform=roundPlatform(world,stops[0],{...m,amethyst:m.activeCrystal},true);
    platform.g.traverse(piece=>{if(piece.isMesh)piece.receiveShadow=true;});
    const kit={renderer,world,m,silk,platform,group,mesh,profile,hoop,tube,gemGeo,moonGeo,crest,crystal,platformLantern,
      moonPavilion,archBand,lantern,roundPlatform,batchDetails,stoneColumn,banner,gate,carvedArch,siteLayout};
    world.fog.color.set(0xa58caa);world.fog.near=21;world.fog.far=88;
    world.environmentIntensity=.68;
    for(const light of world.children.filter(object=>object.isLight)){
      if(light.isHemisphereLight){
        light.color.set(0xffe6ed);light.groundColor.set(0x6e5e92);light.intensity=1.48;
      }else if(light.isDirectionalLight){
        light.color.set(light.position.x<0?0xffdda6:0xb6c4ff);
        light.intensity=light.position.x<0?2.45:.66;
      }
    }
    const terraces=await buildTerraces(kit,siteLayout,siteLayout.proof?5:19);
    kit.obstacles=terraces.obstacles;
    const district=await extendGarden(kit);
    return {platform,second:district.platforms[1],district,legacySky:[],update:terraces.update};
  }
}
