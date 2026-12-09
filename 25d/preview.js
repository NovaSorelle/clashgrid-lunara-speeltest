import {plan,locomotion} from './locomotion.js';
import {placePlatformSigns} from './marks.js';
import * as T from 'three';
import {GLTFLoader} from '/clashgrid-lunara-speeltest/lib/three-addons/loaders/GLTFLoader.js';
import {KTX2Loader} from '/clashgrid-lunara-speeltest/lib/three-addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from '/clashgrid-lunara-speeltest/lib/three-addons/libs/meshopt_decoder.module.js';
import {regalia} from './regalia.js';
import {gardenCamera} from '/clashgrid-lunara-speeltest/lunara/demo/koningsroute/volgcamera.js';
import {LEVEL_ONE_RADIUS,stepSurface} from '/clashgrid-lunara-speeltest/lunara/demo/tread-profile.js';
import {garden} from './garden.js';
import {makeRoyalLandscape} from './royal-landscape.js';
import {puzzleRenderLoan} from '/clashgrid-lunara-speeltest/lib/clashgrid-core/puzzle-render-loan.js';
import {puzzleAdapter} from './isolated-puzzle.js';
import {horizontalCamera} from './horizon-camera.js';
import {visiblePads} from './visible-pads.js';

const BUILD='2026.12.09-hybrid-environment-0.7.2-nova-q';
const MODEL='/clashgrid-lunara-speeltest/lunara/demo/finish/Lunara-Sprint-2026.12.03.2-spel-core.glb';
const root=document.querySelector('#view');
const status=document.querySelector('#status');
const stations=document.querySelector('#stations');
const heading=document.querySelector('h1');
const point=(p)=>new T.Vector3(...p);
async function main(){
  const fetchSector=fetch('./sector/sector.json').then(r=>{if(!r.ok)throw Error('De geproduceerde sector ontbreekt.');return r.json();});
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [sector,model,design]=await Promise.all([fetchSector,loader.loadAsync(MODEL),fetch('./sector/world.json').then(r=>r.json())]);
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  loader.setKTX2Loader(new KTX2Loader().setTranscoderPath('/clashgrid-lunara-speeltest/lib/three-addons/libs/basis/').setWorkerLimit(1).detectSupport(renderer));
  const treeSource=loader.loadAsync('/clashgrid-lunara-speeltest/assets/verfijning/cherry-blossom-tree.glb').catch(()=>null);
  renderer.setPixelRatio(Math.min(1.35,devicePixelRatio));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.97;
  root.prepend(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color('#17271d');
  const camera=new T.PerspectiveCamera(77,1,.05,260);
  function resize(){
    const {clientWidth:w,clientHeight:h}=root;
    renderer.setSize(w,h);
    camera.aspect=w/h;
    camera.clearViewOffset();
    camera.fov=w/h<.87?77:69;
    camera.setViewOffset(w,h,0,-h*.095,w,h);
    camera.updateProjectionMatrix();
  }
  resize();addEventListener('resize',resize);
  const light=new T.DirectionalLight('#fff0d6',2.35);light.position.set(-5,8,7);scene.add(light);
  scene.add(new T.HemisphereLight('#f0efea','#4f4940',1.35));

  const actor=new T.Group(),skin=model?.scene.getObjectByName('Lunara');
  if(model){model.scene.scale.setScalar(sector.actorScale);actor.add(model.scene);}
  scene.add(actor);
  if(!skin?.isSkinnedMesh)throw Error('De goedgekeurde Lunara-skin ontbreekt.');
  const mixer=model?new T.AnimationMixer(model.scene):null;
  const positions=design.levels.map(p=>point(p.position));
  const route=design.routes.map(leg=>new T.CubicBezierCurve3(...leg.control.map(point)));
  const {pads,m,courtyard}=await regalia(renderer,scene,positions,skin);
  const padLod=visiblePads(scene,pads,positions);
  const signs=placePlatformSigns(scene,positions,pads,true,false,true);
  const decor=new T.Group();scene.add(decor);
  const pulse=await garden(decor,m,sector,loader,camera,route[2]);
  const backgrounds=['02 · Omringende tuin','04 · Water'];
  for(const name of backgrounds){const layer=decor.getObjectByName(name);if(layer)scene.add(layer);}
  const realm=makeRoyalLandscape(scene,positions,route,design,m,await treeSource);
  const sectorFor=i=>design.sectors.findIndex(s=>s.id===design.levels[i].sector);
  const layers=()=>{
    const here=sectorFor(selected), next=walking?sectorFor(walking.to):here;
    realm.show(here,next);
  };
  function leg(a,b){
    const c=route[Math.min(a,b)-2];
    if(!c)return new T.LineCurve3(new T.Vector3(0,0,6),positions[0]);
    return a<b?c:new T.CubicBezierCurve3(c.v3,c.v2,c.v1,c.v0);
  }
  const layout={stops:[new T.Vector3(0,0,12),new T.Vector3(0,0,6),...positions],
    tangent:i=>i<4?new T.Vector3(0,0,-1):route[Math.min(Math.floor(i)-2,route.length-1)].getTangentAt(i-2<route.length?0:1),leg,ground:(x,z)=>surface({x,z})};
  const controls=new T.EventDispatcher();controls.target=new T.Vector3();
  const follow=gardenCamera(camera,controls,{clipCamera:()=>null},layout);
  follow.reset(true);
  actor.rotation.y=Math.PI+1.201;
  let selected=0,walking=null,lastFrame,ready=false,worldError=0,elapsed=0;
  const approachForFinale=route.at(-1),centerForFinale=positions.at(-1);
  const finaleAxis=approachForFinale.getTangentAt(1).setY(0).normalize();
  actor.position.copy(positions[0]);actor.position.y+=stepSurface(0);
  function surface(position){
    for(const pad of positions){
      const distance=Math.hypot(pad.x-position.x,pad.z-position.z);
      if(distance<=LEVEL_ONE_RADIUS)return pad.y+stepSurface(distance);
    }
    const x=position.x-centerForFinale.x,z=position.z-centerForFinale.z;
    if(x*x+z*z<6.57**2&&x*finaleAxis.x+z*finaleAxis.z>=-3.63)return centerForFinale.y+.020;
    const q=realm.support.lookup(position.x,position.z);
    return q&&q.route>=2?q.height:.015;
  }
  const ground=(x,z)=>surface({x,z});
  const motion=locomotion(actor,model,skin,mixer,ground,'full');
  let unlocked=0;
  let puzzleGraphics;
  const puzzle=puzzleAdapter({owner:false,async acquire(){
    if(!puzzleGraphics){
      const records=await fetch('/clashgrid-lunara-speeltest/lunara/demo/finish/clips.json').then(r=>{
        if(!r.ok)throw Error('Animatiegegevens voor het Puzzelhof ontbreken.');
        return r.json();
      });
      puzzleGraphics=puzzleRenderLoan({renderer,model,records});
    }
    return ()=>puzzleGraphics.acquire();
  },onResult(level,previous,profile){
    unlocked=profile.unlocked-21;
    updateUi();
    if(profile.unlocked>previous)signs.unlock(profile.unlocked-21,performance.now());
  },onClose(){puzzleGraphics?.close();lastFrame=undefined;updateUi();},onError(message){
    worldError++;status.hidden=false;status.textContent=message;
  }});
  unlocked=puzzle.profile.unlocked-21;
  const last=positions.length-1;
  function startJourney(next,index,curve){
    const gait=plan(curve,actor.rotation.y);
    walking={eyeYaw:Math.atan2(actor.position.x-camera.position.x,actor.position.z-camera.position.z),
      from:selected,to:next,target:index,curve,length:gait.length,seconds:0,duration:gait.duration,
      start:actor.position.clone(),motion:gait};
    layers();updateUi();
  }
  function select(index){
    if(index>unlocked||walking||puzzle.open||!positions[index])return;
    if(index===selected){puzzle.show(design.levels[index]);updateUi();return;}
    const direction=Math.sign(index-selected), next=selected+direction;
    status.hidden=true;
    const curve=leg(selected+2,next+2);
    startJourney(next,index,curve);
  }
  function updateUi(){
    for(const button of stations.querySelectorAll('button')){
      const index=selected+Number(button.dataset.step);
      button.hidden=!positions[index];
      if(!positions[index])continue;
      button.dataset.level=String(21+index);
      button.textContent=button.dataset.step==='0'?'Speel '+(21+index):String(21+index);
      button.disabled=Boolean(walking)||puzzle.open||index>unlocked;
      if(index===selected)button.setAttribute('aria-current','location');else button.removeAttribute('aria-current');
    }
    signs.status(design.levels.map(l=>puzzle.profile.stars[l.level]??0),unlocked);
    heading.textContent=selected===last?design.levels[selected].title:design.sectors[sectorFor(selected)].title;
  }
  stations.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>select(selected+Number(button.dataset.step))));
  function pickPad(event){
    const r=renderer.domElement.getBoundingClientRect();
    const t=signs.pick(2*(event.clientX-r.left)/r.width-1,1-2*(event.clientY-r.top)/r.height,camera);
    if(t!==null)select(t);
  }
  const pierPositions=[[-2.54,6],[2.54,6],[-.34-2.54,-3.16],[-.34+2.54,-3.16],[.52-2.54,-11.3],[.52+2.54,-11.3]];
  const span=new T.Vector3();
  function clipCamera(pivot,eye,result){
    if(sectorFor(selected)>1)return;
    const dx=eye.x-pivot.x,dz=eye.z-pivot.z;
    for(const [x,z] of pierPositions){
      const offsetX=pivot.x-x,offsetZ=pivot.z-z,radius=.55;
      const a=dx*dx+dz*dz,b=offsetX*dx+offsetZ*dz,c=offsetX**2+offsetZ**2-radius**2;
      if(b*b-a*c<0)continue;
      const t=(-b-Math.sqrt(b*b-a*c))/a;
      if(t>0&&t<1&&pivot.y+t*(eye.y-pivot.y)<2.57){
        span.copy(eye).sub(pivot).multiplyScalar(Math.max(.26,t-.035)).add(pivot);
        span.y=eye.y;
        if(span.distanceToSquared(pivot)<result.distanceToSquared(pivot))result.copy(span);
      }
    }
  }
  const orbit=horizontalCamera(renderer.domElement,camera,controls.target,sector.camera,{
    busy:()=>Boolean(walking)||puzzle.open,tap:pickPad,clip:clipCamera});
  layers();
  document.addEventListener('visibilitychange',()=>{lastFrame=undefined;});
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  pads[selected].magic.arrive(0);
  function tick(now){
    if(document.hidden||puzzle.open){lastFrame=undefined;return;}
    const dt=lastFrame===undefined?0:Math.min(.075,(now-lastFrame)/1000);
    lastFrame=now;elapsed+=dt;
    if(walking)walking.seconds=Math.min(walking.duration,walking.seconds+dt);
    motion.tick(dt,walking);
    if(walking){
      const u=walking.seconds/walking.duration;
      if(!walking.left&&actor.position.distanceTo(walking.start)>LEVEL_ONE_RADIUS+.2){
        pads[walking.from].magic.leave(elapsed);walking.left=true;
      }
      if(u===1){
        const target=walking.target;
        selected=walking.to;
        walking=null;
        pads[selected].magic.arrive(elapsed);
        layers();updateUi();
        if(target!==selected)select(target);
      }
    }
    if(walking)pads[walking.to].magic.walk(actor,walking.to,elapsed);
    const trip=walking?{...walking,t:walking.seconds,from:walking.from+2,to:walking.to+2}:null;
    const camStart=performance.now();
    follow.update(dt,actor,trip,selected+2);
    // On a reversal keep the released lens and anchor. Spread its half-orbit over the turn clip.
    if(walking?.motion.reverse&&walking.seconds<walking.motion.turnTime){
      const a=walking.eyeYaw;
      const goal=walking.curve.getTangentAt(0);
      const delta=Math.atan2(goal.x,goal.z)-a;
      const u=walking.seconds/walking.motion.turnTime;
      const orbit=a+Math.atan2(Math.sin(delta),Math.cos(delta))*T.MathUtils.smootherstep(u,0,1);
      const handoff=Math.atan2(actor.position.x-camera.position.x,actor.position.z-camera.position.z)-orbit;
      const yaw=orbit+Math.atan2(Math.sin(handoff),Math.cos(handoff))*T.MathUtils.smootherstep(u,.78,1);
      // A column wrapped in flowers crosses the lens during the orbit. Keep the
      // full historical framing and clear only the immediate foreground.
      const gate=T.MathUtils.smootherstep(u,.08,.32)*(1-T.MathUtils.smootherstep(u,.67,.91));
      camera.near=.05+1.66*gate;camera.updateProjectionMatrix();
      const x=Math.sin(yaw),z=Math.cos(yaw);
      camera.position.x=actor.position.x-x*3.43;camera.position.z=actor.position.z-z*3.43;
      controls.target.x=actor.position.x+x*.55;controls.target.z=actor.position.z+z*.55;
      camera.lookAt(controls.target);
    }else if(camera.near!==.05){camera.near=.05;camera.updateProjectionMatrix();}
    orbit.apply(dt,actor.position,walking);
    camera.updateMatrixWorld();
    realm.update(elapsed,camera,actor.position,walking?positions[walking.to]:null);
    padLod.update(camera,actor.position,selected,walking?.to,unlocked);
    // Keep the historical living garden local. Its distant skyline is separate and permanent.
    decor.visible=actor.position.x<17.5;
    motion.stats.cameraMs+=performance.now()-camStart;
    signs.update(now,reducedMotion.matches,selected,true);
    pads.forEach(({glow},i)=>{
      if(!pads[i].g.visible)return;
      glow.color.set(i<=unlocked?'#e5a944':'#9975be');
      glow.emissive.copy(glow.color);
      glow.emissiveIntensity=i===selected?.64:i<=unlocked?.22:.04;
    });
    pulse(elapsed);realm.tick(elapsed);
    pads.forEach(p=>{if(p.g.visible)p.magic.update(elapsed,reducedMotion.matches);});
    renderer.render(scene,camera);
    if(!ready){ready=true;root.dataset.ready='true';status.hidden=true;updateUi();}
  }
  root.dataset.build=BUILD;
  renderer.setAnimationLoop(tick);
}

main().catch(error=>{
  document.querySelector('#status').textContent=error.message;
  console.error(error);
});
