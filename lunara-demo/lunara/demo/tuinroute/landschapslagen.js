import * as T from 'three';

const layers=[
  {name:'leisteen',radius:72,base:-3.30,height:25,phase:.32},
  {name:'arcades',radius:56,base:-2.95,height:17.2,phase:-.16},
  {name:'cipressen',radius:43,base:-2.72,height:12.8,phase:.52},
];
const center=new T.Vector3(7,0,-18);
const tau=2*Math.PI;

// Each projected strip occupies its own curved surface at a fixed world
// depth. Sharing the seam coordinates preserves the full stationary orbit.
function arcShell({radius,base,height,phase}){
  const positions=[],uv=[],indices=[];
  const count=96;
  for(let i=0;i<=count;i++){
    const u=i/count,a=tau*u+phase,r=radius+Math.sin(a*4)*1.13;
    const lift=.56*Math.sin(a*3)+.36*Math.cos(a*2);
    for(let row=0;row<2;row++){
      positions.push(r*Math.sin(a),base+height*row+lift,r*Math.cos(a));
      uv.push(u,row);
    }
    if(i>0){const j=i*2;indices.push(j-2,j-1,j,j,j-1,j+1);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeBoundingSphere();
  return g;
}

export async function landscapeLayers(world){
  const bank=new T.Group();
  bank.name='Tuinpoort · drie wereldvaste horizonlagen';
  bank.position.copy(center);
  const loader=new T.TextureLoader();
  const constructed=await Promise.all(layers.map(async layer=>{
    const map=await loader.loadAsync(new URL('./hybride/'+layer.name+'.webp',import.meta.url));
    map.colorSpace=T.SRGBColorSpace;
    map.wrapS=T.RepeatWrapping;
    const material=new T.MeshBasicMaterial({name:'Horizon · '+layer.name,map,alphaTest:.16,
      side:T.DoubleSide,depthWrite:true,toneMapped:false});
    const mesh=new T.Mesh(arcShell(layer),material);
    mesh.name='Wereldprojectie · '+layer.name;
    return mesh;
  }));
  bank.add(...constructed);
  world.add(bank);
  return {
    update(camera){
      if(camera)bank.visible=Math.hypot(camera.position.x-center.x,camera.position.z-center.z)<39.7;
    },
    get evidence(){
      return layers.map((layer,i)=>({...layer,width:constructed[i].material.map.image.width,
        textureBytes:constructed[i].material.map.image.width*constructed[i].material.map.image.height*4*4/3}));
    }
  };
}
