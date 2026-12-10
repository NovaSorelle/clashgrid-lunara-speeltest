import * as T from 'three';
import {seeded} from '../maanpoort/bloesem.js';
import {point,tangent,height,stops,clearance} from '../tuinroute/pad.js';

// The plantings follow a paired parterre. A low edge, a cushion of leaf and
// taller flowering spires remain legible on a phone. Each court has its own rhythm.
export const breeze={value:0};
const petalMesh=new T.SphereGeometry(1,7,4,0,Math.PI*2,0,Math.PI*.63);
const petalSilk=new T.MeshStandardMaterial({color:0xf9b5d2,roughness:.65,side:T.DoubleSide});
petalSilk.onBeforeCompile=shader=>{
  shader.uniforms.gardenTime=breeze;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float gardenTime;')
    .replace('#include <project_vertex>',`vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
      float seed=instanceMatrix[3].x*.42+instanceMatrix[3].z*.56;
      float age=fract(gardenTime*.071+seed);
      mvPosition.y+=2.35*(1.-age);
      mvPosition.x+=sin(gardenTime*.71+seed)*.24;
      mvPosition.z+=age*.24;
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;`);
};
const schemes=[
  [0xffc7cf,0xbd79cf,3,.44],[0xffb5c8,0xc283b3,5,.46],
  [0xe3b5fc,0x948ce8,3,.58],[0xffc4a4,0xe68bac,4,.43],
  [0xe1b7ed,0xe294be,2,.56],[0xca94ed,0x9476d2,5,.67],
  [0xf9b3d2,0xec99cf,4,.48],[0xe2c5fc,0xab9de6,3,.39],
  [0xffaabd,0xd78aa7,5,.63],[0xf0b4d7,0xa882d2,4,.53],[0xffc5da,0xc08ee4,6,.64],
  [0xc6a9ff,0xffdbdb,3,.54],[0xf7cddf,0xaf99fb,6,.44],[0xe7a9ce,0xbd92c9,5,.65],
  [0xff9cbb,0xf2c5bc,2,.48],[0xdbabff,0xa08aea,4,.63],[0xf7c9a7,0xba9cd6,6,.52],
  [0xffbdd3,0xf1adbc,3,.49],[0xc1a6ed,0xe19dbb,5,.57],[0xfbd6de,0xba96ed,4,.62]
];
export function parterre(world,i,materials,spray,leaf,flowers){
  const [pink,lilac,period,tall]=schemes[i],rng=seeded(9927+137*i);
  const items={leaf:[],flower:[],stone:[],hedge:[],rock:[]},stamp=new T.Object3D(),color=new T.Color();
  function add(key,p,rot,scale,tint){
    stamp.position.copy(p);stamp.rotation.set(...rot);stamp.scale.set(...scale);stamp.updateMatrix();
    items[key].push([stamp.matrix.clone(),color.set(tint).clone()]);
  }
  const v=new T.Vector3(),normal=new T.Vector3();
  const length=point(i).distanceTo(point(i+1)),count=Math.ceil(length/.13);
  for(const sign of [-1,1])for(let n=0;n<count;n++){
    const u=i+(n+.5)/count,p=point(u),d=tangent(u),angle=Math.atan2(d.x,d.z);
    normal.set(-d.z,0,d.x).normalize().multiplyScalar(sign);
    const wave=Math.cos((u-i)*period*Math.PI*2+.6*sign);
    for(let row=0;row<5;row++){
      const side=1.50+row*.39+.13*wave+.12*rng();
      v.copy(p).addScaledVector(normal,side);
      // The centre-to-centre ribbon widens into a radial skirt at landings.
      if(stops.some(s=>Math.hypot(s.x-v.x,s.z-v.z)<1.86))continue;
      if(clearance(v.x,v.z)<side-.22)continue;
      v.y=height(v.x,v.z);
      if(row===0&&n%2===0){
        v.y+=.043;add('stone',v,[0,angle,0],[.15,.095,.33],0xe8cda7);
      }
      const h=.11+.06*row+.08*rng(),size=.26+.12*rng();
      v.y+=h;
      if(row===4&&n%3===0){
        const crown=v.clone();crown.y-=.13;
        add('hedge',crown,[0,angle,0],[.44,.28+.06*wave,.45],0xffffff);
        for(let l=0;l<12;l++){
          const a=l*2.40,h=(l+.5)/12,r=.42*Math.sqrt(1-h*h);
          const tip=crown.clone();tip.x+=r*Math.cos(a);tip.z+=r*Math.sin(a);tip.y+=.31*h;
          add('leaf',tip,[-.65,1.57-a,.12],[.36,.32,.32],0xcce0ba);
        }
      }
      add('leaf',v,[-.62+rng()*.32,angle+rng()*2,rng()-.5],[size*1.35,size*1.3,size],0xc5d5ad);
      v.y+=.05+.048*row+.10*rng();const bloom=.18+.11*rng();
      add('flower',v,[-.60+rng()*.46,rng()*6,rng()-.5],[bloom,bloom,bloom],wave>.0?pink:lilac);
      if(row===3&&(n+sign)%period===0){
        for(let j=0;j<4;j++){v.y+=tall*.14;const k=.20-j*.021;add('flower',v,[.12,angle+j*.86,.26],[k,k*1.3,k],j%2?pink:lilac);}
      }
    }
  }
  const cuts=[];
  for(const sign of [-1,1])for(let n=0;n<3;n++){
    const u=i+.22+n*.26+.045*sign,p=point(u),d=tangent(u),setback=2.19+.23*Math.cos(i+n);
    const x=p.x-sign*d.z*setback,z=p.z+sign*d.x*setback;
    if(clearance(x,z)<2.06||stops.some(s=>Math.hypot(s.x-x,s.z-z)<2.3))continue;
    cuts.push([x,height(x,z)+.08,z,.40+.09*((i+n)%3),u*2.7,.96]);
    if((n+i)%3===0){
      const rock=new T.Vector3(x-sign*d.z*.35,height(x,z)+.09,z+sign*d.x*.35);
      add('rock',rock,[.24,i*1.63,.32],[.38,.19,.27],0xe8cddf);
    }
  }
  const group=new T.Group();group.name='Beplante route '+(i+1);world.add(group);
  if(cuts.length)materials.placeRepeated(group,'Rozen in de border',materials.pink,cuts,i%2?'#f5c2d5':'#e9b5ed');
  const round=new T.IcosahedronGeometry(1,1),kerb=new T.BoxGeometry(1,1,1);
  for(const [key,geom,mat] of [['stone',kerb,materials.marble],['hedge',round,materials.hedge],['rock',round,materials.rock],['leaf',spray,leaf],['flower',spray,flowers]]){
    const rows=items[key];if(!rows.length)continue;
    const bank=new T.InstancedMesh(geom,mat,rows.length);
    rows.forEach(([matrix,col],j)=>{bank.setMatrixAt(j,matrix);bank.setColorAt(j,col);});
    bank.computeBoundingSphere();group.add(bank);
  }
  const drift=new T.InstancedMesh(petalMesh,petalSilk,9);
  for(let n=0;n<9;n++){
    const u=i+(n+.5)/9,p=point(u),d=tangent(u),side=n%2?1:-1;
    stamp.position.set(p.x+d.z*1.58*side,height(p.x,p.z)+.18,p.z-d.x*1.58*side);
    stamp.scale.set(.026,.008,.017);stamp.rotation.set(n*.57,n*.82,n*.41);stamp.updateMatrix();
    drift.setMatrixAt(n,stamp.matrix);
  }
  drift.computeBoundingSphere();drift.boundingSphere.radius+=2.8;group.add(drift);
  return group;
}

