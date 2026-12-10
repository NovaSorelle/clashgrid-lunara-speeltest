import * as T from 'three';

// Register inexpensive world-space bounds up front. Geometry belongs to the entry
// only after mount. The release callback controls ownership of shared GPU resources.
export function spatialResidency(cellSize=24){
  const grid=new Map(),residents=new Map(),catalog=new Map(),last=new T.Vector3(Infinity,0,Infinity);
  let previousRadius=0,dirty=false;
  const near=new T.Vector3();
  function tiles(box,run){
    for(let x=Math.floor(box.min.x/cellSize);x<=Math.floor(box.max.x/cellSize);x++)
      for(let z=Math.floor(box.min.z/cellSize);z<=Math.floor(box.max.z/cellSize);z++)run(x+','+z);
  }
  function register(id,bounds,mount,release){
    if(catalog.has(id))throw Error('Dubbele ruimtelijke gebiedssleutel '+id);
    const entry={id,bounds:bounds.clone(),mount,release};catalog.set(id,entry);dirty=true;
    tiles(entry.bounds,key=>{let set=grid.get(key);if(!set)grid.set(key,set=[]);set.push(entry);});
  }
  function update(position,far){
    if(!dirty&&previousRadius===far&&position.distanceToSquared(last)<1)return residents;
    const search=far+cellSize*.5;
    const box=new T.Box3().setFromCenterAndSize(position,near.set(2*search,2*search,2*search));
    const selected=new Set();
    tiles(box,key=>{for(const entry of grid.get(key)??[]){
      if(entry.bounds.distanceToPoint(position)<=search)selected.add(entry);
    }});
    // A band beyond the camera's far plane covers rapid turns and suppresses repeated loads at the boundary.
    for(const entry of selected)if(!residents.has(entry.id))residents.set(entry.id,entry.mount());
    for(const [id,value] of residents){
      const entry=catalog.get(id);
      if(!selected.has(entry)&&entry.bounds.distanceToPoint(position)>search+cellSize*.5){
        entry.release(value);residents.delete(id);
      }
    }
    dirty=false;previousRadius=far;last.copy(position);return residents;
  }
  return {register,update,get count(){return catalog.size;},get active(){return residents.size;}};
}
