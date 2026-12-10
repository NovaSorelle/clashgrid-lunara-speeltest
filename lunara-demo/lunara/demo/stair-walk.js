import * as T from 'three';
import {LEVEL_ONE_DECK,LEVEL_ONE_ENAMEL,stepSurface} from './tread-profile.js';

const vec=()=>new T.Vector3();
const quat=()=>new T.Quaternion();
const up=new T.Vector3(0,1,0);
const smooth=T.MathUtils.smootherstep;
const soleHeight=.071;

function aim(bone,from,to) {
  const parent=bone.parent.getWorldQuaternion(quat());
  const rotation=quat().setFromUnitVectors(from.normalize(),to.normalize());
  bone.quaternion.premultiply(parent.clone().invert().multiply(rotation).multiply(parent));
  bone.updateWorldMatrix(true,false);
}

function solve(leg,goal,roll,toeRoll,strength) {
  const {hip,knee,ankle,toe}=leg;
  const a=hip.getWorldPosition(vec()), b=knee.getWorldPosition(vec()), c=ankle.getWorldPosition(vec());
  const target=c.clone().lerp(goal,strength);
  const axis=target.clone().sub(a).normalize(), first=a.distanceTo(b), second=b.distanceTo(c);
  const length=T.MathUtils.clamp(a.distanceTo(target),Math.abs(first-second)+.0001,first+second-.0005);
  const along=(first*first+length*length-second*second)/(2*length);
  const bend=b.clone().sub(a);
  bend.addScaledVector(axis,-bend.dot(axis));
  if(bend.lengthSq()<1e-8){
    bend.set(0,0,1).applyQuaternion(roll);
    bend.addScaledVector(axis,-bend.dot(axis));
  }
  const mid=a.clone().addScaledVector(axis,along).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,first*first-along*along)));
  const footRoll=ankle.getWorldQuaternion(quat()).slerp(roll,strength);
  aim(hip,b.sub(a),mid.sub(a));
  const newKnee=knee.getWorldPosition(vec());
  aim(knee,ankle.getWorldPosition(vec()).sub(newKnee),a.addScaledVector(axis,length).sub(newKnee));
  ankle.quaternion.copy(knee.getWorldQuaternion(quat()).invert().multiply(footRoll));
  toe.quaternion.slerp(toeRoll,strength);
  ankle.updateWorldMatrix(true,true);
}

