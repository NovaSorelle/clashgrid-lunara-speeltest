import * as T from 'three';

export function manualCameraClearance(scene,query=(mesh,ray,hits)=>mesh.raycast(ray,hits)){
  let candidates=[];
  const ray=new T.Raycaster(),direction=new T.Vector3(),hit=new T.Vector3(),hits=[];
  const lateral=new T.Vector3(),vertical=new T.Vector3(),end=new T.Vector3(),forward=new T.Vector3();
  const hitsByMesh=[],save=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3();
  let corrected=false,lastRadius=Infinity;
  function refresh(){
    scene.updateMatrixWorld(true);candidates=[];
    scene.traverse(mesh=>{
      if(!mesh.isMesh||mesh.isSkinnedMesh||!mesh.geometry||mesh.material.transparent||Array.isArray(mesh.material))return;
      const label=[mesh.userData.geometryAsset,mesh.name,mesh.material.name].join(' ');
      if(mesh.material.alphaTest||mesh.geometry.userData.blossomCard||mesh.userData.dynamicInstances||
        /bloe[ms]|blad|willow|cherry|leaf|watergordijn|gras|grass|sprite|rozen|perken/i.test(label))return;
      if(!mesh.material.isMeshStandardMaterial&&!/pavilion|facade|palace|bridge|fountain|marble|marmer/i.test(label))return;
      const bounds=new T.Box3().setFromObject(mesh);if(bounds.isEmpty()||bounds.max.y-bounds.min.y<.24)return;
      candidates.push({mesh,bounds});
    });eye.setScalar(Infinity);
  }
  refresh();
  return {hits,refresh,apply(camera,target,dt){
    save.copy(camera.position);corrected=true;
    const distance=direction.subVectors(save,target).length();if(distance<.3)return;
    const moved=!eye.equals(save)||!aim.equals(target);
    if(moved){
      eye.copy(save);aim.copy(target);hits.length=0;lastRadius=distance;
      forward.copy(direction).divideScalar(distance);
      lateral.set(1,0,0).applyQuaternion(camera.quaternion).multiplyScalar(.13);
      vertical.set(0,1,0).applyQuaternion(camera.quaternion).multiplyScalar(.13);
      for(const [x,y] of [[0,0],[-1,-1],[-1,1],[1,-1],[1,1]]){
        end.copy(save).addScaledVector(lateral,x).addScaledVector(vertical,y).sub(target);
        ray.far=end.length()+.18;ray.near=.23;ray.set(target,end.normalize());
        for(const {mesh,bounds} of candidates){
          if(!ray.ray.intersectBox(bounds,hit)&&!bounds.containsPoint(target))continue;
          if(!bounds.containsPoint(target)&&hit.distanceTo(target)>ray.far)continue;
          let active=true;for(let p=mesh;p;p=p.parent)if(!p.visible){active=false;break;}
          if(!active)continue;
          hitsByMesh.length=0;query(mesh,ray,hitsByMesh);
          for(const contact of hitsByMesh){
            const along=contact.distance*end.dot(forward)-.19;
            if(along>=lastRadius)continue;
            lastRadius=Math.max(.23,along);
            hits[0]={object:mesh.name||mesh.material.name,id:mesh.id,instance:contact.instanceId,distance:contact.distance};
          }
        }
      }
    }
    if(lastRadius<distance)camera.position.copy(target).addScaledVector(direction.normalize(),lastRadius);
  },restore(camera){if(corrected){camera.position.copy(save);camera.updateMatrixWorld();corrected=false;}},reset(){eye.setScalar(Infinity);}};
}
