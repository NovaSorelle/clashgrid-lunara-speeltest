import * as T from 'three';
import {mergeGeometries} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/utils/BufferGeometryUtils.js';

const tau=Math.PI*2;
function seeded(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

// Each spray curves in depth and has a fixed orientation on a branch.
// The canopy keeps its parallax and holes when the player orbits a tree.
function sprayGeometry(){
  const g=new T.PlaneGeometry(1,1,document.body.dataset.procedureleWereld&&!document.body.hasAttribute('data-core-engineering')?2:3,2),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    p.setXYZ(i,x,y,.23*(1-4*x*x)-.23*y*y+.15*x*y);
  }
  g.computeVertexNormals();g.userData.blossomCard=true;
  return g;
}

function bough(start,middle,end,radius,tip,rng){
  const path=new T.QuadraticBezierCurve3(start,middle,end);
  const thin=document.body.dataset.procedureleWereld&&!document.body.hasAttribute('data-core-engineering')&&radius<.095;
  const rings=thin?5:8,sides=thin?6:8,p=[],c=[],idx=[],uv=[];
  const base=new T.Color(0x9e8796),warm=new T.Color(0xffe6d3);
  const up=new T.Vector3(0,0,1),radial=new T.Vector3(),v=new T.Vector3();
  const offset=rng()*tau;
  for(let j=0;j<=rings;j++){
    const t=j/rings,center=path.getPoint(t),axis=path.getTangent(t);
    const right=new T.Vector3().crossVectors(axis,up).normalize(),side=new T.Vector3().crossVectors(axis,right);
    for(let i=0;i<=sides;i++){
      const a=i/sides*tau,furrow=Math.cos(5*a+offset+t*1.9);
      radial.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a));
      const r=T.MathUtils.lerp(radius,tip,t)*(.97+.08*furrow);
      v.copy(center).addScaledVector(radial,r);
      p.push(...v.toArray());uv.push(i/sides,t*2);
      c.push(...base.clone().lerp(warm,.16+.52*Math.max(0,furrow)+.1*t).toArray());
      const n=j*(sides+1)+i;
      if(i<sides&&j<rings)idx.push(n,n+sides+1,n+1,n+1,n+sides+1,n+sides+2);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();return g;
}

export function growCherry({x,y,z,height,crownWidth,seedAngle,rng,bark,spray,bank}){
    const at=(a,b,c)=>new T.Vector3(x+a*height,y+b*height,z+c*height);
    const root=at(0,0,0),fork=at(.08,.47,.03);
    bark.push(bough(root,at(-.079,.23,-.025),fork,height*.059,height*.033,rng));
    for(let i=0;i<5;i++){
      const a=i*tau/5+seedAngle;
      bark.push(bough(at(.13*Math.sin(a),.008,.13*Math.cos(a)),at(.06*Math.sin(a),.016,.055*Math.cos(a)),
        at(-.012,.12,.004),height*.016,height*.025,rng));
    }
    for(let arm=0;arm<9;arm++){
      const a=arm*2.39996+seedAngle,span=crownWidth*(.57+.40*rng());
      const start=arm%3===0?at(.018,.28,.006):fork;
      const reach=at(Math.cos(a)*span,.55+arm*.031+rng()*.10,Math.sin(a)*span);
      const elbow=at(.03+Math.cos(a)*span*.55,.39+arm*.022,Math.sin(a)*span*.45);
      bark.push(bough(start,elbow,reach,height*(arm%3===0?.034:.024),height*.012,rng));
      for(let j=0;j<5;j++){
        const b=a+(j-2)*.49+(rng()-.5)*.51;
        const origin=reach.clone().lerp(elbow,.15+rng()*.35);
        const end=reach.clone().add(new T.Vector3(Math.cos(b)*height*.20,(.04+rng()*.19)*height,Math.sin(b)*height*.21));
        const via=origin.clone().lerp(end,.54);via.y-=height*.064;
        bark.push(bough(origin,via,end,height*.014,height*.0025,rng));
        for(let k=0;k<11;k++){
          const theta=k*2.4+rng()*.65,rad=height*(.019+.097*Math.sqrt(rng()));
          const p=end.clone().add(new T.Vector3(Math.cos(theta)*rad,(rng()-.45)*height*.086,Math.sin(theta)*rad));
          spray(p,height*(.096+.064*rng()),theta,-.84+rng()*1.08,(rng()-.5)*1.55,bank,.72+.29*rng());
        }
      }
    }
}

export {sprayGeometry,seeded};

