import * as T from 'three';

// Pack only instances with a possible screen contribution. Leave shadow casters,
// transparent layers, hit testing and continuously moving batches to their owners.
export function instanceVisibility(scene){
  const entries=[],cameraMatrix=new T.Matrix4(),last=new T.Matrix4(),frustum=new T.Frustum();
  const matrix=new T.Matrix4(),point=new T.Vector3(),sphere=new T.Sphere();
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh||mesh.castShadow||mesh.count<4||mesh.userData.dynamicInstances||mesh.userData.tieredMobileLod||/lotus|lily|neerdwarrel|schuim|rimpeling/i.test(mesh.name))return;
    const materials=[mesh.material].flat();
    if(materials.some(material=>material.transparent))return;
    const geo=mesh.geometry,triangles=(geo.index?.count??geo.attributes.position.count)/3;
    if(triangles*mesh.count<12000)return;
    geo.computeBoundingSphere();
    const bounds=new Float32Array(mesh.count*4);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
      point.copy(geo.boundingSphere.center).applyMatrix4(matrix);
      bounds.set([point.x,point.y,point.z,geo.boundingSphere.radius*matrix.getMaxScaleOnAxis()+.45],i*4);
    }
    entries.push({mesh,bounds,triangles,count:mesh.count,source:mesh.instanceMatrix.array.slice(),colors:mesh.instanceColor?.array.slice()});
  });
  let active=false,checkedAt=-Infinity,removed=0;
  return {
    update(camera,enabled,now){
      if(!enabled){
        if(active)for(const {mesh,count,source,colors} of entries){
          mesh.instanceMatrix.array.set(source);mesh.instanceMatrix.needsUpdate=true;mesh.count=count;
          if(colors){mesh.instanceColor.array.set(colors);mesh.instanceColor.needsUpdate=true;}
        }
        active=false;removed=0;return;
      }
      if(active&&now-checkedAt<35)return;
      camera.updateMatrixWorld();
      cameraMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if(active&&last.equals(cameraMatrix))return;
      last.copy(cameraMatrix);checkedAt=now;active=true;removed=0;frustum.setFromProjectionMatrix(cameraMatrix);
      for(const {mesh,count,bounds,source,colors,triangles} of entries){
        let visible=0;
        for(let i=0;i<count;i++){
          sphere.center.fromArray(bounds,i*4);sphere.radius=bounds[i*4+3];
          if(!frustum.intersectsSphere(sphere))continue;
          mesh.instanceMatrix.array.set(source.subarray(i*16,i*16+16),visible*16);
          if(colors)mesh.instanceColor.array.set(colors.subarray(i*3,i*3+3),visible*3);
          visible++;
        }
        removed+=(count-visible)*triangles;mesh.count=visible;mesh.instanceMatrix.needsUpdate=true;
        if(colors)mesh.instanceColor.needsUpdate=true;
      }
    },
    evidence(){return {batches:entries.length,trianglesOutsideView:removed};},
  };
}
