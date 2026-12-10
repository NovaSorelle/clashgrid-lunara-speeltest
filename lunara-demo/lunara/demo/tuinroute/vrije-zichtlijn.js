import * as T from 'three';
import * as layout from './pad.js';
import {smoothLeg} from '../koningsroute/wandelbochten.js';
import {gardenCamera} from '../koningsroute/volgcamera.js';

// Sample the actual lens-to-target segment in both travel directions once at
// build-up. A spatial grid keeps placement queries local, even on a long route.
export function sightCorridor(){
  const grid=new Map(),cell=2;
  const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  const position=new T.Vector3(),controls=new T.EventDispatcher();
  controls.target=new T.Vector3();controls.update=()=>{};
  const camera=new T.PerspectiveCamera(),actor=new T.Group();
  const leg=(from,to)=>smoothLeg(layout.leg(from,to));
  for(const direction of [1,-1]){
    const follow=gardenCamera(camera,controls,{clipCamera(){}},layout,leg);
    const start=direction>0?0:layout.stops.length-1;
    follow.reset(true);
    for(let i=start;i+direction>=0&&i+direction<layout.stops.length;i+=direction){
      const curve=leg(i,i+direction),length=curve.getLength(),count=Math.ceil(length/.10);
      const trip={from:i,to:i+direction,curve,length,t:0,motion:{distance:t=>t}};
      for(let j=0;j<=count;j++){
        trip.t=length*j/count;actor.position.copy(curve.getPointAt(j/count));follow.update(.12,actor,trip,i);
        for(let k=0;k<=10;k++){
          position.lerpVectors(controls.target,camera.position,k/10);
          const id=key(position.x,position.z);
          if(!grid.has(id))grid.set(id,[]);
          grid.get(id).push(position.clone());
        }
      }
    }
  }
  return bounds=>{
    const margin=.44;
    for(let x=Math.floor((bounds.min.x-margin)/cell);x<=Math.floor((bounds.max.x+margin)/cell);x++)
      for(let z=Math.floor((bounds.min.z-margin)/cell);z<=Math.floor((bounds.max.z+margin)/cell);z++)
        for(const p of grid.get(x+','+z)??[])if(bounds.distanceToPoint(p)<margin)return false;
    return true;
  };
}