import * as T from 'three';
import {LEVEL_ONE_ENAMEL,LEVEL_ONE_RADIUS} from '/clashgrid-lunara-speeltest/lunara/demo/tread-profile.js';

function numeralOne() {
  const shape=new T.Shape();
  shape.moveTo(-.31,-.50);
  shape.lineTo(.32,-.50);
  shape.lineTo(.32,-.431);
  shape.quadraticCurveTo(.144,-.423,.142,-.34);
  shape.lineTo(.135,.515);
  shape.lineTo(.061,.515);
  shape.quadraticCurveTo(-.118,.370,-.268,.294);
  shape.lineTo(-.242,.218);
  shape.quadraticCurveTo(-.148,.268,-.095,.253);
  shape.quadraticCurveTo(-.074,.243,-.074,.184);
  shape.lineTo(-.071,-.343);
  shape.quadraticCurveTo(-.074,-.426,-.31,-.431);
  shape.closePath();
  return shape;
}

function relief(shape,depth,bevel,material) {
  return new T.Mesh(new T.ExtrudeGeometry(shape,{
    depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel*.56,bevelSegments:2,steps:1,curveSegments:14,
  }),material);
}

function levelOneInlay(platform) {
  const {g}=platform;
  const group=new T.Group();
  group.name='Level 1 · verdiept goudreliëf';
  const bezel=new T.MeshStandardMaterial({color:0xa87837,metalness:.66,roughness:.39,envMap:platform.reflection});
  const face=new T.MeshStandardMaterial({color:0xffcb70,metalness:.82,roughness:.24,
    envMap:platform.reflection,envMapIntensity:1.22,emissive:0xc56b21,emissiveIntensity:.08});
  const recess=new T.MeshStandardMaterial({color:0x8c4d22,metalness:.54,roughness:.45});
  const shape=numeralOne();
  const backing=relief(shape,.007,.023,bezel);
  backing.position.z=.004;
  const groove=new T.Shape();
  groove.moveTo(.034,.371);groove.lineTo(.056,.300);groove.lineTo(.053,-.325);
  groove.lineTo(.026,-.383);groove.lineTo(.009,-.319);groove.lineTo(.012,.296);groove.closePath();
  shape.holes.push(groove);
  const gilding=relief(shape,.012,.008,[face,bezel]);
  gilding.name='Levelnummer 1 · vergulde bovenkant';
  gilding.position.z=.010;
  group.add(backing,gilding);
  const incised=new T.Mesh(new T.ShapeGeometry(groove),recess);
  incised.position.z=.019;
  group.add(incised);
  const studShape=new T.Shape([new T.Vector2(0,.034),new T.Vector2(.023,0),new T.Vector2(0,-.034),new T.Vector2(-.023,0)]);
  const facets=new T.MeshStandardMaterial({color:0xffe6aa,metalness:.55,roughness:.24});
  for(const [x,y] of [[-.168,-.462],[.206,-.462],[.027,.399]]){
    const dot=relief(studShape,.003,.003,facets);
    dot.position.set(x,y,.023);
    group.add(dot);
  }
  group.traverse(object=>{if(object.isMesh)object.receiveShadow=true;});
  const bounds=new T.Box3().setFromObject(group,true), center=bounds.getCenter(new T.Vector3()), scale=.91;
  group.rotation.x=-Math.PI*.5;
  group.position.set(-center.x*scale,LEVEL_ONE_ENAMEL+.010-bounds.max.z*scale,center.y*scale);
  group.scale.setScalar(scale);
  g.add(group);
  return {group,face};
}

function stamp(parent,geo,material,x,y,z) {
  const mark=new T.Mesh(geo,material);
  mark.position.set(x,y,z);
  mark.rotation.x=-Math.PI*.5;
  parent.add(mark);
  return mark;
}

function levelTwoInlay(platform) {
  // A cast serif glyph with a rounded shoulder, slanted spine and flared foot.
  const shape=new T.Shape();
  shape.moveTo(-.31,.27);
  shape.bezierCurveTo(-.26,.59,.22,.63,.31,.36);
  shape.bezierCurveTo(.44,.07,.07,-.12,-.16,-.33);
  shape.lineTo(.18,-.33);
  shape.quadraticCurveTo(.272,-.33,.30,-.222);
  shape.lineTo(.35,-.223);shape.lineTo(.306,-.49);shape.lineTo(-.34,-.49);
  shape.lineTo(-.34,-.423);
  shape.bezierCurveTo(-.18,-.218,.16,.067,.134,.317);
  shape.bezierCurveTo(.122,.506,-.158,.518,-.25,.25);
  shape.closePath();
  const face=new T.MeshStandardMaterial({color:0xffcf78,metalness:.82,roughness:.22,
    envMap:platform.reflection,emissive:0xffb94e,emissiveIntensity:.3});
  const edge=new T.MeshStandardMaterial({color:0xc38b43,metalness:.74,roughness:.30,envMap:platform.reflection});
  const glyph=relief(shape,.019,.012,[face,edge]);
  glyph.geometry.center();glyph.name='2 · gegoten goud';
  glyph.rotation.order='YXZ';glyph.rotation.set(-Math.PI*.5,-.87,0);glyph.scale.setScalar(.91);
  glyph.position.y=LEVEL_ONE_ENAMEL+.013;glyph.receiveShadow=true;
  platform.g.add(glyph);
  return face;
}

