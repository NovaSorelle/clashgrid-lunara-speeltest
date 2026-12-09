import * as T from 'three';

const fps = 30;
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const quat = () => new T.Quaternion();
const rad = T.MathUtils.degToRad;
const pulse = (t,a,b,c,d) => T.MathUtils.smootherstep(t,a,b)*(1-T.MathUtils.smootherstep(t,c,d));

// Evaluate existing motion in isolation. Bake only the three revised actions,
// using the model's rest axes and the source clip's matching cloth channels.
export function demoClips(g, records, stableLegs=false) {
  const sources = Object.fromEntries(g.animations.map(a=>[a.name,a]));
  const rest = new Map(), bones={}, targets = new Map();
  g.scene.updateMatrixWorld(true);
  g.scene.traverse(n=>{
    targets.set(n.name,n);
    if(n.isBone)bones[n.name]=n;
    if(n.isBone || n.morphTargetInfluences)rest.set(n,{
      p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone(),
      weights:n.morphTargetInfluences?.slice(), world:n.getWorldQuaternion(quat())
    });
  });
  const restore=()=>{
    for(const [n,r] of rest){n.position.copy(r.p);n.quaternion.copy(r.q);n.scale.copy(r.s);
      if(r.weights)n.morphTargetInfluences.splice(0,r.weights.length,...r.weights);}
    g.scene.updateMatrixWorld(true);
  };
  const tracks=Object.fromEntries(['idle','happy','win','sad'].map(id=>[id,sources[id].tracks.map(track=>{
    const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(track.name);
    const node=targets.get(nodeName);
    if(!node)throw Error('Ontbrekend animatiedoel '+nodeName);
    return {node,prop:propertyName,track,curve:track.createInterpolant()};
  })]));
  function sample(id,f,w=1,mask=()=>true){
    for(const {node,prop,curve} of tracks[id]){
      if(!mask(node))continue;
      const val=curve.evaluate(f/fps);
      if(prop==='morphTargetInfluences'){
        for(let i=0;i<val.length;i++)node[prop][i]=T.MathUtils.lerp(node[prop][i],val[i],w);
      }else if(w===1)node[prop].fromArray(val);
      else if(prop==='quaternion')node.quaternion.slerp(quat().fromArray(val),w);
      else node[prop].lerp(V().fromArray(val),w);
    }
  }
  function turn(name,x=0,y=0,z=0){
    const n=bones[name],basis=rest.get(n.parent)?.world || quat(),q=quat().setFromEuler(new T.Euler(rad(x),rad(y),rad(z),'YXZ'));
    n.quaternion.premultiply(basis.clone().invert().multiply(q).multiply(basis));
  }
  function orient(n,from,to){
    const p=n.parent.getWorldQuaternion(quat()),d=quat().setFromUnitVectors(from.normalize(),to.normalize());
    n.quaternion.premultiply(p.clone().invert().multiply(d).multiply(p));n.updateWorldMatrix(true,true);
  }
  function plant(){
    g.scene.updateMatrixWorld(true);
    return ['Left','Right'].map(side=>{const foot=bones[side+'Foot'];return {side,goal:foot.getWorldPosition(V()),roll:foot.getWorldQuaternion(quat())};});
  }
  function legs(anchors){
    g.scene.updateMatrixWorld(true);
    for(const {side,goal,roll,forward} of anchors){
      const hip=bones[side+'UpLeg'],knee=bones[side+'Leg'],foot=bones[side+'Foot'];
      const a=hip.getWorldPosition(V()),b=knee.getWorldPosition(V()),c=foot.getWorldPosition(V());
      const axis=goal.clone().sub(a).normalize(),u=a.distanceTo(b),v=b.distanceTo(c);
      const d=T.MathUtils.clamp(goal.distanceTo(a),Math.abs(u-v)+.00003,u+v-.00003);
      const along=(u*u+d*d-v*v)/(2*d),pole=forward?.clone()??b.clone().sub(a);pole.addScaledVector(axis,-pole.dot(axis));
      if(pole.lengthSq()<1e-8)pole.set(0,0,1).addScaledVector(axis,-axis.z);
      const bend=a.clone().addScaledVector(axis,along).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,u*u-along*along)));
      orient(hip,b.clone().sub(a),bend.sub(a));const mid=knee.getWorldPosition(V());
      orient(knee,foot.getWorldPosition(V()).sub(mid),goal.clone().sub(mid));
      foot.quaternion.copy(foot.parent.getWorldQuaternion(quat()).invert().multiply(roll));foot.updateWorldMatrix(true,true);
    }
  }
  sample('idle',0);const restingFeet=plant();
  const toes=['LeftToeBase','RightToeBase'].map(name=>[bones[name],bones[name].quaternion.clone()]);restore();
  function plantedStance(id){
    sample(id,0);
    const pins=plant(), rotations=[];
    for(const pin of pins){
      const hip=bones[pin.side+'UpLeg'],knee=bones[pin.side+'Leg'];
      const a=hip.getWorldPosition(V()),axis=pin.goal.clone().sub(a).normalize();
      pin.forward=knee.getWorldPosition(V()).sub(a);
      pin.forward.addScaledVector(axis,-pin.forward.dot(axis)).normalize();
      for(const name of ['UpLeg','Leg','Foot','ToeBase']){
        const bone=bones[pin.side+name];rotations.push([bone,bone.quaternion.clone()]);
      }
    }
    restore();
    return {pins,rotations};
  }
  const idleStance=stableLegs?plantedStance('idle'):null;
  const sadStance=stableLegs?plantedStance('sad'):null;
  function stabilize(stance){
    for(const [bone,rotation] of stance.rotations)bone.quaternion.copy(rotation);
    legs(stance.pins);
  }
  function idle(f,stance=idleStance){
    sample('idle',f);
    const pins=restingFeet,t=2*Math.PI*f/(records.find(r=>r.id==='idle').frames-1);
    const breath=Math.sin(3*t-.25),sway=Math.sin(t+.26),look=Math.sin(2*t-.65);
    const chest=bones.Spine1,belly=bones.Spine;
    // Soft expansion around the torso, with scale compensation up the neck.
    belly.scale.multiply(V(1+.012*breath,1,1+.023*breath));
    chest.scale.multiply(V(1+.012*breath,1+.009*breath,1+.020*breath));
    bones.Neck.scale.multiply(V(1/(1+.024*breath),1/(1+.009*breath),1/(1+.043*breath)));
    bones.Hips.position.x+=.025*sway;bones.Hips.position.y+=-.008+.007*breath;
    chest.position.y+=.008*breath;
    turn('Spine',-1.6*breath,0,-1.9*sway);turn('Spine2',-1.1*breath,1.8*look,2.1*sway);
    turn('Neck',1.8*breath,2.3*look,-1.35*sway);turn('Head',1.35*Math.sin(3*t-.75),3.7*look,2.2*Math.sin(t-.36));
    for(const [side,s] of [['Left',1],['Right',-1]]){
      const lag=s===1?.36:.75,ear=Math.sin(3*t-lag);
      turn(side+'Shoulder',0,0,s*1.35*breath);turn(side+'Arm',2.4*Math.sin(3*t-lag),0,s*(2.5+2.6*breath));
      turn(side+'ForeArm',-2.4*breath,1.2*look,0);
      turn(side+'Ear',2.9*ear,s*2.7*Math.sin(2*t-lag),s*(3.3*ear+1.6*look));
      turn(side+'EarTip',2.6*Math.sin(3*t-lag-.35),0,s*2.4*Math.sin(2*t-lag-.25));
      turn(side+'CapeHem',1.4*ear,0,s*1.4*Math.sin(3*t-lag-.4));
    }
    turn('Tail',4*Math.sin(3*t-.6),5*Math.sin(2*t-.47),3*sway);
    if(stance)stabilize(stance);
    else {for(const [bone,q] of toes)bone.quaternion.copy(q);legs(pins);}
  }
  function happy(f){
    // A weight dip precedes the chest lift. Both paws rise from the existing
    // cheer performance; the small hand gesture supplies its asymmetric accent.
    const t=f/32,prep=pulse(t,0,.13,.14,.34),lift=pulse(t,.11,.41,.49,.93);
    idle(0,null);const pins=plant(),upper=n=>!n.isBone||/Shoulder|Arm|Hand|Cape|Coat/.test(n.name);
    sample('happy',8+29*t,.34*lift,upper);sample('win',18+16*t,.64*lift,upper);
    bones.Hips.position.y+=-.057*prep+.018*lift-.014*pulse(t,.55,.68,.70,.90);
    turn('Spine2',5*prep-5*lift,0,-3.3*lift);
    turn('Neck',4*prep-3*lift,4*lift,0);turn('Head',4*prep-5.8*lift,2*lift,6*lift);
    for(const [side,s] of [['Left',1],['Right',-1]]){
      const ear=pulse(t,.18,.48,.54,.91),tip=pulse(t,.23,.54,.6,.98);
      turn(side+'Ear',-6*ear+2*prep,0,s*(13*ear-4*prep));
      turn(side+'EarTip',-4*tip,0,s*(6.5*tip-4*pulse(t,.66,.79,.80,.99)));
    }
    turn('Tail',8*pulse(t,.16,.44,.49,.85),7*lift,0);legs(pins);
  }
  function sad(f){
    sample('sad',f);const t=f/90;
    // One quiet glance to each side, then return to the captured sigh.
    const shake=11*pulse(t,.14,.36,.37,.57)-10*pulse(t,.41,.65,.66,.91);
    turn('Neck',0,.32*shake,0);turn('Head',0,.68*shake,0);
    if(sadStance)stabilize(sadStance);
  }
  function bake(key,count,pose){
    const template=tracks[key],times=Float32Array.from({length:count},(_,i)=>i/fps);
    const buffers=template.map(({track})=>new Float32Array(count*track.getValueSize()));
    for(let i=0;i<count;i++){
      pose(i);
      template.forEach(({node,prop,track},j)=>{
        const offset=i*track.getValueSize(),buf=buffers[j];
        if(prop==='morphTargetInfluences')buf.set(node[prop],offset);
        else {node[prop].toArray(buf,offset);if(prop==='quaternion' && i){
          let dot=0;for(let k=0;k<4;k++)dot+=buf[offset+k]*buf[offset-4+k];
          if(dot<0)for(let k=0;k<4;k++)buf[offset+k]*=-1;
        }}
      });
    }
    return new T.AnimationClip(key,(count-1)/fps,template.map(({track},i)=>new track.constructor(track.name,times,buffers[i])).map(tr=>tr.optimize()));
  }
  const clips=new Map();
  try{for(const [id,count,pose] of [['idle',284,idle],['happy',33,happy],['sad',91,sad]]){clips.set(id,bake(id,count,pose));restore();}}
  finally{restore();}
  return g.animations.map(c=>clips.get(c.name)??c);
}
