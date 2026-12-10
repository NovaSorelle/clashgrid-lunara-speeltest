import * as T from 'three';

// Static furniture and repeated blossom sprays share GPU buffers within one
// terrace. Keep bounds local for frustum culling when the camera turns.
export function batchCourt(group){
  group.updateMatrixWorld(true);
  const inverse=group.matrixWorld.clone().invert(),buckets=new Map();
  group.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.material.transparent||Array.isArray(mesh.material)||mesh.name==='Hemelring')return;
    const key=[mesh.geometry.uuid,mesh.material.uuid,mesh.castShadow,mesh.receiveShadow,Boolean(mesh.instanceColor)].join('/');
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(mesh);
  });
  const matrix=new T.Matrix4(),local=new T.Matrix4(),base=new T.Matrix4(),color=new T.Color();
  for(const meshes of buckets.values()){
    if(meshes.length<2)continue;
    const first=meshes[0];
    const count=meshes.reduce((n,m)=>n+(m.isInstancedMesh?m.count:1),0);
    const copy=new T.InstancedMesh(first.geometry,first.material,count);
    let at=0;
    for(const mesh of meshes){
      base.multiplyMatrices(inverse,mesh.matrixWorld);
      for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
        if(mesh.isInstancedMesh){mesh.getMatrixAt(j,local);matrix.multiplyMatrices(base,local);}
        else matrix.copy(base);
        copy.setMatrixAt(at,matrix);
        if(mesh.instanceColor){mesh.getColorAt(j,color);copy.setColorAt(at,color);}
        at++;
      }
      mesh.removeFromParent();
      if(mesh.isInstancedMesh)mesh.dispose();
    }
    copy.name=first.name||first.material.name;
    copy.castShadow=first.castShadow;copy.receiveShadow=first.receiveShadow;
    copy.computeBoundingBox();copy.computeBoundingSphere();group.add(copy);
  }
}
