import * as T from 'three';
import {GLTFLoader} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/libs/meshopt_decoder.module.js';
import {createPlantedIdle} from '/clashgrid-lunara-speeltest/lunara-demo/lunara/puzzelhof/idle.js';

const modelUrl = '/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/finish/Lunara-Sprint-2026.12.03.2-spel-core.glb';
const fullTurn = Math.PI * 2;
const views = ['van voren', 'schuin van voren', 'van rechts', 'schuin van achteren',
  'van achteren', 'schuin van achteren', 'van links', 'schuin van voren'];

async function fetchFile(url, signal) {
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error(`Het Maandeck kon een bestand niet laden (${response.status}).`);
  return response;
}

function finishObjects(root) {
  const geometry = new Set(), materials = new Set(), textures = new Set(), skeletons = new Set();
  root.traverse(object => {
    if (object.geometry) geometry.add(object.geometry);
    if (object.material) for (const material of [object.material].flat()) materials.add(material);
    if (object.skeleton) skeletons.add(object.skeleton);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) {
    texture.image?.close?.();
    texture.dispose();
  }
  for (const mesh of geometry) mesh.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
}

function podium(marbleMap) {
  marbleMap.colorSpace = T.SRGBColorSpace;
  const group = new T.Group();
  const stone = new T.MeshStandardMaterial({map:marbleMap, color:0xffe6c1, roughness:.37});
  const trim = new T.MeshStandardMaterial({color:0xe9b35d, roughness:.32, metalness:.53});
  function ring(radius, y, width) {
    const edge = new T.Mesh(new T.TorusGeometry(radius, width, 8, 64), trim);
    edge.rotation.x = Math.PI/2;
    edge.position.y = y;
    group.add(edge);
  }
  const profile = [[0,-.045],[.69,-.045],[.77,-.018],[.78,.036],[.75,.06],[.72,.083],
    [.70,.161],[.74,.19],[.80,.212],[.82,.242],[.806,.267],[0,.267]];
  group.add(new T.Mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)), 72), stone));
  ring(.762,.034,.010);
  ring(.737,.185,.009);
  ring(.805,.239,.014);
  ring(.718,.268,.004);
  return group;
}

function contactShadow(width, depth, y, opacity) {
  const source = document.createElement('canvas');
  source.width = source.height = 64;
  const ctx = source.getContext('2d');
  const fade = ctx.createRadialGradient(32,32,1,32,32,32);
  fade.addColorStop(0,'rgba(63,47,37,.55)');
  fade.addColorStop(.64,'rgba(63,47,37,.17)');
  fade.addColorStop(1,'rgba(63,47,37,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,64,64);
  const shadow = new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(source), transparent:true, depthWrite:false, opacity,
  }));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.y = y;
  return shadow;
}

