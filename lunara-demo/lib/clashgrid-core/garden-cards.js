import * as T from 'three';

// Reuse the exact card corners, centre ridge, UVs and vertex normals at distance.
// The closest point on a whole bank determines when the loss of curvature is subpixel.
export function gardenCards(scene){
  const cards=new Map(),rows=[];
  const transform=new T.Matrix4(),point=new T.Vector3(),v=new T.Vector3();
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    const g=mesh.geometry,p=g?.parameters;
    if(!mesh.isInstancedMesh||!g.userData.blossomCard||!p||mesh.count<1)return;
    let card=cards.get(g);
    if(!card){
      const nx=p.widthSegments,ny=p.heightSegments,w=nx+1;
      const mid=Math.round(nx/2);
      const idx=[];
      for(const [a,b] of [[0,mid],[mid,nx]])idx.push(a,ny*w+a,b,ny*w+a,ny*w+b,b);
      const far=new T.BufferGeometry();for(const [key,attr] of Object.entries(g.attributes))far.setAttribute(key,attr);
      far.setIndex(idx);g.computeBoundingSphere();far.boundingSphere=g.boundingSphere;
      // Measure interpolation residual at each authored vertex, including its depth.
      const pos=g.attributes.position;let error=0;
      for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
        const a=x<=mid?0:mid,b=x<=mid?mid:nx,t=(x-a)/(b-a),u=y/ny;
        // Interpolate on the same triangle diagonal as the index buffer.
        const top=a,bottom=a+ny*w,right=b,end=b+ny*w;
        point.set(0,0,0);
        const blend=t+u<=1?[[top,1-t-u],[right,t],[bottom,u]]:[[right,1-u],[bottom,1-t],[end,t+u-1]];
        for(const [i,weight] of blend)point.addScaledVector(v.fromBufferAttribute(pos,i),weight);
        error=Math.max(error,point.distanceTo(v.fromBufferAttribute(pos,y*w+x)));
      }
      card={far,error};cards.set(g,card);
    }
    if(!mesh.boundingSphere)mesh.computeBoundingSphere();
    let scale=0;for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,transform);scale=Math.max(scale,transform.getMaxScaleOnAxis());}
    rows.push({mesh,g,card,near:mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld),error:card.error*scale*mesh.matrixWorld.getMaxScaleOnAxis(),low:false});
  });
  let prior=-Infinity;
  return {update(camera,height,now){
    if(now-prior<85)return;prior=now;
    const focal=height*.5*camera.projectionMatrix.elements[5];
    for(const row of rows){
      const gap=camera.position.distanceTo(row.near.center)-row.near.radius;
      const low=gap>1&&row.error*focal/gap<(row.low?.95:.70);
      if(low!==row.low){row.low=low;row.mesh.geometry=low?row.card.far:row.g;}
    }
  }};
}
