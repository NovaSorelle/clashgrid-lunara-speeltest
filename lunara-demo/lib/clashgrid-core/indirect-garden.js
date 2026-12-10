import * as T from 'three';

// WEBGL_multi_draw performs separate, individually culled indexed draws in one submission.
// Eligibility is restricted to fixed opaque furniture. Skins, wind, light animation and
// user-controlled visibility keep their existing rendering paths.
export function indirectGarden(world,detail,cellSize=0){
  const families=new Map(),tmp=new T.Matrix4(),local=new T.Matrix4(),pos=new T.Vector3(),col=new T.Color();
  world.updateMatrixWorld(true);
  world.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isBatchedMesh||mesh.isSkinnedMesh||mesh.children.length||mesh.geometry.attributes.position.count>30000||
      mesh.geometry.groups.length||!mesh.geometry.index||mesh.userData.geometryAsset||mesh.morphTargetInfluences||
      mesh.geometry.userData.blossomCard||mesh.geometry.userData.mobileLod||mesh.userData.dynamicInstances)return;
    const m=mesh.material;
    if(!m?.isMeshStandardMaterial||m.transparent||m.alphaTest||!m.depthWrite||m.polygonOffset||/instanceMatrix|instanceColor/.test(m.onBeforeCompile.toString()))return;
    if(!m.userData.coreOpaqueFurniture&&!/Maantuinen · (gold|lightGold|marble|blush|enamel|hedge|rock|crownGold|amethyst|crystalFacet|lilac|paving|recess)$/.test(m.name))return;
    let eligible=false;
    for(let n=mesh;n;n=n.parent){
      if(!n.visible||n.name==='Hemelring'||n.userData.coreAnimated)return;
      if(n.userData.coreStaticDistrict||/^Halte \d+ ·|^De Tuinpoort · ruimtelijke tuinmeubels$/.test(n.name))eligible=true;
    }
    if(!eligible)return;
    const attrs=Object.entries(mesh.geometry.attributes).sort().map(([k,a])=>[k,a.itemSize,a.normalized,a.array.constructor.name].join(':')).join(',');
    let cell='';
    if(cellSize){
      if(mesh.isInstancedMesh&&!mesh.boundingSphere)mesh.computeBoundingSphere();
      if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
      pos.copy((mesh.isInstancedMesh?mesh.boundingSphere:mesh.geometry.boundingSphere).center).applyMatrix4(mesh.matrixWorld);
      cell=Math.floor(pos.x/cellSize)+','+Math.floor(pos.z/cellSize);
    }
    const key=[cell,m.uuid,attrs,mesh.castShadow,mesh.receiveShadow,mesh.layers.mask,mesh.renderOrder].join('/');
    const list=families.get(key)??[];list.push(mesh);families.set(key,list);
  });
  const result={groups:0,meshes:0,instances:0,lookupTextureBytes:0},inverse=world.matrixWorld.clone().invert();
  for(const meshes of families.values()){
    if(meshes.length<6)continue;
    const geometries=new Set(),first=meshes[0];
    let capacity=0,vertices=0,indices=0;
    for(const mesh of meshes){
      geometries.add(mesh.geometry);const low=detail?.variant(mesh);if(low)geometries.add(low);
      capacity+=mesh.isInstancedMesh?mesh.count:1;
    }
    for(const g of geometries){vertices+=g.attributes.position.count;indices+=g.index.count;}
    const batch=new T.BatchedMesh(capacity,vertices,indices,first.material);
    batch.name='Indirect · '+first.material.name;
    batch.userData.worldArea=first.userData.worldArea;
    if(!batch.userData.worldArea&&first.material.name.startsWith('Maantuinen · '))batch.userData.worldArea='De Tuinpoort';
    batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;batch.renderOrder=first.renderOrder;batch.layers.mask=first.layers.mask;batch.sortObjects=false;
    const ids=new Map();
    for(const g of geometries)ids.set(g,batch.addGeometry(g));
    for(const mesh of meshes){
      const idsForSource=[],base=new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
      const n=mesh.isInstancedMesh?mesh.count:1;
      for(let i=0;i<n;i++){
        const at=batch.addInstance(ids.get(mesh.geometry));idsForSource.push(at);
        if(mesh.isInstancedMesh){mesh.getMatrixAt(i,local);tmp.multiplyMatrices(base,local);}else tmp.copy(base);
        batch.setMatrixAt(at,tmp);
        if(mesh.instanceColor){mesh.getColorAt(i,col);batch.setColorAt(at,col);}
      }
      detail?.bind(mesh,geometry=>{const id=ids.get(geometry);for(const instance of idsForSource)batch.setGeometryIdAt(instance,id);});
      mesh.removeFromParent();if(mesh.isInstancedMesh)mesh.dispose();
    }
    batch.computeBoundingSphere();batch.computeBoundingBox();world.add(batch);
    for(const texture of [batch._matricesTexture,batch._indirectTexture,batch._colorsTexture])
      result.lookupTextureBytes+=texture?.image.data.byteLength??0;
    result.groups++;result.meshes+=meshes.length;result.instances+=capacity;
  }
  return result;
}
