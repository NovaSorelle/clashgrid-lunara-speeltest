import * as T from 'three';

export function sceneLod(scene,{tiered=false}={}) {
  const records=[],center=new T.Vector3(),matrix=new T.Matrix4(),pv=new T.Matrix4(),view=new T.Frustum();
  const sample=new T.Sphere();
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    const levels=mesh.geometry?.userData.mobileLod;
    if(!levels?.[1]||!levels?.[2])return;
    const sphere=levels[0].boundingSphere;
    const bounds=[];
    if(mesh.isInstancedMesh){
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
        bounds.push(sphere.clone().applyMatrix4(matrix));
      }
    }else bounds.push(sphere.clone().applyMatrix4(mesh.matrixWorld));
    const eligible=tiered&&mesh.isInstancedMesh&&mesh.count>=3&&!mesh.castShadow&&!mesh.userData.dynamicInstances&&
      [mesh.material].flat().every(material=>!material.transparent);
    records.push({mesh,levels,bounds,level:0,distance:null,eligible});
  });
  for(const row of records.filter(row=>row.eligible)){
    const {mesh,levels}=row;
    const count=mesh.count;
    const copies=levels.slice(1).map(geometry=>{
      const made=new T.InstancedMesh(geometry,mesh.material,count);
      made.count=0;made.copy(mesh,false);made.geometry=geometry;made.count=0;
      made.instanceMatrix.setUsage(T.DynamicDrawUsage);
      made.frustumCulled=false;made.userData.tieredMobileLod=true;
      mesh.parent.add(made);
      return made;
    });
    mesh.userData.tieredMobileLod=true;
    row.split={copies,matrices:mesh.instanceMatrix.array.slice(),colors:mesh.instanceColor?.array.slice(),
      count,assigned:new Int8Array(count).fill(-2)};
  }
  function choose(distance,profile,level,changed){
    const [near,far]=profile.lod,band=changed?0:.14;
    return distance<near*(level===0?1+band:1-band)?0:distance<far*(level<=1?1+band:1-band)?1:2;
  }
  function pack(row,profile,changed){
    const {mesh,bounds,split}=row;
    const next=bounds.map((bound,i)=>{
      sample.copy(bound);sample.radius+=.55;
      if(!view.intersectsSphere(sample))return -1;
      const distance=Math.max(0,center.distanceTo(bound.center)-bound.radius*.25);
      return choose(distance,profile,split.assigned[i],changed||split.assigned[i]<0);
    });
    if(next.every((tier,i)=>tier===split.assigned[i]))return;
    split.assigned.set(next);
    const buckets=[mesh,...split.copies], counts=[0,0,0];
    for(let i=0;i<next.length;i++){
      const tier=next[i];
      if(tier<0)continue;
      const dst=buckets[tier],index=counts[tier]++;
      dst.instanceMatrix.array.set(split.matrices.subarray(i*16,i*16+16),index*16);
      if(split.colors)dst.instanceColor.array.set(split.colors.subarray(i*3,i*3+3),index*3);
    }
    buckets.forEach((batch,tier)=>{
      batch.count=counts[tier];batch.instanceMatrix.needsUpdate=true;
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    });
  }
  function restore(row){
    const {mesh,split}=row;
    row.level=0;mesh.geometry=row.levels[0];
    if(!split)return;
    mesh.count=split.count;mesh.instanceMatrix.array.set(split.matrices);mesh.instanceMatrix.needsUpdate=true;
    if(split.colors){mesh.instanceColor.array.set(split.colors);mesh.instanceColor.needsUpdate=true;}
    split.assigned.fill(-2);
    for(const copy of split.copies)copy.count=0;
  }
  let time=-Infinity,lastProfile;
  return {
    update(camera,profile,now){
      if(profile===lastProfile&&now-time<105)return;
      const changed=profile!==lastProfile;lastProfile=profile;time=now;
      view.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      camera.getWorldPosition(center);
      for(const row of records){
        if(row.split){pack(row,profile,changed);continue;}
        let best=Infinity;
        for(const bound of row.bounds){
          sample.copy(bound);sample.radius+=.35;
          if(view.intersectsSphere(sample))best=Math.min(best,Math.max(0,center.distanceTo(bound.center)-bound.radius*.25));
        }
        // A 14% band keeps LOD stable around thresholds during camera and character motion.
        const chosen=choose(best,profile,row.level,changed);
        row.distance=Number.isFinite(best)?best:null;
        if(chosen!==row.level){row.level=chosen;row.mesh.geometry=row.levels[chosen];}
      }
    },
    reset(){for(const row of records)restore(row);lastProfile=null;},
    detach(){
      for(const row of records){
        restore(row);
        if(!row.split)continue;
        delete row.mesh.userData.tieredMobileLod;
        for(const copy of row.split.copies){copy.removeFromParent();copy.dispose();}
      }
    },
    dispose(){this.detach();for(const geometry of new Set(records.flatMap(row=>row.levels.slice(1))))geometry.dispose();},
    evidence(){return records.flatMap(({mesh,level,distance,levels,split})=>
      (split?[mesh,...split.copies].map((batch,i)=>[batch,i]):[[mesh,level]]).map(([batch,i])=>({
        asset:mesh.userData.geometryAsset,file:mesh.userData.geometrySource,level:i,distance,
        instances:batch.isInstancedMesh?batch.count:1,drawable:(split?batch.count>0:distance!==null)&&mesh.visible,
        shadow:batch.castShadow,materials:Array.isArray(batch.material)?batch.material.length:1,
        triangles:levels[i].index?.count/3})));},
  };
}
