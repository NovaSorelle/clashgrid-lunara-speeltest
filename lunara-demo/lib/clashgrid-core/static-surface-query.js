import * as T from 'three';

// Camera queries need the frontmost eligible surface. Cache bounding boxes of
// small triangle ranges per static geometry; indexed LODs have separate keys.
export function staticSurfaceQuery() {
  const layouts = new WeakMap(), batchIndexes = new WeakMap();
  const batchRay = new T.Ray(), batchBox = new T.Box3(), range = {};
  const localRay = new T.Ray(), inverse = new T.Matrix4(), matrix = new T.Matrix4();
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), point = new T.Vector3();
  const localEnd = new T.Vector3();
  function layout(geometry, range = geometry.drawRange) {
    const pos = geometry.attributes.position, index = geometry.index;
    const start = range.start, end = Math.min(index?.count ?? pos.count, start + range.count);
    let ranges = layouts.get(geometry);
    if (!ranges) { ranges = new Map(); layouts.set(geometry,ranges); }
    let entry = ranges.get(start);
    if (entry && entry.pos === pos && entry.index === index && entry.pv === pos.version &&
        entry.iv === index?.version && entry.start === start && entry.end === end) return entry;
    const blocks = [], total = new T.Box3();
    for (let first = start; first < end; first += 96) {
      const stop = Math.min(first + 96, end), box = new T.Box3();
      for (let i = first; i < stop; i++) box.expandByPoint(a.fromBufferAttribute(pos,index ? index.getX(i) : i));
      total.union(box);
      blocks.push({first,stop,box});
    }
    entry = {pos,index,pv:pos.version,iv:index?.version,start,end,total,blocks};
    ranges.set(start,entry);
    return entry;
  }
  return (mesh, caster, hits) => {
    const g = mesh.geometry;
    const batch = mesh.isBatchedMesh && mesh.name.startsWith("Indirect · ") && mesh.raycast === T.BatchedMesh.prototype.raycast;
    if ((mesh.isBatchedMesh && !batch) || mesh.morphTargetInfluences || g.attributes.position.isInterleavedBufferAttribute && g.attributes.position.data.usage !== T.StaticDrawUsage ||
        (!batch && !mesh.isInstancedMesh && mesh.raycast !== T.Mesh.prototype.raycast) ||
        (mesh.isInstancedMesh && mesh.raycast !== T.InstancedMesh.prototype.raycast)) {
      mesh.raycast(caster,hits);
      return;
    }
    const shared = batch ? null : layout(g);
    const count = batch ? mesh._instanceInfo.length : mesh.isInstancedMesh ? mesh.count : 1;
    let cache;
    if (batch) {
      batchRay.copy(caster.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
      cache = batchIndexes.get(mesh);
      if (!cache || cache.version !== mesh._matricesTexture.version) {
        cache = {version:mesh._matricesTexture.version, boxes:[]};
        batchIndexes.set(mesh,cache);
      }
    }
    let closest = Infinity, instanceId;
    for (let instance = 0; instance < count; instance++) {
      let shape = shared;
      if (batch) {
        const part = mesh._instanceInfo[instance];
        if (!part.active || !part.visible) continue;
        const id = part.geometryIndex;
        let record = cache.boxes[instance];
        if (!record || record.id !== id) {
          mesh.getMatrixAt(instance,matrix);
          mesh.getBoundingBoxAt(id,batchBox);
          record = {id,box:batchBox.clone().applyMatrix4(matrix)};
          cache.boxes[instance]=record;
        }
        if (!batchRay.intersectsBox(record.box)) continue;
        shape = layout(g,mesh.getGeometryRangeAt(id,range));
      }
      const {pos,index,total,blocks}=shape;
      if (batch || mesh.isInstancedMesh) {
        mesh.getMatrixAt(instance,matrix);
        matrix.premultiply(mesh.matrixWorld);
      } else matrix.copy(mesh.matrixWorld);
      inverse.copy(matrix).invert();
      localRay.copy(caster.ray).applyMatrix4(inverse);
      localEnd.copy(caster.ray.direction).multiplyScalar(Math.min(closest,caster.far)).add(caster.ray.origin).applyMatrix4(inverse);
      const farSq = localRay.origin.distanceToSquared(localEnd);
      const overlaps = box => box.containsPoint(localRay.origin) ||
        (localRay.intersectBox(box,point) && point.distanceToSquared(localRay.origin) <= farSq + 1e-8);
      if (!overlaps(total)) continue;
      for (const {box,first,stop} of blocks) {
        if (!overlaps(box)) continue;
        for (let i=first;i+2<stop;i+=3) {
          a.fromBufferAttribute(pos,index ? index.getX(i) : i);
          b.fromBufferAttribute(pos,index ? index.getX(i+1) : i+1);
          c.fromBufferAttribute(pos,index ? index.getX(i+2) : i+2);
          const side = mesh.material.side;
          const found = side === T.BackSide ? localRay.intersectTriangle(c,b,a,true,point) :
            localRay.intersectTriangle(a,b,c,side === T.FrontSide,point);
          if (!found) continue;
          const distance = point.applyMatrix4(matrix).distanceTo(caster.ray.origin);
          if (distance < caster.near || distance > caster.far || distance >= closest) continue;
          closest=distance; instanceId=mesh.isInstancedMesh ? instance : undefined;
        }
      }
    }
    if (Number.isFinite(closest)) hits.push({distance:closest,instanceId});
  };
}

