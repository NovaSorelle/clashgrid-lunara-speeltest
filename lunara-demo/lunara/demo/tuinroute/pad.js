import * as T from 'three';
import {floor} from '../../v1/garden.js';
import {stepSurface,LEVEL_ONE_RADIUS} from '../tread-profile.js';
import {haltes} from './catalogus.js';

const landscaped=document.body.hasAttribute('data-koningsroute');
const finish=document.body.hasAttribute('data-world-core');
function site(x,z,i){
  if(landscaped&&i>1){
    const [ox,oz]=haltes[1].xz;
    x=ox+.86*(x-ox);z=oz+.86*(z-oz);
  }
  return new T.Vector3(x,floor(x,z),z);
}
const oldHaltes=finish?haltes.slice(0,-1):haltes;
export const stops=oldHaltes.map(({xz:[x,z]},i)=>site(x,z,i));
// Hand-set waypoints keep each leg clear of the pavilion, planting and pillars.
const knots=stops.flatMap((p,i)=>{
  if(i===stops.length-1)return [p];
  const next=stops[i+1];
  const [x,z]=haltes[i].viaNaarVolgende??[(haltes[i].xz[0]+haltes[i+1].xz[0])/2,(haltes[i].xz[1]+haltes[i+1].xz[1])/2];
  if(landscaped&&i===0)return [p,site(-2.44,5.20,0)];
  return [p,site(x,z,i+1)];
});
const spline=new T.CatmullRomCurve3(knots,false,'centripetal');
const last=stops.length-1;
const finishForward=spline.getTangent(1).setY(0).normalize();
export const gateDistance=6.8;
export function finishSite(distance,side=0){
  const p=stops[last].clone().addScaledVector(finishForward,distance);
  p.x-=side*finishForward.z;p.z+=side*finishForward.x;
  return p.setY(floor(p.x,p.z));
}
export function finishDepth(p){
  return (p.x-stops[last].x)*finishForward.x+(p.z-stops[last].z)*finishForward.z;
}
const fountainDistance=10.60;
if(finish)stops.push(finishSite(fountainDistance));
export function point(f){
  return finish&&f>last?finishSite((f-last)*fountainDistance):spline.getPoint(T.MathUtils.clamp(f/last,0,1));
}
export function tangent(f){
  return finish&&f>=last?finishForward.clone():spline.getTangent(T.MathUtils.clamp(f/last,0,1)).normalize();
}
const legCache=new Map();
export function leg(from,to){
  const key=from+':'+to;
  if(legCache.has(key))return legCache.get(key);
  const count=Math.ceil(Math.abs(to-from)*28);
  const curve=new T.CatmullRomCurve3(Array.from({length:count+1},(_,i)=>point(from+(to-from)*i/count)));
  if(Math.abs(to-from)===1)legCache.set(key,curve);
  return curve;
}
export function nearest(x,z){
  let closest=0,best=Infinity;
  for(let i=0;i<stops.length;i++){
    const distance=(x-stops[i].x)**2+(z-stops[i].z)**2;
    if(distance<best){best=distance;closest=i;}
  }
  return closest;
}
const fullGarden=document.body.hasAttribute('data-twintig');
export function height(x,z){
  if(landscaped){
    // Fit the true flat marble skirts, with a continuous grade between them.
    let weighted=floor(x,z),total=1;
    for(let i=0;i<stops.length;i++){
      const p=stops[i],r=Math.hypot(x-p.x,z-p.z),radius=i===0?3.64:i===1?1.85:fullGarden?1.92:2.61;
      if(r>=radius+1.00)continue;
      const weight=1-T.MathUtils.smoothstep(r,radius,radius+1.00);
      const influence=weight/(1.00001-weight);
      const terrace=p.y-.012+(i===0?Math.max(0,floor(x,z)-p.y)*T.MathUtils.smoothstep(r,1.71,3.55):0);
      weighted+=influence*terrace;total+=influence;
    }
    return weighted/total;
  }
  const p=stops[nearest(x,z)],r=Math.hypot(x-p.x,z-p.z);
  return T.MathUtils.lerp(p.y-.012,floor(x,z),T.MathUtils.smoothstep(r,1.85,2.7));
}
export function ground(x,z){
  const p=stops[nearest(x,z)],r=Math.hypot(x-p.x,z-p.z);
  return r<=LEVEL_ONE_RADIUS?p.y+stepSurface(r):height(x,z)+.027;
}
export function ribbon(material,start,end,left,right,rise) {
  const pos=[],uv=[],indices=[];
  const samples=Math.ceil((end-start)*(landscaped?64:32)),width=landscaped&&right-left>1?12:1;
  for(let i=0;i<=samples;i++){
    const u=start+(end-start)*i/samples,p=point(u),d=tangent(u);
    const normal=new T.Vector2(-d.z,d.x).normalize();
    for(let j=0;j<=width;j++){
      const side=T.MathUtils.lerp(left,right,j/width);
      const x=p.x+normal.x*side,z=p.z+normal.y*side;
      pos.push(x,height(x,z)+rise,z);uv.push(side,u*4.5);
    }
    if(i>0)for(let j=0;j<width;j++){
      const a=i*(width+1)+j,b=a-width-1;
      indices.push(b,b+1,a,a,b+1,a+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;return mesh;
}

// Shared by paths, planting and furnishings; also considers the neighbouring
// bend. Sample spacing is below 20 cm even in the longest curve.
const corridor=landscaped?Array.from({length:(stops.length-1)*50+1},(_,n)=>point(n/50)):[];
export function freeSide(x,z,clearance){
  const pos=new T.Vector3(x,0,z);
  for(let turn=0;turn<16;turn++){
    let best=Infinity,closest;
    for(const q of corridor){
      const d=(pos.x-q.x)**2+(pos.z-q.z)**2;
      if(d<best){best=d;closest=q;}
    }
    const distance=Math.sqrt(best);
    if(!closest||distance>=clearance-.001)break;
    const dx=pos.x-closest.x,dz=pos.z-closest.z;
    pos.x+=(distance>.008?dx/distance:1)*(clearance-distance+.025);
    pos.z+=(distance>.008?dz/distance:0)*(clearance-distance+.025);
  }
  pos.y=height(pos.x,pos.z);return pos;
}
export function clearance(x,z){
  return Math.sqrt(corridor.reduce((min,p)=>Math.min(min,(x-p.x)**2+(z-p.z)**2),Infinity));
}