export async function makeTurntable(lane, signal) {
  const [buffer,records,marble] = await Promise.all([
    fetchFile(modelUrl,signal).then(response=>response.arrayBuffer()),
    fetchFile('/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/finish/clips.json',signal).then(response=>response.json()),
    fetchFile('/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/art/ivoormarmer.webp',signal).then(response=>response.blob()),
  ]);
  signal.throwIfAborted();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const model = await loader.parseAsync(buffer,modelUrl.slice(0,modelUrl.lastIndexOf('/')+1));
  if (signal.aborted) {
    finishObjects(model.scene);
    signal.throwIfAborted();
  }
  const scene = new T.Scene();
  let renderer, marbleMap;
  scene.add(model.scene);
  try {
    const marbleUrl = URL.createObjectURL(marble);
    try { marbleMap = await new T.TextureLoader().loadAsync(marbleUrl); }
    finally { URL.revokeObjectURL(marbleUrl); }
    scene.add(podium(marbleMap),contactShadow(1.33,.79,.269,1),contactShadow(1.98,1.58,-.044,.83));
    signal.throwIfAborted();
    renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  } catch (error) {
    finishObjects(scene);
    throw error;
  }
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(Math.min(1.65,devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  scene.add(new T.HemisphereLight(0xffefd7,0xa1988b,2.0));
  for (const [color,intensity,x,y,z] of [[0xffdfad,2.4,-3,5,4],[0xc5eee8,1.4,4,3,-2]]) {
    const light = new T.DirectionalLight(color,intensity);
    light.position.set(x,y,z);
    scene.add(light);
  }

  const rotor = new T.Group();
  scene.add(rotor);
  rotor.add(model.scene);
  const mixer = new T.AnimationMixer(model.scene);
  mixer.clipAction(createPlantedIdle(model,records)).play();
  mixer.update(0);
  model.scene.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(model.scene,true);
  const center = bounds.getCenter(new T.Vector3());
  const height = bounds.max.y-bounds.min.y;
  model.scene.position.x -= center.x;
  model.scene.position.z -= center.z;
  model.scene.position.y += .269-bounds.min.y;
  model.scene.traverse(mesh=>{if(mesh.isSkinnedMesh)mesh.frustumCulled=false;});
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,30);
  camera.position.set(0,1.95,6);
  camera.lookAt(0,height*.51+.20,0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = renderer.domElement;
  lane.append(canvas);
  lane.tabIndex = 0;
  lane.setAttribute('role','slider');
  lane.setAttribute('aria-label','Lunara horizontaal draaien');
  lane.setAttribute('aria-valuemin','0');
  lane.setAttribute('aria-valuemax','359');
  let angle = .05, goal = angle, drag, last, raf, disposed = false;

  function paint() {
    rotor.rotation.y = angle;
    const degrees = Math.round(T.MathUtils.radToDeg(T.MathUtils.euclideanModulo(angle,fullTurn))) % 360;
    lane.setAttribute('aria-valuenow',String(degrees));
    lane.setAttribute('aria-valuetext',`Lunara ${views[Math.round(degrees/45)%8]}, ${degrees} graden`);
    renderer.render(scene,camera);
    lane.dataset.status = 'ready';
  }
  function resize() {
    if (disposed || !lane.clientHeight || !lane.clientWidth) return;
    const width = lane.clientWidth, heightPixels = lane.clientHeight;
    const ratio = width/heightPixels;
    const half = Math.max(height*.68,.90/ratio);
    camera.left = -half*ratio;
    camera.right = half*ratio;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    renderer.setSize(width,heightPixels,false);
    paint();
  }
  function draw(now) {
    if (disposed || document.hidden) { last = undefined; return; }
    const elapsed = last === undefined ? 0 : (now-last)/1000;
    if (elapsed >= .027 || last === undefined) {
      last = now;
      const direction = goal-angle;
      angle = reduced.matches || Math.abs(direction)<.001 ? goal : angle+direction*(1-Math.exp(-elapsed*23));
      if (!reduced.matches) mixer.update(Math.min(elapsed,.065));
      paint();
    }
    raf = requestAnimationFrame(draw);
  }
  function visibility() {
    cancelAnimationFrame(raf);
    last=undefined;
    if (!document.hidden&&!disposed) raf=requestAnimationFrame(draw);
  }
  lane.addEventListener('pointerdown', event=>{
    if (!event.isPrimary||event.button!==0||drag) return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,angle:goal,horizontal:false};
    lane.setPointerCapture(event.pointerId);
  },{signal});
  lane.addEventListener('pointermove', event=>{
    if (event.pointerId!==drag?.id) return;
    const x=event.clientX-drag.x, y=event.clientY-drag.y;
    if (!drag.horizontal && (Math.abs(x)<4 || Math.abs(x)<Math.abs(y))) return;
    drag.horizontal=true;
    goal=drag.angle+x*fullTurn/Math.max(1,lane.clientWidth*.86);
  },{signal});
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    lane.addEventListener(name,event=>{if(event.pointerId===drag?.id)drag=undefined;},{signal});
  }
  lane.addEventListener('keydown',event=>{
    if (event.key==='ArrowLeft') goal-=Math.PI/12;
    else if (event.key==='ArrowRight') goal+=Math.PI/12;
    else if (event.key==='Home') goal=0;
    else if (event.key==='End') goal=Math.PI;
    else return;
    event.preventDefault();
  },{signal});
  document.addEventListener('visibilitychange',visibility,{signal});
  const observer = new ResizeObserver(resize);
  observer.observe(lane);
  function destroy() {
    if (disposed) return;
    disposed=true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    mixer.stopAllAction();
    mixer.uncacheRoot(model.scene);
    finishObjects(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    lane.removeAttribute('tabindex');
    lane.removeAttribute('role');
    delete lane.dataset.status;
  }
  signal.addEventListener('abort',destroy,{once:true});
  resize();
  visibility();
}
