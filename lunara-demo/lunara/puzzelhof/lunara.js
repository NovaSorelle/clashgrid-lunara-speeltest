import * as T from 'three';
import { GLTFLoader } from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/loaders/GLTFLoader.js';
import { createPlantedIdle } from './idle.js';

const source = '/clashgrid-lunara-speeltest/lunara-demo/lunara/character/';
const startAngle = 1.04;
const turn = Math.PI * 2;

async function loadSource(file, read, url = source + file) {
  for (let attempt = 0; ; attempt++) {
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 45000);
    try {
      const response = await fetch(url, {signal: request.signal, cache: attempt ? 'reload' : 'no-cache'});
      if (!response.ok) throw new Error(`${file} kon niet worden geladen (HTTP ${response.status}).`);
      return await read(response);
    } catch (error) {
      if (attempt === 2) throw error;
    } finally {
      clearTimeout(timeout);
    }
    await new Promise(resolve => setTimeout(resolve, 350 * 2 ** attempt));
  }
}

async function readModel(response) {
  const loader = new GLTFLoader();
  if(response.url.startsWith('blob:')){
    const { MeshoptDecoder } = await import('/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/libs/meshopt_decoder.module.js');
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  const model = await loader.parseAsync(await response.arrayBuffer(), source);
  const textures = new Set();
  model.scene.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    textures.add(mesh.material.map?.source);
    textures.add(mesh.material.normalMap?.source);
  });
  if (!textures.size || [...textures].some(texture => !texture?.data?.width)) {
    throw new Error('Lunara’s model of texturen zijn onvolledig geladen.');
  }
  if (matchMedia('(pointer: coarse)').matches) {
    for (const texture of textures) {
      const image = texture.data;
      const scale = 2048 / Math.max(image.width, image.height);
      if (scale >= 1) continue;
      const preview = document.createElement('canvas');
      preview.width = Math.round(image.width * scale);
      preview.height = Math.round(image.height * scale);
      preview.getContext('2d').drawImage(image, 0, 0, preview.width, preview.height);
      texture.data = preview;
      texture.needsUpdate = true;
      image.close?.();
    }
  }
  return model;
}

function rotationInput(lane, hitsCharacter) {
  let destination = startAngle;
  let drag;
  lane.tabIndex = 0;
  lane.setAttribute('role', 'slider');
  lane.setAttribute('aria-label', 'Lunara draaien');
  lane.setAttribute('aria-valuemin', '0');
  lane.setAttribute('aria-valuemax', '359');
  lane.setAttribute('aria-orientation', 'horizontal');
  const views = ['vooraanzicht', 'rechts schuin van voren', 'rechterzijaanzicht', 'rechts schuin van achteren',
    'achteraanzicht', 'links schuin van achteren', 'linkerzijaanzicht', 'links schuin van voren'];
  function report(angle) {
    const degrees = Math.round(T.MathUtils.radToDeg(T.MathUtils.euclideanModulo(angle, turn))) % 360;
    lane.setAttribute('aria-valuenow', String(degrees));
    lane.setAttribute('aria-valuetext', views[Math.round(degrees / 45) % views.length] + ', ' + degrees + ' graden');
  }
  lane.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0 || !hitsCharacter(event)) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, angle: destination, horizontal: false};
    lane.setPointerCapture(event.pointerId);
  });
  lane.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const x = event.clientX - drag.x, y = event.clientY - drag.y;
    if (!drag.horizontal && (Math.abs(x) < 4 || Math.abs(x) < Math.abs(y))) return;
    drag.horizontal = true;
    destination = drag.angle + x * turn / (lane.clientWidth * 1.6);
  });
  function release(event) {
    if (event.pointerId === drag?.id) drag = undefined;
  }
  lane.addEventListener('pointerup', release);
  lane.addEventListener('pointercancel', release);
  lane.addEventListener('lostpointercapture', release);
  lane.addEventListener('keydown', event => {
    const step = Math.PI / 12;
    if (event.key === 'ArrowLeft') destination -= step;
    else if (event.key === 'ArrowRight') destination += step;
    else if (event.key === 'Home' || event.key === 'End') {
      const direction = event.key === 'Home' ? 0 : Math.PI;
      destination += T.MathUtils.euclideanModulo(direction - destination + Math.PI, turn) - Math.PI;
    }
    else return;
    event.preventDefault();
  });
  report(destination);
  return (angle, dt) => {
    const rest = destination - angle;
    const next = Math.abs(rest) < .001 ? destination : angle + rest * (1 - Math.exp(-dt * 24));
    if (next !== angle) report(next);
    return next;
  };
}

