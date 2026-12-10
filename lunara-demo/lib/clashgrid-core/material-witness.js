import * as T from 'three';
import {summarizePixels} from './render-recovery.js';

// A small offscreen render of the real mesh attributes, material and maps.
export function materialWitness(compatibility) {
  const {renderer}=compatibility;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.05,30);
  const key=new T.DirectionalLight(0xffeed9,2.4);key.position.set(3,5,4);
  const root=new T.Group();
  scene.add(root,key,new T.HemisphereLight(0xe4eeff,0xa189a0,1.3));
  const pixels=new Uint8Array(48*48*4);
  const center=new T.Vector3(),extent=new T.Vector3();
  return (original,environment)=>{
    const material=original.material;
    if(Array.isArray(material)||!material?.isMeshStandardMaterial)return null;
    const geometry=original.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    geometry.boundingBox.getCenter(center);geometry.boundingBox.getSize(extent);
    const scale=2/Math.max(...extent.toArray());
    if(!Number.isFinite(scale))return null;
    const model=new T.Mesh(geometry,material);
    model.frustumCulled=false;root.add(model);
    root.scale.setScalar(scale);root.position.copy(center).multiplyScalar(-scale);
    scene.environment=environment;scene.environmentIntensity=.58;
    camera.position.set(2.4,1.35,3.8);camera.lookAt(0,0,0);
    compatibility.prepareScene(scene);
    const target=new T.WebGLRenderTarget(48,48);
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,48,48,pixels);
      return summarizePixels(Array.from({length:pixels.length/4},(_,i)=>pixels.subarray(i*4,i*4+4)));
    }finally{root.remove(model);renderer.setRenderTarget(previous);target.dispose();}
  };
}
