import * as T from 'three';

// Only static garden geometry participates. Water, skinned characters and actor-driven
// effects keep their own update and recovery paths.
export function gardenSources(scene,{eligible=()=>true,interleaved=false}={}){
  const sources=new Map();
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    const g=mesh.geometry,m=mesh.material;
    if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.morphTargetInfluences||mesh.children.length||
      !g.index||g.groups.length||g.userData.mobileLod||mesh.userData.geometryAsset||
      !m||Array.isArray(m)||m.transparent||m.isShaderMaterial||(!interleaved&&g.attributes.position.isInterleavedBufferAttribute)||
      g.index.count<768||g.drawRange.start!==0||g.drawRange.count!==Infinity)return;
    if(!eligible(mesh))return;
    const items=sources.get(g)??[];items.push(mesh);sources.set(g,items);
  });
  return sources;
}
export function geometryKey(g,positionHashes){
  const position=g.attributes.position;
  const key=position.isInterleavedBufferAttribute?position:position.array;
  let h=positionHashes?.get(key);
  if(h===undefined){
    let positions=position.array;
    if(position.isInterleavedBufferAttribute){
      const {array,stride}=position.data;
      positions=new array.constructor(position.count*position.itemSize);
      for(let i=0;i<position.count;i++)for(let j=0;j<position.itemSize;j++){
        positions[i*position.itemSize+j]=array[i*stride+position.offset+j];
      }
    }
    h=fnv(positions,2166136261);
    positionHashes?.set(key,h);
  }
  h=fnv(g.index.array,h);
  return position.count+'-'+g.index.count+'-'+(h>>>0).toString(16);
}
function fnv(array,hash){
  const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
  for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes[i],16777619);
  return hash;
}

export async function gardenLod(scene,url,options){
  const response=await fetch(url);
  if(!response.ok)throw Error('Ontbrekend tuin-LOD-pakket');
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const header=new DataView(bytes).getUint32(0,true);
  const manifest=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,header)));
  const base=(header+7)&~3, rows=[], ball=new T.Sphere(), eye=new T.Vector3(), transform=new T.Matrix4();
  const positionHashes=options?.cachePositionHashes?new WeakMap():undefined;
  const shapes=positionHashes&&new Set(Object.keys(manifest).map(key=>key.slice(0,key.lastIndexOf('-'))));
  for(const [g,meshes] of gardenSources(scene,options)){
    if(shapes&&!shapes.has(g.attributes.position.count+'-'+g.index.count))continue;
    const row=manifest[geometryKey(g,positionHashes)];if(!row)continue;
    const approx=new T.BufferGeometry();
    for(const [key,value] of Object.entries(g.attributes))approx.setAttribute(key,value);
    approx.setIndex(new T.BufferAttribute(new Uint32Array(bytes,base+row.offset,row.count),1));
    if(!g.boundingSphere)g.computeBoundingSphere();
    approx.boundingSphere=g.boundingSphere;approx.boundingBox=g.boundingBox;
    for(const mesh of meshes){
      let scale=mesh.matrixWorld.getMaxScaleOnAxis();
      if(mesh.isInstancedMesh){
        if(!mesh.boundingSphere)mesh.computeBoundingSphere();
        for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,transform);scale=Math.max(scale,mesh.matrixWorld.getMaxScaleOnAxis()*transform.getMaxScaleOnAxis());}
      }
      ball.copy(mesh.isInstancedMesh?mesh.boundingSphere:g.boundingSphere).applyMatrix4(mesh.matrixWorld);
      rows.push({mesh,g,approx,ball:ball.clone(),error:scale*row.error,low:false});
    }
  }
  const perMesh=new Map(rows.map(row=>[row.mesh,row]));
  let last=-Infinity;
  return {count:rows.length,active:()=>rows.filter(row=>row.low).length,
    variant:mesh=>perMesh.get(mesh)?.approx,bind(mesh,fn){const row=perMesh.get(mesh);if(row)row.apply=fn;},update(camera,height,now){
    if(now-last<75)return;last=now;
    eye.setFromMatrixPosition(camera.matrixWorld);
    const focal=height*.5*camera.projectionMatrix.elements[5];
    for(const row of rows){
      const distance=eye.distanceTo(row.ball.center)-row.ball.radius;
      const low=distance>1.5&&row.error*focal/Math.max(.01,distance)<(row.low?.85:.6);
      if(low!==row.low){const selected=low?row.approx:row.g;if(row.apply)row.apply(selected);else row.mesh.geometry=selected;row.low=low;}
    }
  }};
}