async function measureFraming(model, loan) {
  const center = model.getObjectByName('LeftFoot').getWorldPosition(new T.Vector3())
    .add(model.getObjectByName('RightFoot').getWorldPosition(new T.Vector3())).multiplyScalar(.5);
  const vertex = new T.Vector3();
  let lowest = Infinity, highest = -Infinity, radius = 0;
  const meshes = [];
  model.traverse(mesh => { if (mesh.isMesh) meshes.push(mesh); });
  let slice = performance.now();
  for (const mesh of meshes) {
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      if (loan && i % 256 === 0 && performance.now() - slice > 7) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        if (loan.released) return null;
        slice = performance.now();
      }
      mesh.localToWorld(mesh.getVertexPosition(i, vertex));
      lowest = Math.min(lowest, vertex.y);
      highest = Math.max(highest, vertex.y);
      radius = Math.max(radius, Math.hypot(vertex.x - center.x, vertex.z - center.z));
    }
  }
  return {center, lowest, height: highest - lowest, radius};
}

export async function loadLunara(lane, modelUrl, borrowGraphics) {
  const loan = borrowGraphics?.();
  try {
    return await createPortrait(lane, modelUrl, loan);
  } catch (error) {
    loan?.release();
    throw error;
  }
}

async function createPortrait(lane, modelUrl, loan) {
  lane.dataset.status = 'loading';
  lane.dataset.renderer = loan ? 'shared' : 'standalone';
  loan?.mark('puzzelhof-portret-voorbereiden');
  const [model, records] = loan ? [loan.model, loan.records] : await Promise.all([
    loadSource('Lunara-Bewegingen.glb', readModel, modelUrl),
    loadSource('clips.json', response => response.json()),
  ]);
  const planted = createPlantedIdle(model, records);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .05, 40);
  scene.add(new T.HemisphereLight(0xffdbeb, 0x846298, 2));
  for (const [color, intensity, x, y, z] of [[0xffce8f, 2.2, 3, 5, 5], [0xce8aff, 2.4, -4, 3, -2]]) {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const root = new T.Group();
  const stand = new T.Group();
  const mixer = new T.AnimationMixer(model.scene);
  const clips = Object.fromEntries(model.animations.map(clip => [clip.name, mixer.clipAction(clip.name === 'idle' ? planted : clip)]));
  const idle = clips.idle.play();
  let action = idle;
  mixer.update(0);
  model.scene.updateMatrixWorld(true);
  const frame = loan?.framing ?? await measureFraming(model.scene, loan);
  if (loan?.released) return () => {};
  if (loan) loan.framing = frame;
  loan?.mark('puzzelhof-portret-kader-gereed');
  const renderer = loan?.renderer ?? new T.WebGLRenderer({alpha: true, antialias: true});
  renderer.setClearColor(0, 0);
  // Sample the small portrait more finely when the shared context has no MSAA.
  renderer.setPixelRatio(Math.min(loan ? 2 : 1.75, devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.10;
  stand.position.set(-frame.center.x, -frame.lowest, -frame.center.z);
  stand.add(model.scene);
  root.rotation.y = startAngle;
  root.add(stand);
  scene.add(root);
  // Keep the WebGL canvas and its context in their original document.
  const canvas = loan ? document.createElement('canvas') : renderer.domElement;
  const portrait = loan ? canvas.getContext('2d', {alpha:true}) : null;
  if (loan && !portrait) throw new Error('Het gedeelde Lunara-portret kan niet worden weergegeven.');
  if (portrait) portrait.globalCompositeOperation = 'copy';
  const gl = renderer.getContext();
  lane.append(canvas);

  function hitsCharacter(event) {
    const box = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left) * canvas.width / box.width);
    const y = canvas.height - 1 - Math.floor((event.clientY - box.top) * canvas.height / box.height);
    const padding = Math.ceil(2 * renderer.getPixelRatio());
    const left = Math.max(0, x - padding), bottom = Math.max(0, y - padding);
    const width = Math.min(canvas.width, x + padding + 1) - left;
    const height = Math.min(canvas.height, y + padding + 1) - bottom;
    const pixels = new Uint8Array(width * height * 4);
    // Sample only on pointer-down, while this frame is still in the drawing buffer.
    renderer.render(scene, camera);
    gl.readPixels(left, bottom, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] >= 128) return true;
    }
    return false;
  }
  const rotate = rotationInput(lane, hitsCharacter);

  let framed = false;
  function resize() {
    const width = lane.clientWidth, height = lane.clientHeight;
    framed = width > 0 && height > 0;
    if (!framed) return;
    const aspect = width / height;
    const half = Math.max(frame.height * .63, frame.radius * 1.045 / aspect);
    if (loan?.released) return;
    renderer.setSize(width, height, false);
    if (portrait && (canvas.width !== renderer.domElement.width || canvas.height !== renderer.domElement.height)) {
      canvas.width = renderer.domElement.width;
      canvas.height = renderer.domElement.height;
      portrait.globalCompositeOperation = 'copy';
    }
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.position.set(0, half * .72, 5.2);
    camera.lookAt(0, half * .72, 0);
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(lane);
  mixer.addEventListener('finished', event => {
    if (event.action === action) animate('idle');
  });
  function animate(name) {
    const next = clips[name] ?? idle;
    if (next === action) return;
    if (next !== idle) { next.setLoop(T.LoopOnce, 1); next.clampWhenFinished = true; }
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    action.crossFadeTo(next, .22, false);
    action = next;
  }
  let before, portraitFrame;
  let disposed = false;
  function canPaint() {
    return framed && !document.hidden && !loan?.released && !loan?.renderingBlocked() && !gl.isContextLost();
  }
  function paint() {
    renderer.render(scene, camera);
    portrait?.drawImage(renderer.domElement, 0, 0);
    if (lane.dataset.status !== 'ready' && renderer.info.render.triangles > 0) {
      lane.dataset.status = 'ready';
      loan?.mark('puzzelhof-eerste-portretframe', {width:canvas.width,height:canvas.height});
    }
  }
  if(loan)loan.sample=()=>{
    if(!framed||loan.released||gl.isContextLost())return;
    paint();
    return loan.readFrame();
  };
  function tick(now) {
    const delta = before === undefined ? 0 : Math.min(.09, (now - before) / 1000);
    before = now;
    if (!canPaint()) return;
    const dt = Math.max(0, delta);
    root.rotation.y = rotate(root.rotation.y, dt);
    mixer.update(dt);
    paint();
  }
  function drawPortrait(now) {
    if (disposed || loan.released) return;
    portraitFrame = requestAnimationFrame(drawPortrait);
    if(framed&&!document.hidden)loan.onFrame?.(now);
    if (before === undefined || now - before >= 28) tick(now);
  }
  function stop() {
    if (loan) cancelAnimationFrame(portraitFrame);
    else renderer.setAnimationLoop(null);
  }
  function resume() {
    if (disposed || loan?.released) return;
    stop();
    before = undefined;
    resize();
    if (canPaint()) paint();
    if (loan) portraitFrame = requestAnimationFrame(drawPortrait);
    else renderer.setAnimationLoop(tick);
  }
  function contextLost(event) {
    event.preventDefault();
    lane.dataset.status = 'restoring';
    stop();
  }
  renderer.domElement.addEventListener('webglcontextlost', contextLost);
  renderer.domElement.addEventListener('webglcontextrestored', resume);
  document.addEventListener('visibilitychange', () => { before = undefined; });
  window.addEventListener('pageshow', resume);
  function dispose() {
    if(disposed)return;
    disposed=true;
    stop();
    observer.disconnect();
    renderer.domElement.removeEventListener('webglcontextlost', contextLost);
    renderer.domElement.removeEventListener('webglcontextrestored', resume);
    if (loan) {
      mixer.stopAllAction();
      mixer.uncacheRoot(model.scene);
      canvas.width = 1;
      canvas.height = 1;
      loan.release();
    } else {
      renderer.dispose();
      renderer.forceContextLoss();
    }
  }
  window.addEventListener('clashgrid-puzzelhof-opruimen',dispose,{once:true});
  window.addEventListener('pagehide', event => {
    stop();
    if (event.persisted) return;
    dispose();
  });
  resume();
  return animate;
}
