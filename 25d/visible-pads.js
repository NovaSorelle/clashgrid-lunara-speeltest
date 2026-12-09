import * as T from 'three';
import {LEVEL_ONE_PROFILE,LEVEL_ONE_ENAMEL,LEVEL_ONE_ENAMEL_RADIUS} from '/clashgrid-lunara-speeltest/lunara/demo/tread-profile.js';

// Keep the tread, profile and numeral visible beyond the interaction range.
export function visiblePads(world,pads,positions){
  const cream=new T.Color('#f3e2cf'),gold=new T.Color('#dca449'),violet=new T.Color('#563075');
  const profile=LEVEL_ONE_PROFILE.slice(0,-1).map(([r,y])=>[r,y,cream]);
  for(const [index,[radius,height]] of LEVEL_ONE_PROFILE.entries()){
    if(index!==2&&index!==5&&index!==8)continue;
    profile.splice(profile.findIndex(([r,y])=>r===radius&&y===height),0,
      [radius+.004,height-.020,cream],[radius+.004,height-.020,gold],[radius+.004,height+.001,gold]);
  }
  profile.push([LEVEL_ONE_ENAMEL_RADIUS,.192,cream],[LEVEL_ONE_ENAMEL_RADIUS,.192,violet],
    [LEVEL_ONE_ENAMEL_RADIUS,LEVEL_ONE_ENAMEL,violet],[0,LEVEL_ONE_ENAMEL,violet]);
  const tread=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40);
  const tints=Array.from({length:tread.attributes.position.count},(_,i)=>profile[i%profile.length][2].toArray()).flat();
  tread.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  const stone=new T.MeshLambertMaterial({vertexColors:true});
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.font='bold 76px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<positions.length;i++){
    const x=(i%8)*128,y=Math.floor(i/8)*128;
    ctx.fillStyle='#ffdc8c';ctx.strokeStyle='#4b264d';ctx.lineWidth=4;
    ctx.strokeText(String(i+21),x+64,y+62);ctx.fillText(String(i+21),x+64,y+62);
  }
  const numbers=new T.CanvasTexture(canvas);numbers.colorSpace=T.SRGBColorSpace;
  numbers.anisotropy=4;
  const relief=new T.MeshBasicMaterial({map:numbers,alphaTest:.3,polygonOffset:true,polygonOffsetFactor:-1});
  const lockMat=new T.MeshLambertMaterial({color:0xcfa653});
  const lockBase=new T.BoxGeometry(.172,.13,.024);
  const lockLoop=new T.TorusGeometry(.056,.013,5,12,Math.PI);
  const entries=positions.map((center,i)=>{
    const g=new T.Group();
    g.name='Ver profiel · '+(21+i);g.position.copy(center);world.add(g);
    const mesh=new T.Mesh(tread,stone);
    const badge=new T.PlaneGeometry(1.43,1.43);
    const uv=badge.attributes.uv;
    for(let n=0;n<uv.count;n++)uv.setXY(n,(i%8+uv.getX(n))/8,1-(Math.floor(i/8)+1-uv.getY(n))/4);
    const numeral=new T.Mesh(badge,relief);numeral.rotation.x=-Math.PI/2;numeral.position.y=.216;
    const lock=new T.Group();
    const metal=new T.Mesh(lockBase,lockMat);metal.rotation.x=-Math.PI/2;metal.position.set(0,.24,.055);
    const loop=new T.Mesh(lockLoop,lockMat);loop.rotation.x=-Math.PI/2;loop.position.set(0,.245,.001);
    lock.add(metal,loop);g.add(mesh,numeral,lock);
    return {g,lock,full:false};
  });
  const visibility=entries.map(()=>false);
  let measured=[];
  const point=new T.Vector3(),frustum=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.77);
  return {
    update(camera,actor,selected,to,unlocked){
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      measured=[];
      for(let i=0;i<entries.length;i++){
        const entry=entries[i];
        const distance=point.copy(positions[i]).sub(actor).length();
        entry.full=i===selected||i===to||distance<(entry.full?13.5:11.2);
        pads[i].g.visible=entry.full;
        entry.g.visible=!entry.full;entry.lock.visible=i>unlocked;
        visibility[i]=true;
        bounds.center.copy(positions[i]);
        if(frustum.intersectsSphere(bounds))measured.push({level:21+i,representation:entry.full?'volledig':'ver',locked:i>unlocked});
      }
    },
    measure(){return {visible:measured,near:entries.filter(e=>e.full).length,represented:visibility.length};}
  };
}
