// Analytic joint rotations from the released Lunara stair-walk.js. No rig edits.
import * as T from 'three';
const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion();
function aim(bone,from,to) {
  const parent=bone.parent.getWorldQuaternion(quat());
  const rotation=quat().setFromUnitVectors(from.normalize(),to.normalize());
  bone.quaternion.premultiply(parent.clone().invert().multiply(rotation).multiply(parent));
  bone.updateWorldMatrix(true,false);
}

export function solve(leg,goal,roll,toeRoll,strength) {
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