export async function flowerGarden(world,style,first,floor,grafts,sourceTree,fountain=false,expanded=false,keepClear=null,texturePilot){
  const load=new T.TextureLoader();
  const [maple,leafMap]=await Promise.all(['kersentwijg','buxus'].map(name=>{
    const path=new URL('./'+name+'.webp',import.meta.url).href;
    return texturePilot?.image(load,path)??load.loadAsync(path);
  }));
  leafMap.colorSpace=T.SRGBColorSpace;leafMap.anisotropy=4;
  maple.colorSpace=T.SRGBColorSpace;maple.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map:maple,alphaTest:.39,alphaToCoverage:!document.body.hasAttribute('data-twintig'),side:T.DoubleSide,
    roughness:.76,emissive:0x552042,emissiveIntensity:.13});
  const wind={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.petalTime=wind;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float petalTime;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float phase=instanceMatrix[3].x*2.7+instanceMatrix[3].z*2.1;
        transformed.z+=.038*(position.y+.54)*sin(petalTime*1.35+phase);
        transformed.x+=.018*(position.y+.54)*cos(petalTime*.87+phase);`);
  };
  const rng=seeded(32591), bark=[], banks=[[],[],[]],colours=[0xffe6ea,0xe6a6d9,0xc485db,0xf6bfd3,0xf3c8ed].map(c=>new T.Color(c));
  const dummy=new T.Object3D(),tint=new T.Color();
  const spray=(pos,size,yaw,tilt,roll,bank,warm=1)=>{
    dummy.position.copy(pos);dummy.rotation.set(tilt,yaw,roll,'YXZ');
    dummy.scale.set(size*(.88+.20*rng()),size,size);dummy.updateMatrix();
    tint.copy(colours[Math.floor(rng()*colours.length)]).multiplyScalar(warm);
    banks[bank].push([dummy.matrix.clone(),tint.clone()]);
  };
  function tree(dx,dz,height,crownWidth,seedAngle){
    const x=first.x+dx,z=first.z+dz,y=floor(x,z)-.06;
    growCherry({x,y,z,height,crownWidth,seedAngle,rng,bark,spray,bank:dx<0?0:1});
  }
  tree(-4.06,-1.7,4.27,.45,.27);tree(4.68,-2.62,4.05,.43,.96);
  tree(-3.78,-7.80,3.98,.43,2.1);tree(fountain||expanded?10.3:4.96,-8.70,3.70,.47,1.08);
  tree(-4.06,2.13,3.33,.32,-1);tree(4.65,1.63,3.53,.32,2.34);
  if(fountain)tree(5.77,-15.86,4.52,.46,1.78);
  if(fountain)tree(13.71,-11.9,5.04,.47,.69);
  let barkSource;
  sourceTree.traverse(obj=>{if(obj.isMesh&&obj.material.name==='cherry_bark_0')barkSource=obj.material;});
  const barkMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,map:barkSource?.map,normalMap:barkSource?.normalMap,side:T.DoubleSide});
  barkMat.normalScale.set(.63,.63);
  const trunks=new T.Mesh(mergeGeometries(bark),barkMat);
  trunks.name='Kersenbomen · stam, wortels en vertakkingen';trunks.castShadow=true;trunks.receiveShadow=true;style.add(trunks);
  bark.forEach(g=>g.dispose());
  style.updateWorldMatrix(true,true);
  for(const {parent,center,radius} of grafts){
    const origin=parent.localToWorld(center.clone());
    const scale=parent.getWorldScale(new T.Vector3()).x,r=radius*scale;
    for(let i=0;i<16;i++){
      const a=i*2.39996+rng()*.30,height=rng(),reach=r*Math.sqrt(1-height*height)*.74;
      const pos=origin.clone().add(new T.Vector3(Math.sin(a)*reach,(height-.15)*r*.58,Math.cos(a)*reach));
      spray(pos,.77*r+rng()*r*.30,a,-.78+rng()*.80,(rng()-.5)*1.3,2);
    }
  }
  const leafMatrices=[];
  function hedge(x,y,z,rx,ry,rz,count,blooms){
    if((fountain||expanded)&&Math.hypot(x-.75,z-2.55)<2.24)return;
    if(keepClear){
      const p=keepClear(x,z,1.37+Math.max(rx,rz)),offset=y-floor(x,z);
      x=p.x;z=p.z;y=floor(x,z)+offset;
    }
    for(let i=0;i<count;i++){
      const a=i*2.39996+rng()*.16,h=.13+.87*rng(),rr=Math.sqrt(1-h*h);
      const p=new T.Vector3(x+rx*rr*Math.cos(a),y+ry*h,z+rz*rr*Math.sin(a));
      const sz=.14+.16*rng();
      dummy.position.copy(p);dummy.rotation.set(-h*.91,Math.PI*.5-a,(rng()-.5)*1.1,'YXZ');
      dummy.scale.set(sz,sz,sz);dummy.updateMatrix();
      leafMatrices.push(dummy.matrix.clone());
      if(i%blooms===0)spray(p.clone().add(new T.Vector3(0,.028,0)),sz*1.03,Math.PI*.5-a,-h*.83,.61-rng(),2,1.02);
    }
  }
  for(const side of [-1,1]){
    for(let j=0;j<20;j++){
      const dz=-4.85+j*.53,near=dz>-.7;
      const dx=side*((near?2.45:3.0)+Math.sin(j*.52)*.25+(dz>2?(dz-2)*.22:0));
      const x=first.x+dx,z=first.z+dz;
      const h=near?first.y:floor(x,z);
      hedge(x,h+.014,z,near?.66:.73,near?.31:.49,.57,45,near?7:13);
      if(j%2===0)hedge(x+side*.82,h-.026,z-.18,.78,.42,.67,40,9);
    }
    for(let j=0;j<10;j++){
      const z=first.z-5.8-j*.53,x=first.x+side*(2.5+.66*Math.cos(j*.35));
      hedge(x,floor(x,z),z,.63,.40,.65,31,16);
    }
  }
  if(fountain)for(let i=0;i<35;i++){
    const a=-.2+i*.097,x=4.62+Math.sin(a)*3.49,z=-1.52+Math.cos(a)*3.36;
    hedge(x,floor(x,z)+.03,z,.51,.28+.10*Math.cos(a*4),.48,24,5);
  }
  if(fountain)for(const [x,z,rx,rz] of [[7.35,2.1,1.0,.87],[8.46,.57,.79,1.35],[8.96,-1.95,.75,1.16],
    [6.54,-6.93,2.03,.82],[10.23,-4.95,1.81,1.2],[11.03,-1.74,1.02,1.83]]){
    const y=floor(x,z);
    hedge(x,y,z,rx,.45,rz,145,4);
    for(let i=0;i<64;i++){
      const a=i*2.39996,r=Math.sqrt(rng()),h=.16+.34*Math.sqrt(1-r*r);
      spray(new T.Vector3(x+rx*r*Math.cos(a),y+h,z+rz*r*Math.sin(a)),.26+.14*rng(),a,-1.05+.71*rng(),.4-rng(),2,1.1);
    }
  }
  const boxwood=new T.InstancedMesh(sprayGeometry(),new T.MeshStandardMaterial({map:leafMap,alphaTest:.49,
    alphaToCoverage:!document.body.hasAttribute('data-twintig'),side:T.DoubleSide,roughness:.67,color:0xbbc5a6}),leafMatrices.length);
  leafMatrices.forEach((mx,i)=>boxwood.setMatrixAt(i,mx));boxwood.computeBoundingSphere();boxwood.receiveShadow=true;
  boxwood.name='Buxus en bladeren langs de tuinpoort';world.add(boxwood);
  for(const [index,list] of banks.entries()){
    const b=new T.InstancedMesh(sprayGeometry(),mat,list.length);
    for(const [n,[matrix,color]] of list.entries()){b.setMatrixAt(n,matrix);b.setColorAt(n,color);}
    b.computeBoundingSphere();b.castShadow=true;b.receiveShadow=true;b.name='Bloesemtwijgen '+index;world.add(b);
  }
  // Fallen petals are small, double-curved solid meshes, also seen edge-on.
  const petal=new T.SphereGeometry(1,6,4,0,Math.PI*2,0,Math.PI*.62);
  const silk=new T.MeshStandardMaterial({color:0xf2a5c5,roughness:.69,side:T.DoubleSide});
  const drift=new T.InstancedMesh(petal,silk,32);
  drift.name='Neerdwarrelende bloesemblaadjes';drift.frustumCulled=false;world.add(drift);
  const seeds=Array.from({length:drift.count},()=>[rng()*9-4.5,rng()*8-5.8,rng(),rng()*.7+.5]);
  function update(time){
    wind.value=time;
    seeds.forEach(([x,z,phase,s],i)=>{
      const t=(phase+time*(.052+s*.018))%1;
      const courtPetal=fountain&&i%3===0;
      dummy.position.set(first.x+x+(courtPetal?4.8:0)+Math.sin(time*.66+i)*.22,first.y+.06+4.4*(1-t),first.z+z+.58*t-(courtPetal?7.4:0));
      dummy.rotation.set(i+time*s,i*.83+t*5,i*.75+Math.sin(time+i)*.72);
      dummy.scale.set(.026*s,.006*s,.018*s);dummy.updateMatrix();drift.setMatrixAt(i,dummy.matrix);
    });
    drift.instanceMatrix.needsUpdate=true;
  }
  update(0);return update;
}
