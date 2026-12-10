import * as T from 'three';

// Static furniture only. Transparent, animated and per-object state retain their original ordering.
export function poolGardenFurniture(parents,world,width=18,cardWidth=width){
  world.updateMatrixWorld(true);
  const inverse=world.matrixWorld.clone().invert(),cells=new Map();
  const local=new T.Matrix4(),basis=new T.Matrix4(),placed=new T.Matrix4(),center=new T.Vector3(),color=new T.Color();
  for(const yard of parents){
    for(const mesh of yard.children.slice()){
      if(!mesh.isInstancedMesh||mesh.children.length||mesh.material.transparent||mesh.material.isShaderMaterial||
        mesh.userData.dynamicInstances||mesh.geometry.userData.mobileLod||mesh.geometry.morphAttributes.position)continue;
      basis.multiplyMatrices(inverse,mesh.matrixWorld);
      if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,local);placed.multiplyMatrices(basis,local);
        center.copy(mesh.geometry.boundingSphere.center).applyMatrix4(placed);
        const cell=mesh.geometry.userData.blossomCard?cardWidth:width;
        const key=[Math.floor(center.x/cell),Math.floor(center.z/cell),mesh.geometry.uuid,mesh.material.uuid,
          mesh.castShadow,mesh.receiveShadow,mesh.renderOrder,mesh.layers.mask,Boolean(mesh.instanceColor)].join('/');
        const row=cells.get(key)??{mesh,instances:[]};cells.set(key,row);
        if(mesh.instanceColor)mesh.getColorAt(i,color);
        row.instances.push([placed.clone(),mesh.instanceColor?color.clone():null]);
      }
      mesh.removeFromParent();mesh.dispose();
    }
  }
  const district=new T.Group();district.name='De Tuinpoort · ruimtelijke tuinmeubels';world.add(district);
  for(const {mesh,instances} of cells.values()){
    const out=new T.InstancedMesh(mesh.geometry,mesh.material,instances.length);
    out.name=mesh.name;out.castShadow=mesh.castShadow;out.receiveShadow=mesh.receiveShadow;
    out.layers.mask=mesh.layers.mask;out.renderOrder=mesh.renderOrder;
    instances.forEach(([mx,col],i)=>{out.setMatrixAt(i,mx);if(col)out.setColorAt(i,col);});
    out.computeBoundingBox();out.computeBoundingSphere();district.add(out);
  }
  return district;
}
