import * as T from 'three';

const directory = new URL('./hybride/', import.meta.url);
const contours = [
  ['schemerbergen', 70, -5.0, 27.5, .04],
  ['leisteenruggen', 58, -4.3, 21.3, .92],
  ['cipressenhoven', 47, -3.2, 15.4, .39],
];

export async function landscapeLayers(world) {
  world.background = new T.Color(0xe4b7c1);
  const sky = new T.Mesh(new T.SphereGeometry(102, 36, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: `varying vec3 direction;
      void main(){direction=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 direction;
      void main(){
        float horizon=smoothstep(-.18,.34,direction.y);
        float dusk=exp(-7.3*abs(direction.y-.04))*max(0.,dot(normalize(direction.xz),vec2(-.790,-.613)))*.20;
        gl_FragColor=vec4(mix(vec3(.85,.59,.56),vec3(.29,.34,.62),horizon)+vec3(dusk,dusk*.73,dusk*.37),1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.position.z = -15;
  sky.renderOrder = -20;
  world.add(sky);
  const loader = new T.TextureLoader();
  await Promise.all(contours.map(async ([name, radius, base, height, yaw], i) => {
    const tex = await loader.loadAsync(new URL(name + '.webp', directory).href);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 2;
    const g = new T.CylinderGeometry(radius, radius - 1.2, height, 96, 1, true,
      yaw, Math.PI * 2);
    const surface = new T.MeshBasicMaterial({map: tex, side: T.BackSide, transparent: true, depthWrite: false,
      fog: false, color: 0xffffff});
    const scenery = new T.Mesh(g, surface);
    scenery.name = name;
    scenery.renderOrder = -15 + i;
    scenery.position.set(-2, base + height / 2, -15.5);
    world.add(scenery);
  }));
}
