import * as T from 'three';

// Keep a single draw per batch. Only copy instances in cells accepted by the
// view or by a fixed shadow camera. The original instances remain recoverable.
export function spatialInstances(scene,cellSize=6,reuseSelections=false){
  const rows=[],matrix=new T.Matrix4(),point=new T.Vector3(),extent=new T.Vector3();
  const pv=new T.Matrix4(),last=new T.Matrix4(),frustum=new T.Frustum(),lightSpace=new T.Frustum();
  const padded=new T.Sphere(),shadowViews=[];
  scene.updateMatrixWorld(true);
  scene.traverse(light=>{
    if(light.isDirectionalLight&&light.castShadow&&!light.shadow.autoUpdate)shadowViews.push(light);
  });
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh||mesh.count<3||mesh.userData.dynamicInstances||mesh.userData.tieredMobileLod||
      mesh.geometry.userData.mobileLod||mesh.castShadow&&!shadowViews.length||
      [mesh.material].flat().some(m=>m.transparent))return;
    if(/lotus|lily|rimpeling|bloesemtwijgen/i.test(mesh.name))return;
    const g=mesh.geometry,triangles=(g.index?.count??g.attributes.position.count)/3;
    if(triangles*mesh.count<650)return;
    if(!g.boundingSphere)g.computeBoundingSphere();
    const cells=new Map(),balls=[];
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
      point.copy(g.boundingSphere.center).applyMatrix4(matrix);
      const sphere=new T.Sphere(point.clone(),g.boundingSphere.radius*matrix.getMaxScaleOnAxis()+.30);
      const key=Math.floor(point.x/cellSize)+':'+Math.floor(point.z/cellSize);
      const cell=cells.get(key)??{indices:[],bounds:new T.Box3()};
      const e=extent.setScalar(sphere.radius);
      cell.bounds.expandByPoint(point.clone().sub(e));cell.bounds.expandByPoint(point.clone().add(e));
      cell.indices.push(i);cells.set(key,cell);balls.push(sphere);
    }
    const bounds=new T.Box3();
    for(const cell of cells.values())bounds.union(cell.bounds);
    rows.push({mesh,cells:[...cells.values()],bounds,balls,triangles,count:mesh.count,selected:[],
      source:mesh.instanceMatrix.array.slice(), colors:mesh.instanceColor?.array.slice(),indices:null});
  });
  let timestamp=-Infinity,active=false,removed=0;
  return {
    update(camera,enabled,now){
      if(!enabled){
        if(active)for(const {mesh,count,source,colors} of rows){
          mesh.count=count;mesh.instanceMatrix.array.set(source);mesh.instanceMatrix.needsUpdate=true;
          if(colors){mesh.instanceColor.array.set(colors);mesh.instanceColor.needsUpdate=true;}
        }
        active=false;removed=0;rows.forEach(row=>{row.indices=null;});return;
      }
      if(active&&now-timestamp<40)return;
      camera.updateMatrixWorld();
      pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if(active&&last.equals(pv))return;
      active=true;timestamp=now;last.copy(pv);frustum.setFromProjectionMatrix(pv);
      if(shadowViews.length===1){
        const [light]=shadowViews;
        light.shadow.updateMatrices(light);
        const eye=light.shadow.camera;
        lightSpace.setFromProjectionMatrix(pv.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
      }
      removed=0;
      for(const row of rows){
        const {mesh,cells,bounds,balls,triangles,count,source,colors}=row;
        const selected=reuseSelections?row.selected:[];
        selected.length=0;
        const shadow=mesh.castShadow&&shadowViews.length===1;
        if(mesh.castShadow&&!shadow)continue;
        if(!reuseSelections||frustum.intersectsBox(bounds)||(shadow&&lightSpace.intersectsBox(bounds)))for(const cell of cells){
          if(!frustum.intersectsBox(cell.bounds)&&!(shadow&&lightSpace.intersectsBox(cell.bounds)))continue;
          for(const index of cell.indices){
            padded.copy(balls[index]);
            if(frustum.intersectsSphere(padded)||(shadow&&lightSpace.intersectsSphere(padded)))selected.push(index);
          }
        }
        selected.sort((a,b)=>a-b);
        removed+=(count-selected.length)*triangles;
        if(row.indices?.length===selected.length&&selected.every((index,i)=>index===row.indices[i]))continue;
        const firstChanged=reuseSelections?selected.findIndex((value,i)=>value!==row.indices?.[i]):0;
        if(reuseSelections)row.selected=row.indices??[];
        row.indices=selected;mesh.count=selected.length;
        if(firstChanged===-1)continue; // Dropping a suffix doesn't change the GPU data in the drawn prefix.
        for(let i=firstChanged;i<selected.length;i++){
          const index=selected[i];
          mesh.instanceMatrix.array.set(source.subarray(index*16,index*16+16),i*16);
          if(colors)mesh.instanceColor.array.set(colors.subarray(index*3,index*3+3),i*3);
        }
        mesh.instanceMatrix.needsUpdate=true;
        if(colors)mesh.instanceColor.needsUpdate=true;
      }
    },
    evidence:()=>({batches:rows.length,cells:rows.reduce((sum,row)=>sum+row.cells.length,0),trianglesOutsideView:removed,
      sourceBytes:rows.reduce((sum,row)=>sum+row.source.byteLength+(row.colors?.byteLength??0),0)}),
  };
}
