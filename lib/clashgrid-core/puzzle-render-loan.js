import * as T from 'three';
import {sampleFrame} from './render-recovery.js';

// Rebind cloned bones while retaining the resident geometry and materials.
function cloneRig(source) {
  const copy=source.clone(true),mapped=new Map();
  function pair(a,b){
    mapped.set(a,b);
    a.children.forEach((child,i)=>pair(child,b.children[i]));
  }
  pair(source,copy);
  for(const [original,clone] of mapped)if(original.isSkinnedMesh){
    const bones=original.skeleton.bones.map(bone=>mapped.get(bone));
    if(bones.some(bone=>!bone))throw Error('Lunara’s rig valt buiten de gedeelde modellijn.');
    clone.bind(new T.Skeleton(bones,original.skeleton.boneInverses),original.bindMatrix);
  }
  return copy;
}

export function puzzleRenderLoan({ renderer, model, records, journal, recovery, onFrame, onMark }) {
  const template=cloneRig(model.scene);
  let active=null,framing=null;
  return {
    get active(){return Boolean(active);},
    sample(){return active?.sample?.();},
    close(){active?.release();},
    acquire(){
      if(active)throw Error('Een Puzzelhof-tekening is al actief.');
      const scene=cloneRig(template);
      const size=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio();
      const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
      const tone=renderer.toneMapping,exposure=renderer.toneMappingExposure,shadow=renderer.shadowMap.enabled;
      renderer.setRenderTarget(null);
      renderer.shadowMap.enabled=false;
      journal?.mark('puzzelhof-gedeelde-renderer',{textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries});
      const loan={renderer, model:{scene,animations:model.animations},records,onFrame,
        mark(phase,details){
          journal?.mark(phase,details);
          onMark?.(phase,details);
        },
        renderingBlocked:()=>recovery?.blocked,
        readFrame:()=>sampleFrame(renderer),
        get released(){return active!==loan;},
        get framing(){return framing;},set framing(value){framing=value;},
        release(){
          if(active!==loan)return;
          active=null;
          scene.traverse(mesh=>{if(mesh.isSkinnedMesh)mesh.skeleton.dispose();});
          renderer.setClearColor(clear,alpha);
          renderer.toneMapping=tone;renderer.toneMappingExposure=exposure;
          renderer.shadowMap.enabled=shadow;
          renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);
          journal?.mark('puzzelhof-renderer-terug',{textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries});
        },
      };
      active=loan;
      return loan;
    },
  };
}