export function stairWalk(actor, scene, center, walk, routeSurface) {
  const {root}=actor;
  const legs=['Left','Right'].map(side=>Object.fromEntries(
    [['hip','UpLeg'],['knee','Leg'],['ankle','Foot'],['toe','ToeBase']]
      .map(([key,name])=>[key,scene.getObjectByName(side+name)])));
  const joints=legs.flatMap(leg=>Object.values(leg));
  const originalRotations=joints.map(()=>quat());
  let corrected=false;
  const ground=routeSurface??((x,z)=>stepSurface(Math.hypot(x-center.x,z-center.z))+center.y);
  function soleGround(x,z,yaw) {
    const dx=Math.sin(yaw), dz=Math.cos(yaw);
    let height=-Infinity;
    for(const offset of [-.060,.012,.106])for(const side of [-.062,0,.062]){
      height=Math.max(height,ground(x+offset*dx+side*dz,z+offset*dz-side*dx));
    }
    return height;
  }
  return {
    restore(){
      if(!corrected)return;
      joints.forEach((joint,i)=>joint.quaternion.copy(originalRotations[i]));
      corrected=false;
    },
    plan({curve,motion,length}){
      const savedPosition=root.position.clone(), savedHeading=root.rotation.y;
      const shoe=motion.contactClips?scene.getObjectByName('Lunara'):null;
      const indices=[[49389,40446,32944,22372,7925],[32370,7002,6742,37363,21695]];
      const anchors=[null,null],point=vec(),roll=quat(),goal=vec(),sole=vec(),delta=vec();
      let plantId=0;
      function sampleSole(index,vertex,out){
        shoe.getVertexPosition(indices[index][vertex],out);shoe.localToWorld(out);
        return out.y-ground(out.x,out.z);
      }
      function fitBoots(t){
        if(!shoe)return;
        const gait=motion.parts(t,0).filter(p=>motion.contactClips[p.key]).sort((a,b)=>b.w-a.w)[0];
        let floorLift=0;
        for(let i=0;i<legs.length;i++){
          const leg=legs[i];
          let nearest=0,minGap=Infinity;
          for(let j=0;j<indices[i].length;j++){
            const gap=sampleSole(i,j,point);
            if(gap<minGap){minGap=gap;nearest=j;}
          }
          const support=gait&&motion.contactClips[gait.key].contact[Math.floor(gait.f)]?.[i];
          let anchor=anchors[i];
          if(!support){anchors[i]=null;anchor=null;}
          else if(!anchor){
            sampleSole(i,nearest,sole);
            anchor=anchors[i]={id:++plantId,vertex:nearest,x:sole.x,z:sole.z};
          }
          delta.set(0,0,0);
          if(anchor){
            sampleSole(i,anchor.vertex,sole);
            delta.set(anchor.x-sole.x,0,anchor.z-sole.z).clampLength(0,.085);
          }
          delta.y=anchor?T.MathUtils.clamp(.0007-minGap,-.040,.095):Math.max(0,.0007-minGap);
          if(delta.lengthSq()>1e-8){
            leg.ankle.getWorldPosition(goal).add(delta);
            leg.ankle.getWorldQuaternion(roll);
            solve(leg,goal,roll,leg.toe.quaternion.clone(),1);
          }
          for(let j=0;j<indices[i].length;j++)floorLift=Math.max(floorLift,-sampleSole(i,j,point));
        }
        if(floorLift>.0005){root.position.y+=floorLift;root.updateMatrixWorld(true);}
      }
      if(motion.walkStarts!==undefined)return t=>{
        joints.forEach((joint,i)=>originalRotations[i].copy(joint.quaternion));
        corrected=true;
        const {x,z}=root.position,dx=Math.sin(root.rotation.y)*.105,dz=Math.cos(root.rotation.y)*.105;
        root.position.y=(ground(x-dx,z-dz)+2*ground(x,z)+ground(x+dx,z+dz))*.25;
        root.updateMatrixWorld(true);
        fitBoots(t);
        return legs.map(({ankle},i)=>{
          const point=ankle.getWorldPosition(vec());
          return {ankle:point.toArray(),planted:Boolean(anchors[i]),plantId:anchors[i]?.id,
            surface:ground(point.x,point.z),strength:anchors[i]?1:0};
        });
      };
      const move=motion.moveFrames??(motion.end-22);
      const poseAt=t=>{
        const u=Math.min(1,motion.distance(t)/length), p=curve.getPointAt(u), d=curve.getTangentAt(u);
        const yaw=Math.atan2(d.x,d.z);
        root.position.set(p.x,routeSurface?ground(p.x,p.z):center.y+LEVEL_ONE_DECK,p.z);
        root.rotation.y=yaw;
        actor.sample(motion.parts(t,0));
        root.updateMatrixWorld(true);
        return yaw;
      };
      poseAt(move);
      const flat=legs.map(({ankle,toe})=>({
        roll:root.getWorldQuaternion(quat()).invert().multiply(ankle.getWorldQuaternion(quat())),
        toe:toe.quaternion.clone(),
      }));
      const anchor=(index,t)=>{
        const yaw=poseAt(t), point=legs[index].ankle.getWorldPosition(vec());
        point.y=soleGround(point.x,point.z,yaw)+soleHeight;
        return {point,yaw,roll:quat().setFromAxisAngle(up,yaw).multiply(flat[index].roll)};
      };
      const paths=legs.map((_,index)=>{
        const contacts=[];
        let open;
        for(let t=0;t<=move;t+=.25){
          const poses=motion.parts(t,0);
          const sample=motion.contactClips?poses.filter(p=>p.key in motion.contactClips).sort((a,b)=>b.w-a.w)[0]:poses.find(part=>part.key==='walk');
          const planted=sample?.w>=.45&&(motion.contactClips?.[sample.key]??walk).contact[Math.floor(sample.f)]?.[index];
          if(planted&&open===undefined)open=t;
          if(!planted&&open!==undefined){
            if(t-open>=4)contacts.push({start:open,end:t});
            open=undefined;
          }
        }
        const final=anchor(index,move);
        const first=contacts[0];
        const start={start:0,end:index===0?(first?.end??24):11,...anchor(index,0)};
        const fixed=contacts.filter(contact=>contact.start>start.end).map(contact=>({
          ...contact,...anchor(index,contact.start+.30),
        }));
        const last=fixed.at(-1);
        if(last&&move-last.start<(motion.contactClips?8:25))Object.assign(last,final,{end:motion.end});
        else fixed.push({start:move-7,end:motion.end,...final});
        return [start,...fixed];
      });
      root.position.copy(savedPosition);root.rotation.y=savedHeading;
      return t=>{
        joints.forEach((joint,i)=>originalRotations[i].copy(joint.quaternion));
        corrected=true;
        const toeOff=(step,amount)=>{
          const dx=Math.sin(step.yaw),dz=Math.cos(step.yaw);
          const pivot=new T.Vector3(dx*.108,-soleHeight,dz*.108);
          const roll=quat().setFromAxisAngle(new T.Vector3(dz,0,-dx),amount*.77);
          return {...step,point:step.point.clone().add(pivot).sub(pivot.applyQuaternion(roll)),
            roll:roll.multiply(step.roll),planted:true};
        };
        const targets=paths.map(path=>{
          const next=path.findIndex(step=>step.start>t);
          if(next<1)return {...path.at(-1),planted:true};
          const a=path[next-1],b=path[next];
          if(t<=a.end)return toeOff(a,smooth(t,a.end-4.9,a.end));
          const liftOff=toeOff(a,1);
          const u=T.MathUtils.clamp((t-a.end)/(b.start-a.end),0,1);
          const blend=smooth(u,0,1), yaw=T.MathUtils.lerp(a.yaw,b.yaw,blend);
          const point=liftOff.point.clone().lerp(b.point,blend);
          point.y+=Math.sin(Math.PI*u)**1.35*(.065+.39*Math.abs(b.point.y-a.point.y));
          const recovery=smooth(u,0,.37);
          point.y=Math.max(point.y,soleGround(point.x,point.z,yaw)+soleHeight);
          return {point,roll:liftOff.roll.slerp(b.roll,recovery),planted:false};
        });
        const rise=.053*smooth(t,36,51)+.066*smooth(t,52,68)+.058*smooth(t,71,85)+.009*smooth(t,86,101);
        if(routeSurface){
          const {x,z}=root.position,dx=Math.sin(root.rotation.y)*.105,dz=Math.cos(root.rotation.y)*.105;
          root.position.y=(ground(x-dx,z-dz)+2*ground(x,z)+ground(x+dx,z+dz))*.25;
        }else root.position.y=center.y+LEVEL_ONE_DECK+rise;
        root.updateMatrixWorld(true);
        // Keep the loaded ankle reachable without stretching either leg.
        let strength=smooth(t,12,25)*(1-smooth(t,move-3,move+8));
        if(motion.contactClips){
          // Retain the recorded aerial phase and ankle roll in the jog.
          // The stair solver carries full weight on ascent and descent.
          const run=motion.parts(t,0).find(p=>p.key==='run');
          const flight=run?run.w:0;
          strength*=1-flight*.88;
        }
        let pelvis=root.position.y;
        for(const [i,leg] of legs.entries()){
          const h=leg.hip.getWorldPosition(vec()), target=targets[i].point;
          const distance=Math.hypot(target.x-h.x,target.z-h.z);
          const maxHeight=target.y+Math.sqrt(Math.max(0,.305**2-distance**2));
          pelvis=Math.min(pelvis,root.position.y+maxHeight-h.y);
        }
        root.position.y=T.MathUtils.lerp(root.position.y,Math.max(root.position.y-.046,pelvis),strength);
        root.updateMatrixWorld(true);
        for(const [i,leg] of legs.entries()){
          const goal=targets[i];
          solve(leg,goal.point,goal.roll,flat[i].toe,strength);
        }
        fitBoots(t);
        return targets.map(({point,planted},i)=>{
          const ankle=legs[i].ankle.getWorldPosition(vec());
          return {ankle:ankle.toArray(),target:point.toArray(),planted:shoe?Boolean(anchors[i]):planted,plantId:anchors[i]?.id,
            surface:ground(ankle.x,ankle.z),strength};
        });
      };
    },
    elevation(x,z){
      const radius=Math.hypot(x-center.x,z-center.z);
      return radius<3.64?ground(x,z):null;
    },
    top:center.y+LEVEL_ONE_ENAMEL,
  };
}