function routeMedal(g,number,gold,enamel){
  const badge=new T.Group();badge.position.set(0,.27,-.67);badge.rotation.x=-.19;g.add(badge);
  const back=new T.Mesh(new T.CylinderGeometry(.33,.31,.068,40),enamel);
  back.rotation.x=Math.PI*.5;badge.add(back);
  const rim=new T.Mesh(new T.TorusGeometry(.319,.021,7,48),gold);rim.position.z=.044;badge.add(rim);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.font='italic 103px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.shadowColor='#49211f';ctx.shadowBlur=3;ctx.shadowOffsetY=3;
  const gilt=ctx.createLinearGradient(0,20,0,105);
  gilt.addColorStop(0,'#fff8cc');gilt.addColorStop(.51,'#ffe79d');gilt.addColorStop(.84,'#e5a84c');gilt.addColorStop(1,'#ffecb4');
  ctx.fillStyle=gilt;ctx.fillText(String(number),63,69);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const numeral=new T.Mesh(new T.PlaneGeometry(.51,.51),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  numeral.position.set(0,.008,.052);badge.add(numeral);
  badge.position.y+=.36;
}

export function placePlatformSigns(world, stops, platforms,moonEdition=false,fountain=false,regional=false) {
  const inlay={face:platforms[0].face,group:platforms[0].g};
  const secondFace=fountain?levelTwoInlay(platforms[1]):null;
  const invisible=new T.MeshBasicMaterial({visible:false,side:T.DoubleSide});
  const gold=new T.MeshStandardMaterial({color:0xf9bd57,metalness:.70,roughness:.31,
    envMap:platforms[0].reflection,emissive:0x9a571d,emissiveIntensity:.13});
  const enamel=new T.MeshStandardMaterial({color:0x341e4e,metalness:.32,roughness:.37});
  const star=new T.Shape(Array.from({length:10},(_,i)=>{
    const r=i%2?.055:.107, a=Math.PI/2+i*Math.PI/5;
    return new T.Vector2(Math.cos(a)*r,Math.sin(a)*r);
  }));
  const starGeo=new T.ExtrudeGeometry(star,{depth:.012,bevelThickness:.004,bevelSize:.004,bevelSegments:1});
  const lockCase=new T.BoxGeometry(.172,.13,.024);
  const lockLoop=new T.TorusGeometry(.056,.013,6,18,Math.PI);
  const keyhole=new T.CircleGeometry(.015,12);
  const lockPlate=new T.CircleGeometry(.19,24);
  const names=platforms.map(({g},i)=>{
    if(moonEdition&&!regional&&i>0&&!(fountain&&i===1))routeMedal(g,i+1,gold,enamel);
    const royal=regional||i===0||fountain&&i===1;
    const hit=stamp(g,new T.CircleGeometry(royal?LEVEL_ONE_RADIUS:1.43,48),invisible,0,royal?LEVEL_ONE_ENAMEL:.205,0);
    hit.userData.level=i;
    const lock=new T.Group();
    g.add(lock);
    stamp(lock,lockPlate,enamel,0,.225,0);
    stamp(lock,lockCase,gold,0,.241,.027);
    const shackle=stamp(lock,lockLoop,gold,0,.246,-.044);
    stamp(lock,keyhole,enamel,0,.257,.027);
    const stars=Array.from({length:3},(_,n)=>stamp(g,starGeo,gold,.245*(n-1),.220,i===0?.655:.64));
    return {hit,lock,shackle,stars};
  });
  const hits=names.map(({hit})=>hit);
  const raycaster=new T.Raycaster(), cursor=new T.Vector2();
  const rim=new T.TorusGeometry(1,.018,7,60);
  const halo=new T.Group();
  const ribbons=new T.Group();
  if(fountain||regional){
    for(let i=0;i<3;i++){
      const material=new T.MeshBasicMaterial({color:i===1?0xe1b0ff:0xffe2a2,transparent:true,opacity:0,
        depthWrite:false,blending:T.AdditiveBlending});
      const path=Array.from({length:31},(_,j)=>{
        const f=j/30,a=f*Math.PI*1.17+i*2.094,r=1.46-.49*f;
        return new T.Vector3(r*Math.cos(a),.22+.56*f,r*Math.sin(a));
      });
      ribbons.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),32,.016,5),material));
    }
    halo.add(ribbons);ribbons.visible=false;
  }
  const rings=[0xffd989,0xb258eb].map(color=>{
    const material=new T.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
    const ring=new T.Mesh(rim,material);
    ring.rotation.x=-Math.PI*.5;
    halo.add(ring);
    return ring;
  });
  const geometry=new T.BufferGeometry();
  const positions=new Float32Array(20*3), colors=new Float32Array(positions.length);
  for(let i=0;i<20;i++)new T.Color(i%3===0?0xc561fb:0xffd89e).toArray(colors,i*3);
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  const motes=new T.Points(geometry,new T.PointsMaterial({size:.075,vertexColors:true,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
  motes.frustumCulled=false;
  halo.add(motes);halo.visible=false;world.add(halo);
  let started, inlayAlignment,unlocking;
  return {
    numeralFace:inlay.face,secondFace,
    pick(x,y,camera){
      raycaster.setFromCamera(cursor.set(x,y),camera);
      return raycaster.intersectObjects(regional?hits.filter(h=>h.parent.visible):hits,false)[0]?.object.userData.level??null;
    },
    center(point,index=0){return platforms[index].g.localToWorld(point.set(0,LEVEL_ONE_ENAMEL,0));},
    alignment(){
      if(!inlayAlignment){
        const position=new T.Box3().setFromObject(inlay.group,true).getCenter(new T.Vector3());
        const middle=platforms[0].g.getWorldPosition(new T.Vector3());
        inlayAlignment={deltaX:position.x-middle.x,deltaZ:position.z-middle.z};
      }
      return inlayAlignment;
    },
    status(progress,unlocked){
      names.forEach(({lock,stars},i)=>{
        lock.visible=i>unlocked;
        stars.forEach((star,n)=>{star.visible=n<progress[i];});
      });
    },
    flash(i,now){started=now;halo.position.copy(stops[i]);halo.visible=true;},
    unlock(i,now){
      this.flash(i,now);
      if(!regional&&(i!==1||!fountain))return;
      unlocking=names[i];unlocking.lock.visible=true;ribbons.visible=true;
    },
    update(now,reduced,selected,externalNumeral=false){
      const age=(now-(started??-100000))/1000;
      const pulse=halo.visible&&age<1 ? (1-age)*.26 : 0;
      if(!externalNumeral)inlay.face.emissiveIntensity=.08+(selected ? .09 : 0)+pulse;
      if(!halo.visible)return;
      const life=(now-started)/(reduced?320:unlocking?1750:1000);
      if(life>=1){
        halo.visible=false;ribbons.visible=false;
        if(unlocking){
          unlocking.lock.visible=false;unlocking.lock.position.y=0;unlocking.lock.rotation.y=0;unlocking.lock.scale.setScalar(1);
          unlocking.shackle.position.z=-.044;unlocking=null;
        }
        return;
      }
      if(unlocking){
        const lift=T.MathUtils.smoothstep(life,.12,.87);
        unlocking.shackle.position.z=-.044-.11*T.MathUtils.smoothstep(life,.10,.46);
        unlocking.lock.position.y=reduced?0:lift*.72;
        unlocking.lock.scale.setScalar((1+.29*Math.sin(Math.PI*life))*(1-T.MathUtils.smoothstep(life,.62,1)));
        unlocking.lock.rotation.y=reduced?0:lift*1.8;
        ribbons.rotation.y=reduced?0:life*2.4;ribbons.visible=!reduced;
        ribbons.scale.setScalar(.60+life*.84);
        ribbons.children.forEach(arc=>{arc.material.opacity=.85*Math.sin(Math.PI*life);});
      }
      for(const [i,ring] of rings.entries()){
        const r=.77+i*.23+(reduced?0:life*.85);
        ring.scale.setScalar(r);
        ring.position.y=.222+i*.043;
        ring.material.opacity=(1-life)*(.77-i*.20);
      }
      motes.visible=!reduced;
      motes.material.opacity=(1-life)*.85;
      if(reduced)return;
      for(let i=0;i<20;i++){
        const a=i/20*Math.PI*2+life*(i%2?.36:-.30),r=.56+life*1.03;
        positions.set([Math.cos(a)*r,.24+life*(.31+i%3*.19),Math.sin(a)*r],i*3);
      }
      geometry.attributes.position.needsUpdate=true;
    },
  };
}
