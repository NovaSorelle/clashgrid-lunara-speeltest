import * as T from '../lib/three.module.min.js';
import { GLTFLoader } from '../lib/three-addons/loaders/GLTFLoader.js';
import { KTX2Loader } from '../lib/three-addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from '../lib/three-addons/libs/meshopt_decoder.module.js';

export async function loadLandingAssets(renderer, loadTexture) {
  const base='/clashgrid-lunara-speeltest/lunara-demo/assets/verfijning/';
  const ktx=new KTX2Loader().setTranscoderPath('/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/libs/basis/').setWorkerLimit(2).detectSupport(renderer);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  const models={
    blossom:'cherry-blossom-tree.glb',
    chapel:'gothic-stone-cathedral.glb',
    column:'weathered-ionic-column.glb',
    crystal:'violet-crystal-cluster.glb',
    lupine:'lupine-clump.glb',
    vines:'long-hanging-vine.glb',
    roots:'swamp-root-tangle.glb',
    arch:'sunken-stone-arch.glb',
    rocks:'rock-moss-mobile.glb',
  };
  const textures={
    cobble:['cobblestone_floor_001-diffuse.jpg',true],
    cobbleNormal:['cobblestone_floor_001-nor_gl.jpg',false],
    cobbleRough:['cobblestone_floor_001-rough.jpg',false],
    forest:['forest_floor-diffuse.jpg',true],
    forestNormal:['forest_floor-nor_gl.jpg',false],
    mist:['mist.png',true],
  };
  try {
    const assets=await Promise.all([
      ...Object.entries(models).map(async ([id,file])=>[id,(await loader.loadAsync(base+file)).scene]),
      ...Object.entries(textures).map(async ([id,[file,srgb]])=>[id,await loadTexture('verfijning/'+file,srgb)]),
    ]);
    return Object.fromEntries(assets);
  } finally { ktx.dispose(); }
}

export function placeModel(parent, source, height, position, yaw = 0, shade = null) {
  const wrapper=new T.Group();
  const copy=source.clone(true);
  wrapper.name=source.name||'Omgevingsmodel';
  const bounds=new T.Box3().setFromObject(copy);
  const mid=bounds.getCenter(new T.Vector3());
  copy.position.sub(new T.Vector3(mid.x,bounds.min.y,mid.z));
  wrapper.add(copy);
  wrapper.scale.setScalar(height/(bounds.max.y-bounds.min.y));
  wrapper.position.copy(position);
  wrapper.rotation.y=yaw;
  parent.add(wrapper);
  copy.traverse(o=>{
    if(!o.isMesh) return;
    o.castShadow=true;
    o.receiveShadow=true;
    if(shade) o.material=shade(o.material,o);
  });
  return wrapper;
}

export function placeRepeated(parent, name, source, placements, tint=null) {
  source.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(source);
  const center=bounds.getCenter(new T.Vector3());
  const offset=new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
  const orientation=new T.Object3D();
  source.traverse(object=>{
    if(!object.isMesh) return;
    const material=object.material.clone();
    if(tint) material.color.multiply(new T.Color(tint));
    const array=new T.InstancedMesh(object.geometry,material,placements.length);
    array.name=name;
    placements.forEach(([x,y,z,height,yaw,spread=1,pitch=0,roll=0],index)=>{
      orientation.position.set(x,y,z);
      orientation.rotation.set(pitch,yaw,roll);
      const scale=height/(bounds.max.y-bounds.min.y);
      orientation.scale.set(scale*spread,scale,scale*spread);
      orientation.updateMatrix();
      const matrix=orientation.matrix.clone().multiply(offset).multiply(object.matrixWorld);
      array.setMatrixAt(index,matrix);
    });
    array.computeBoundingSphere();
    array.castShadow=placements.length<12;
    array.receiveShadow=true;
    parent.add(array);
  });
}
