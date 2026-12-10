import * as T from 'three';
import {HDRLoader} from './art/HDRLoader.js';
import {renderCompatibility} from '/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/render-compatibility.js';

const root=new URL('./art/',import.meta.url);
const url=name=>new URL(name,root).href;

export async function courtyardMaterials(renderer) {
  const compatible=renderCompatibility(renderer);
  const textures=new T.TextureLoader();
  const stone=kind=>textures.loadAsync(url(`Marble012_1K-JPG_${kind}.jpg`));
  const [color,normal,roughness,lighting,mist]=await Promise.all([
    textures.loadAsync(url('ivoormarmer.webp')),stone('NormalGL'),stone('Roughness'),
    compatible?compatible.probe('marmer'):new HDRLoader().loadAsync(url('studio_small_09_1k.hdr')),
    textures.loadAsync('/clashgrid-lunara-speeltest/lunara-demo/assets/verfijning/mist.png'),
  ]);
  color.colorSpace=T.SRGBColorSpace;
  for(const map of [color,normal,roughness]){
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }
  if(compatible)return {color,normal,roughness,mist,reflection:{texture:lighting}};
  const generator=new T.PMREMGenerator(renderer);
  const reflection=generator.fromEquirectangular(lighting);
  generator.dispose();lighting.dispose();
  return {color,normal,roughness,mist,reflection};
}

export function pavedMarble(material) {
  // Use world-space paving so the grain and joints keep their scale through the bend.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec2 courtFloor;').replace('#include <project_vertex>',
      'courtFloor=(modelMatrix*vec4(transformed,1.0)).xz;\n#include <project_vertex>');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying vec2 courtFloor;').replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec2 tiles=mat2(.825,.565,-.565,.825)*courtFloor*1.13;
        vec2 cell=floor(tiles), inside=fract(tiles);
        vec2 boundary=min(inside,1.0-inside);
        float seam=min(boundary.x,boundary.y);
        float antiAlias=clamp(fwidth(seam),.001,.018);
        float grout=1.0-smoothstep(.003,.010+antiAlias,seam);
        float variation=fract(sin(dot(cell,vec2(23.39,43.53)))*12758.591);
        vec4 stone=texture2D(map,tiles*.73);
        vec3 tileTint=mix(vec3(.92,.878,.95),vec3(1.0,.993,.974),variation);
        diffuseColor*=vec4(stone.rgb*tileTint*mix(1.0,.67,grout),stone.a);
      #endif`);
  };
  return material;
}

export function lightCourtyard(world,style,center) {
  const moonlight=new T.DirectionalLight(0xffdfb3,1.16);
  moonlight.name='Tuinpoort · strijklicht en vaste schaduw';
  moonlight.target.position.copy(center).add(new T.Vector3(.2,.9,-1.7));
  moonlight.position.copy(center).add(new T.Vector3(-3.2,6.6,3.8));
  moonlight.castShadow=true;
  const shadow=moonlight.shadow;
  shadow.mapSize.set(1024,1024);
  shadow.camera.left=-5.4;shadow.camera.right=5.4;
  shadow.camera.top=5.25;shadow.camera.bottom=-4.5;
  shadow.camera.near=.20;shadow.camera.far=16;
  shadow.bias=-.00015;shadow.normalBias=.018;shadow.radius=2;
  shadow.autoUpdate=false;shadow.needsUpdate=true;
  world.add(moonlight,moonlight.target);
  style.traverse(piece=>{
    if(!piece.isMesh||piece.isInstancedMesh||piece.material.transparent)return;
    piece.receiveShadow=true;
  });
}
