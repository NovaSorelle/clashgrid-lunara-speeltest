function triangles(mesh,geometry,group,material) {
  if(!mesh.isMesh||material.wireframe)return 0;
  if(mesh.isBatchedMesh){
    let indices=0;for(let i=0;i<mesh._multiDrawCount;i++)indices+=mesh._multiDrawCounts[i];
    return indices/3;
  }
  const capacity=geometry.index?.count??geometry.attributes.position.count;
  const start=Math.max(geometry.drawRange.start,group?.start??0);
  const end=Math.min(capacity,geometry.drawRange.start+geometry.drawRange.count,group?group.start+group.count:Infinity);
  return Math.max(0,Math.floor((end-start)/3))*(mesh.isInstancedMesh?mesh.count:1);
}

function category(mesh,material,geometry) {
  const label=mesh.userData.geometryAsset||mesh.name||material.name||geometry.type;
  let local=mesh.userData.worldArea||'Gedeelde wereld';
  for(let parent=mesh;parent;parent=parent.parent){
    if(/Koninklijk waterpaleis|Maanfontein/.test(parent.name)){local='De Maanfontein';break;}
    if(/Beplante route|Halte |Tuinpoort/.test(parent.name)){local='De Tuinpoort';break;}
  }
  return {label,local};
}

// Wrap a single requested frame. Ordinary gameplay never traverses the scene for this audit.
export function auditWorldDraws(scene,camera,paint) {
  const world=new Map(),shadow=new Map(),restore=[];
  const largest=new Map();
  function record(collection,object,geometry,group,material,n=1) {
    const {label,local}=category(object,material,geometry), key=local+' · '+label;
    const row=collection.get(key)??{label,area:local,calls:0,triangles:0,instances:0};
    row.calls+=n;
    row.triangles+=triangles(object,geometry,group,material)*n;
    row.instances+=object.isInstancedMesh?object.count:1;
    collection.set(key,row);
  }
  scene.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const render=mesh.onBeforeRender,cast=mesh.onBeforeShadow;
    mesh.onBeforeRender=function(renderer,sc,eye,geometry,material,group){
      render.call(this,renderer,sc,eye,geometry,material,group);
      if(sc===scene&&eye===camera)record(world,this,geometry,group,material,
        material.transparent&&material.side===2&&!material.forceSinglePass?2:1);
      if(sc===scene&&eye===camera)largest.set(this.id,{name:this.name,parent:this.parent?.name,
        material:material.name||material.type,geometry:geometry.type,vertices:geometry.attributes.position.count,
        note:this.userData.geometryAsset,instances:this.isInstancedMesh?this.count:1,triangles:triangles(this,geometry,group,material)});
    };
    if(mesh.castShadow)mesh.onBeforeShadow=function(renderer,object,eye,light,geometry,material,group){
      cast.call(this,renderer,object,eye,light,geometry,material,group);
      record(shadow,this,geometry,group,group?this.material[group.materialIndex]??material:this.material??material);
    };
    restore.push(()=>{mesh.onBeforeRender=render;mesh.onBeforeShadow=cast;});
  });
  const collect=rows=>{
    const ranking=[...rows.values()].sort((a,b)=>b.triangles-a.triangles);
    const counts=ranking.reduce((sum,row)=>({calls:sum.calls+row.calls,triangles:sum.triangles+row.triangles}),{calls:0,triangles:0});
    return {...counts,ranking:ranking.slice(0,35)};
  };
  try{
    const stat=paint();
    return {stat,world:collect(world),shadow:collect(shadow),
      largest:[...largest.values()].sort((a,b)=>b.triangles-a.triangles).slice(0,35)};
  }finally{restore.forEach(fn=>fn());}
}

export function worldPerformanceBudget(target) {
  let newest=null, pending;
  return {
    target,
    snapshot:()=>newest,
    nextAudit(){
      if(!pending){
        let settle;
        const ready=new Promise(resolve=>{settle=resolve;});
        pending={ready,settle};
      }
      return pending.ready;
    },
    frame(scene,camera,paint,start,phase,position){
      if(phase!=='world')return paint();
      const renderStart=performance.now();
      const audit=pending?auditWorldDraws(scene,camera,paint):null;
      const info=audit?audit.stat:paint();
      newest={calls:info.calls,triangles:info.triangles,points:info.points,lines:info.lines,
        cpuFrameMs:performance.now()-start,cpuRenderMs:performance.now()-renderStart,phase,position};
      if(audit){
        pending.settle({...newest,world:audit.world,shadow:audit.shadow,largest:audit.largest,targets:target});
        pending=null;
      }
      return info;
    },
  };
}