// Keep collision data independent of what the GPU happens to draw this frame.
export function routeEnvelope(layout={stops,point,height,clearance}){
  const path=Array.from({length:(layout.stops.length-1)*50+1},(_,n)=>layout.point(n/50));
  for(const p of path)p.y=layout.height(p.x,p.z);
  const nearest=p=>layout.clearance(p.x,p.z);
  const boxes=[],ray=new T.Ray(),hit=new T.Vector3(),dir=new T.Vector3();
  function pathGap(box){
    let gap=Infinity;
    for(const q of path){
      if(box.max.y<q.y+.10||box.min.y>q.y+2.4)continue;
      const dx=Math.max(0,box.min.x-q.x,q.x-box.max.x),dz=Math.max(0,box.min.z-q.z,q.z-box.max.z);
      gap=Math.min(gap,Math.hypot(dx,dz));
    }
    return gap;
  }
  function solid(box,label){boxes.push({bounds:box.clone().expandByScalar(.13),label});}
  function clip(target,eye){
    const len=dir.subVectors(eye,target).length();if(len<.01)return;
    ray.set(target,dir.divideScalar(len));let max=len;
    let obstacle;
    for(const {bounds:box,label} of boxes){
      if(box.containsPoint(target))continue;
      if(ray.intersectBox(box,hit)&&target.distanceTo(hit)-.08<max){max=target.distanceTo(hit)-.08;obstacle=label;}
    }
    eye.copy(target).addScaledVector(dir,Math.max(.18,max));
    if(!layout.site||layout.clearance(eye.x,eye.z)>.94)
      eye.y=Math.max(eye.y,layout.height(eye.x,eye.z)+.28);
    return obstacle;
  }
  return {nearest,solid,clip,pathGap};
}
