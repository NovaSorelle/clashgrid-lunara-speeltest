import * as T from 'three';
import {GLTFLoader} from '/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/loaders/GLTFLoader.js';
import {OrbitControls} from '/clashgrid-lunara-speeltest/lunara-demo/lunara/character/vendor/OrbitControls.js';
import {demoClips} from '/clashgrid-lunara-speeltest/lunara-demo/lunara/character/demo-clips.js';
import {demoSequence} from '/clashgrid-lunara-speeltest/lunara-demo/lunara/character/demo-route.js';
import {floor, fountainPathHeight, layout, stops as classicStops, leg as classicLeg, makeScenes} from './garden.js';
import {LEVEL_ONE_RADIUS,stepSurface} from '../demo/tread-profile.js';
import {jewels,makeJewel,jewelImages,studioEnvironment} from './jewels.js';
import {puzzle} from './board.js';

const $=id=>document.getElementById(id);
const target=new T.Vector3(), projection=new T.Vector3(), reference=new T.Vector3();
const settings=new URLSearchParams({indirect:'0','bron-tuin':'1',texturen:'webp'});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const progressKey='clashgrid-lunara-maantuinen-v1';
const demoPhase=phase=>window.parent.postMessage({type:'lunara-testdemo',phase},location.origin);
function response(url,type='json'){
  return fetch(url).then(reply=>{if(!reply.ok)throw Error('Bestand ontbreekt: '+url);return reply[type]();});
}
function retrieve(){
  try{
    const data=JSON.parse(window.lunaraDemoStorage.getItem(progressKey));
    if(Array.isArray(data)&&data.length===5&&data.every(x=>Number.isInteger(x)&&x>=0&&x<=3))return data;
  }catch{}
  return [0,0,0,0,0];
}
function actor(model, records, releasedSprint=false){
  const root=new T.Group();
  const clips=releasedSprint?model.animations:demoClips(model,records,true),mixer=new T.AnimationMixer(model.scene);
  const actions=new Map(clips.map(clip=>{
    const action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.play();action.paused=true;action.enabled=false;
    return [clip.name,action];
  }));
  model.scene.traverse(obj=>{if(obj.isSkinnedMesh)obj.frustumCulled=false;});
  const display=new T.Group();display.scale.setScalar(.45);display.add(model.scene);root.add(display);
  return {root, display, sample(parts){
    for(const action of actions.values())action.enabled=false;
    for(const {key,f,w} of parts){
      const action=actions.get(key);
      action.enabled=true;action.weight=w;action.time=T.MathUtils.clamp(f/30,0,action.getClip().duration);
    }
    mixer.update(0);
  }, duration(key){return actions.get(key).getClip().duration*30;}};
}

async function main(){
  const worldConfig=document.body.dataset.worldCore;
  const profiledTravel=document.body.hasAttribute('data-travel-profiles');
  const waterPalace=document.body.hasAttribute('data-waterpaleis');
  const grounded=document.body.hasAttribute('data-oeverplaatsing');
  const mobileRender=document.body.hasAttribute('data-mobiele-renderer');
  const stableRender=document.body.hasAttribute('data-stabiele-renderer');
  const sharedPuzzle=document.body.hasAttribute('data-gedeeld-puzzelbeeld');
  const coreRecovery=document.body.hasAttribute('data-renderherstel');
  const worldBudget=document.body.hasAttribute('data-wereldbudget')?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/world-performance.js'))
    .worldPerformanceBudget({triangles:[250000,400000,600000]}):null;
  const phoneTrial=document.body.hasAttribute('data-iphone-eindproef');
  const stabilization=document.body.hasAttribute('data-mobiele-stabilisatie');
  const tuneStartup=stabilization&&settings.get('opwarming')!=='0';
  const startup={};
  if(stabilization)startup.runtimeMs=performance.now();
  const engineering=document.body.hasAttribute('data-core-engineering');
  if(engineering)performance.setResourceTimingBufferSize(2000);
  const optimizeWorld=Boolean(worldBudget&&settings.get('wereldgeometrie')!=='bron');
  if(optimizeWorld){
    document.body.dataset.ruimtelijkeWereld=String([4,6,9].includes(Number(settings.get('chunks')))?Number(settings.get('chunks')):9);
    if(settings.get('wereldgeometrie')!=='ruimte')document.body.dataset.procedureleWereld='1';
  }
  const developerEntry=false;
  const journal=stableRender?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/render-journal.js')).renderJournal(
    document.querySelector('[name=clashgrid-build]')?.content,developerEntry):null;
  const core=worldConfig?await (await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/template.js')).connectWorld(worldConfig,
    {environmentUrl:document.body.dataset.environment}):null;
  journal?.mark('wereldconfiguratie-gereed');
  const integrated=document.body.hasAttribute('data-lunara-route');
  const terraces=document.body.hasAttribute('data-tuinpoort-terrassen');
  const orbitLimit=document.body.hasAttribute('data-maanpoort-arena')?20:19;
  const tuinHerbouw=terraces||document.body.hasAttribute('data-tuinpoort-herbouw');
  const moonEdition=integrated&&document.body.hasAttribute('data-maanpoort');
  const fountainEdition=moonEdition&&document.body.hasAttribute('data-maanfontein');
  const regional=document.body.hasAttribute('data-tuinroute');
  const landscaped=document.body.hasAttribute('data-koningsroute');
  const fixedFollow=landscaped&&document.body.hasAttribute('data-vaste-volgcamera');
  const referenceFraming=fixedFollow&&document.body.hasAttribute('data-volgkader-referentie');
  const eagerRun=referenceFraming&&document.body.hasAttribute('data-lunara-renroute');
  const qualityBuild=eagerRun&&document.body.hasAttribute('data-tuinpoort-kwaliteit');
  const [cameraKit,gaitKit,curves]=landscaped?await Promise.all([
    fixedFollow?import('../demo/koningsroute/volgcamera.js'):import('../demo/koningsroute/camera.js'),
    import('../demo/koningsroute/passen.js'),
    fixedFollow?import('../demo/koningsroute/wandelbochten.js'):null,
  ]):[];
  const [districtLayout,atlas,landscaping]=regional ? await Promise.all([terraces?import('../demo/tuinroute/terrasroute.js'):import('../demo/tuinroute/pad.js'),
    import('../demo/tuinroute/catalogus.js'),import('../demo/tuinroute/hoven.js')]) : [];
  const stops=districtLayout?.stops??classicStops,leg=districtLayout?.leg??classicLeg;
  const followLeg=(from,to)=>curves?.smoothLeg(leg(from,to))??leg(from,to);
  const measured=false;
  const [route,panel,audio,signsModule,stairsModule,worldSettings]=integrated ? await Promise.all([
    import('../demo/route.js'),import('../demo/preparation.js'),
    import('../puzzelhof/booster-feedback.js'),import('../demo/platform-signs.js'),
    import('../demo/stair-walk.js'),import('../demo/world-settings.js'),
  ]) : [];
  const feedback=audio?.createBoosterFeedback({interfaceOnly:true});
  if(terraces)feedback?.prepareAudio();
  const presentation=core?.presentation(feedback);
  worldSettings?.connectWorldSettings(feedback);
  const preparation=core?core.preparation(feedback):panel?.createPreparation(feedback);
  const saved=route?.readRoute();
  const royal=integrated||location.pathname.startsWith('/clashgrid-lunara-speeltest/lunara-demo/lunara/v2/') ? await import('../v2/royal.js') : null;
  const fittedTitle=moonEdition&&document.body.hasAttribute('data-poorttitel');
  const theme=integrated ? {...royal, terraces, region:districtLayout,
    decorate: options=>royal.decorate({...options,integrated:true,moonEdition,fittedTitle,fountainEdition,
      siteLayout:terraces?districtLayout:null,extendGarden:landscaping?.buildDistrict})} : royal;
  const view=$('view'), screen=view.parentElement;
  const compatibility=mobileRender?await core.createRenderer({
    developer:route.developerProfile,requested:settings.get('renderprofiel'),
    mobile:innerWidth<740||matchMedia('(pointer:coarse)').matches,probeRoot:'./fontein/lichtprobes/',
    live:stableRender,journal,recover:coreRecovery,
    mobileAssets:coreRecovery&&innerWidth<740&&settings.get('assetbudget')!=='basis',
  }):null;
  journal?.mark('renderer-gereed',{profile:compatibility.id});
  if(stabilization)startup.rendererMs=performance.now();
  if(compatibility)compatibility.deferWater=(saved?.station??0)<16;
  const renderer=compatibility?.renderer??new T.WebGLRenderer({antialias:true,alpha:true});
  const recovery=compatibility?.recovery;
  renderer.setClearColor(0,0);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  if(moonEdition)renderer.toneMappingExposure=.92;
  renderer.setPixelRatio(Math.min(integrated&&innerWidth<740?1.18:1.5,devicePixelRatio));
  compatibility?.applyScale();
  if(recovery){
    const message=document.createElement('p');
    message.className='cg-render-recovery';message.hidden=true;message.setAttribute('role','status');
    document.body.append(message);
    recovery.onState((state,text)=>{message.hidden=state==='ready';message.textContent=text;});
  }else if(compatibility){
    renderer.domElement.addEventListener('webglcontextlost',()=>{
      $('loading').textContent='De 3D-weergave is tijdelijk onderbroken. Herstel wordt geprobeerd…';
      $('loading').hidden=false;
    });
    renderer.domElement.addEventListener('webglcontextrestored',()=>{
      if(screen.dataset.ready==='true')$('loading').hidden=true;
    });
  }
  if(integrated){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;}
  view.append(renderer.domElement);
  if(grounded&&!compatibility?.deferWater){
    performance.mark('maanfontein-voorladen');
    import('../demo/fontein/wereldkandidaten-v3.js').then(module=>module.prepareMoonProduction(renderer)).catch(()=>{});
  }
  const env=compatibility?await compatibility.probe('studio'):studioEnvironment(renderer).texture;
  const source='/clashgrid-lunara-speeltest/lunara-demo/lunara/character/';
  const modelFile=core?.world.motion.model??source+'Lunara-Bewegingen.glb';
  const modelSource=integrated?(async()=>{
    if(compatibility&&modelFile.endsWith('/Lunara-Sprint-2026.12.03.2.glb')&&await compatibility.supportsWebP){
      try{return await route.keepRouteModel(modelFile.replace(/\.glb$/,compatibility.mobileAssets?'-spel-recovery.glb':stableRender?'-spel-stream.glb':'-spel-mobiel.glb'));}
      catch(error){compatibility.note('textuur/GLB',error.message);}
    }
    return route.keepRouteModel(modelFile);
  })():Promise.resolve(modelFile);
  const loader=new GLTFLoader();
  if(compatibility){
    const {MeshoptDecoder}=await import('/clashgrid-lunara-speeltest/lunara-demo/lib/three-addons/libs/meshopt_decoder.module.js');
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  const [levels,records,model,scenes,modelUrl]=await Promise.all([
    regional?atlas.levels:response(integrated?'/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/levels.json':'/clashgrid-lunara-speeltest/lunara-demo/worlds/astra-campaign.json').then(async data=>
      fountainEdition?(await import('../demo/fontein/campagne.js')).fountainLevels(data.levels):data.levels),
    core?.records??response(source+'clips.json'),
    modelSource.then(async url=>{
      if(compatibility?.texturePilot){
        const preferred=modelFile.replace(/\.glb$/,compatibility.mobileAssets?(engineering?'-spel-core.glb':'-spel-recovery.glb'):'-spel-stream.glb');
        if(preferred!==modelFile&&await compatibility.supportsWebP){
          try{return await compatibility.texturePilot.load(loader,preferred);}
          catch(error){compatibility.note('textuur/GLB',error.message);}
        }
        return compatibility.texturePilot.load(loader,modelFile);
      }
      if(!integrated)return loader.loadAsync(url);
      try{
        const reply=await fetch(url);
        return await loader.parseAsync(await reply.arrayBuffer(),source);
      }finally{
        if(sharedPuzzle)URL.revokeObjectURL(url);
      }
    }).then(model=>{demoPhase(1);return model;}),
    makeScenes(renderer,env,theme,integrated,moonEdition,fountainEdition),
    modelSource,
  ]);
  if(grounded)performance.mark('speelscène-gebouwd');
  if(stabilization)startup.sceneLoadedMs=performance.now();
  journal?.mark('speelscène-opgebouwd');
  const {world,court,platforms}=scenes;
  const puzzleGraphics=sharedPuzzle?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/puzzle-render-loan.js')).puzzleRenderLoan({renderer,model,records,journal,recovery}):null;
  const names=regional||fountainEdition?levels.map(p=>p.name):layout.names;
  if(districtLayout?.arena)names[19]='De Maanpoort';
  const signFactory=core?.signs??signsModule?.placePlatformSigns;
  const signs=signFactory?.(world,stops,platforms,moonEdition,fountainEdition,regional);
  const images=theme?.spriteURLs ?? jewelImages(renderer,env);
  const jewelDefs=theme?jewels.map((def,i)=>({...def,name:theme.jewelNames[i]})):jewels;
  const lunara=actor(model,records,Boolean(core));
  demoPhase(2);
  const {root,display}=lunara;
  world.add(root);
  compatibility?.prepareScene(world);
  compatibility?.prepareScene(court);
  const diagnostics=null;
  const pathMagic=core?.path({world,ground:districtLayout.ground});
  const staircase=stairsModule?.stairWalk(lunara,model.scene,stops[0],records.find(record=>record.id==='walk'));
  function waterWalkHeight(x,z){
    for(let i=0;i<2;i++){
      const center=stops[i],r=Math.hypot(x-center.x,z-center.z);
      if(r<=LEVEL_ONE_RADIUS)return center.y+stepSurface(r);
    }
    return fountainPathHeight(x,z)+.027;
  }
  const gardenStairs=regional?stairsModule.stairWalk(lunara,model.scene,stops[0],records.find(r=>r.id==='walk'),districtLayout.ground):null;
  const waterStairs=fountainEdition?stairsModule.stairWalk(lunara,model.scene,stops[1],records.find(r=>r.id==='walk'),waterWalkHeight):null;
  const bootMesh=measured||moonEdition?model.scene.getObjectByName('Lunara'):null;
  let magic,secondMagic,bloom,prepareView,bloomFactory;
  const gardenLights=[];
  const terraceBounceLights=[];
  let gateShow,areaIndex;
  if(moonEdition){
    const [light,post]=await Promise.all([import('../demo/maanpoort/platformlicht.js'),import('../demo/maanpoort/bloom.js')]);
    const levelLight=core?.platform??light.platformMagic;
    magic=levelLight(platforms[0],signs.numeralFace,bootMesh,stops[0]);
    if(fountainEdition)secondMagic=light.platformMagic(platforms[1],signs.secondFace,bootMesh,stops[1],1);
    if(terraces)for(const {g:pad} of platforms.slice(0,2)){
      for(const light of pad.children.filter(object=>object.isPointLight)){
        // The pad can leave the draw list without changing the world's shader light count.
        world.attach(light);
        terraceBounceLights.push({pad,light});
      }
    }
    if(regional)for(let i=1;i<platforms.length;i++){
      gardenLights[i]=levelLight(platforms[i],scenes.district.faces[i],bootMesh,stops[i],i,false);
    }
    if(core?.world.transition&&scenes.district.lighting){
      const lighting=scenes.district.lighting;
      gateShow=core.gate({world,gate:lighting.gate,lighting,platform:gardenLights[19],ground:districtLayout.ground});
      if(route.developerProfile){
        const replay=document.createElement('button');
        replay.type='button';replay.id='ceremonie-test';replay.textContent='Bekijk de testceremonie';
        replay.hidden=true;
        const dialog=$('world-settings');
        dialog.querySelector('form button').before(replay);
        dialog.addEventListener('close',()=>{replay.hidden=station!==19;});
        $('world-settings-open').addEventListener('click',()=>{replay.hidden=station!==19;});
        replay.onclick=()=>{
          presentation.unlock();
          dialog.close();
          beginCeremony(true);
        };
      }
    }
    bloom=(!compatibility||compatibility.bloom)?post.gardenBloom(renderer,regional):null;
    bloomFactory=()=>post.gardenBloom(renderer,regional);
    prepareView=post.prepareGardenView;
    if(measured)screen.lightTrace=[];
  }
  const soleSamples=[[49389,40446,32944,22372,7925],[32370,7002,6742,37363,21695]];
  const tracePoint=new T.Vector3();
  const stepPoint=new T.Vector3(),stepSample={gap:0,x:0,z:0};
  const environment=core?.environment?await core.environment({scene:world,feedback,legacySky:scenes.legacySky,
    art:scenes.district.environmentArt,origin:districtLayout.finishSite(waterPalace?17.95:15.7),groundSample:bootMesh?.isSkinnedMesh?index=>{
      stepSample.gap=Infinity;
      for(const vertex of soleSamples[index]){
        bootMesh.getVertexPosition(vertex,stepPoint);bootMesh.localToWorld(stepPoint);
        const gap=stepPoint.y-districtLayout.ground(stepPoint.x,stepPoint.z);
        if(gap<stepSample.gap)Object.assign(stepSample,{gap,x:stepPoint.x,z:stepPoint.z});
      }
      return stepSample;
    }:null}):null;
  const benchmark=null;
  const regionArt=scenes.district?.environmentArt;
  let placement=regionArt?.placement;
  const visibility=optimizeWorld?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/spatial-instances.js')).spatialInstances:
    grounded?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/instance-visibility.js')).instanceVisibility:null;
  const foliageDetail=engineering?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/garden-cards.js')).gardenCards(world):null;
  let gardenDetail,gardenTrialScale=1;
  if(engineering){
    const kit=await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/garden-lod.js');
    if(measured&&developerEntry&&settings.has('bak-tuin'))screen.bakeGarden=()=>kit.gardenSources(world);
    else if(!settings.has('bron-tuin'))try{gardenDetail=await kit.gardenLod(world,'/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/finish/tuin-lod.bin.gz');}
    catch(error){compatibility.note('tuin-LOD',error.message);}
  }
  if(engineering&&settings.get('indirect')!=='0'&&!settings.has('bak-tuin')&&renderer.extensions.has('WEBGL_multi_draw')){
    compatibility.report.indirectGarden=(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/indirect-garden.js')).indirectGarden(world,gardenDetail,settings.has('bladzones')?30:0);
  }
  const composeVisibility=()=>visibility?.(world,Number(document.body.dataset.ruimtelijkeWereld)||6,stabilization);
  const lodFactory=stableRender?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/scene-lod.js')).sceneLod:null;
  const lodSettings={tiered:compatibility?.mobileAssets};
  let sceneDetail=lodFactory?.(world,lodSettings);
  let lodScale=1,calibratedProfile,sourceProfile;
  function geometryProfile(){
    if(lodScale===1)return compatibility.profile;
    if(!calibratedProfile||sourceProfile!==compatibility.profile){
      sourceProfile=compatibility.profile;
      calibratedProfile={...sourceProfile,lod:sourceProfile.lod.map(value=>value*lodScale)};
    }
    return calibratedProfile;
  }
  let compact=composeVisibility(),placementToggle,arrivalOnLoad,waterPending;
  let preparedLeg;
  function prepareWaterArea(){
    if(!regionArt?.ensure)return Promise.resolve();
    if(!waterPending){
      journal?.mark('gebied-voorladen',{area:'maanfontein'});
      waterPending=regionArt.ensure().then(area=>{
      placement=area.placement;manualView?.refresh();
      if(placementToggle)placement?.show(placementToggle.checked);
      compatibility.prepareScene(world);
      compact?.update(camera,false,performance.now());
      sceneDetail?.detach();sceneDetail=lodFactory?.(world,lodSettings);
      compact=composeVisibility();
      renderer.shadowMap.needsUpdate=true;
      performance.mark('maanfontein-voorlading-klaar');
      journal?.mark('gebied-gereed',{area:'maanfontein'});
      }).catch(error=>{waterPending=null;compatibility.note('gebied laden',error.message);throw error;});
    }
    return waterPending;
  }
  if((placement||regionArt?.ensure)&&route.developerProfile){
    const form=$('world-settings').querySelector('form'),label=document.createElement('label');
    const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=settings.has('plaatsing');
    label.append(checkbox,' Plaatsingscontrole · rood vraagt aandacht');form.querySelector('button').before(label);
    checkbox.addEventListener('change',()=>placement?.show(checkbox.checked));
    placementToggle=checkbox;
    placement?.show(checkbox.checked);
  }
  const measuredDraws=new Map(), measuredMeshes=[];
  if(measured)world.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const before=mesh.onBeforeRender;
    mesh.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
      before.call(this,renderer,scene,camera,geometry,material,group);
      const label=stableRender?(this.userData.geometryAsset||this.name||material.name||geometry.type):this.name||material.name||geometry.type;
      const calls=measuredDraws.get(label)??{calls:0,triangles:0};
      calls.calls++;
      calls.triangles+=Math.floor((group?.count??geometry.index?.count??geometry.attributes.position.count)/3)*(this.isInstancedMesh?this.count:1);
      if(stableRender){
        calls.file=this.userData.geometrySource??null;
        if(this.castShadow)calls.shadowCasterCalls=(calls.shadowCasterCalls??0)+1;
      }
      measuredDraws.set(label,calls);
    };
    measuredMeshes.push([mesh,before]);
  });
  const camera=new T.PerspectiveCamera(39,1,.05,110);
  const manualView=engineering?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/manual-camera-clearance.js')).manualCameraClearance(world,phoneTrial?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/static-surface-query.js')).staticSurfaceQuery():undefined):null;
  let waterShot;
  function showWaterShot(){
    if(typeof waterShot==='function'){waterShot();return;}
    const [eye,aim,fov]=waterShot;
    const eyePoint=districtLayout.finishSite(eye[0],eye[1]),aimPoint=districtLayout.finishSite(aim[0],aim[1]);
    eyePoint.y+=eye[2];aimPoint.y+=aim[2];
    camera.clearViewOffset();camera.fov=fov;camera.zoom=1;camera.position.copy(eyePoint);
    camera.lookAt(aimPoint);camera.updateProjectionMatrix();
  }
  const shadowLight=grounded?world.children.find(child=>child.isDirectionalLight):null;
  function applyRenderProfile(profile){
    if(compatibility.bloom){if(!bloom)bloom=bloomFactory?.();}
    else if(bloom){bloom.dispose();bloom=null;}
    const shadow=shadowLight?.shadow;
    if(shadow&&shadow.mapSize.x!==profile.shadow){
      shadow.map?.dispose();shadow.map=null;
      shadow.mapSize.set(profile.shadow,profile.shadow);shadow.needsUpdate=true;
      renderer.shadowMap.needsUpdate=true;
    }
  }
  if(stableRender){
    applyRenderProfile(compatibility.profile);
    compatibility.onProfile(applyRenderProfile);
    window.addEventListener('pagehide',event=>{
      if(event.persisted)return;
      puzzleGraphics?.close();
      bloom?.dispose();sceneDetail?.dispose();shadowLight?.shadow?.map?.dispose();renderer.dispose();
    });
  }
  const lastShadow=new T.Vector3(Infinity,Infinity,Infinity);
  if(measured&&landscaped){
    if(settings.has('volumetest')&&route.developerProfile)screen.auditScene={world,platforms,layout:districtLayout,actor:root,
      district:scenes.district,leg:followLeg,camera};
    screen.routeSafety=scenes.district.safety;
    screen.sightProbe=(x=0,y=0)=>{
      const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x,y),camera);ray.far=core?65:9;
      const seen=new Set(),hits=[];
      for(const h of ray.intersectObjects(world.children,true)){
        const o=h.object;if(seen.has(o)||o.isSprite)continue;seen.add(o);
        hits.push({mesh:o.name,material:o.material.name,parent:o.parent.name,geo:o.geometry.type,instance:h.instanceId,p:h.point.toArray(),d:h.distance});
        if(hits.length===5)break;
      }
      return hits;
    };
  }
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.dampingFactor=.085;controls.maxPolarAngle=Math.PI*.48;controls.minDistance=2.3;controls.maxDistance=51;
  const cameraFactory=core?.camera??cameraKit?.gardenCamera;
  const tracking=cameraFactory?.(camera,controls,scenes.district,districtLayout,followLeg);
  controls.addEventListener('start',()=>{if(mode==='world'&&!followLocked()){if(tracking){tracking.inspect();hero=false;}follow=false;cameraLabel();}});
  const progress=saved?.stars??retrieve();
  const finale=districtLayout?.finale?districtLayout.encounter:null;
  const protectedFollow=Boolean(finale&&fixedFollow);
  const followLocked=()=>protectedFollow&&Boolean(trip||hold);
  const arena=scenes.district?.arena;
  const cleared=()=>!finale||window.lunaraDemoStorage.getItem('clashgrid-maanpoort-overwinning')===finale.id;
  const anchorFrame=finale&&route.developerProfile?settings.get('anker'):null;
  const gateKey='clashgrid-maanpoort-poortscène';
  const gateCheckpoint=()=>window.lunaraDemoStorage.getItem(gateKey);
  let hold=null,resuming=null,encounter,cinematic,cinematicAudio,encounterParts,gateParts,ambience;
  let restartCrossing=false;
  if(finale){
    const kit=await import('../demo/tuinroute/guardian-encounter.js');
    const key='clashgrid-maanpoort-ontmoeting';
    const profile={encounters:{[finale.id]:window.lunaraDemoStorage.getItem(key)}};
    encounter=kit.createEncounter(profile,finale,{owner:Boolean(anchorFrame),save:()=>window.lunaraDemoStorage.setItem(key,profile.encounters[finale.id])});
    const curve=followLeg(18,19),fraction=finale.trigger.fraction;
    encounterParts=[[0,fraction],[fraction,1]].map(([a,b])=>new T.CatmullRomCurve3(
      Array.from({length:41},(_,i)=>curve.getPointAt(a+(b-a)*i/40))));
    const effects=await import('../demo/tuinroute/maanlicht.js');
    ambience=effects.revelationSound(feedback);
    const exit=districtLayout.leg(19,20);
    const gateDepth=8.84;
    let min=0,max=.6;
    for(let i=0;i<20;i++){
      const u=(min+max)*.5;
      if(districtLayout.approachDepth(exit.getPointAt(u))<gateDepth)min=u;
      else max=u;
    }
    const split=(min+max)*.5;
    gateParts=[[0,split],[split,1]].map(([a,b])=>new T.CatmullRomCurve3(
      Array.from({length:61},(_,i)=>exit.getPointAt(a+(b-a)*i/60))));
    let status;
    const mark=event=>{
      screen.dataset.encounter=event;
      if(event==='cinematic-einde')arena.showGuardian(!cleared());
    };
    cinematicAudio=kit.arrivalAudio(finale.audio);
    cinematic=kit.cinematicOverlay(screen,settings.has('mediafout')?{...finale,video:'/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/tuinroute/ontbreekt.mp4'}:finale,{
      finish(result){
        encounter.continue();cinematicAudio.stop();
        screen.dataset.introResult=JSON.stringify(result);
        const continueRoute=hold?.continueRoute;hold=null;
        arena.showGuardian(!cleared());
        if(cleared()&&gateCheckpoint())arena.setOpen(true,true);
        if(continueRoute){resuming=encounterParts[1];travel(19,true);}
        else showStates();
      },
      report:mark
    });
    $('gate-skip').onclick=()=>{if(hold?.gate)completeGate(true);};
    $('arrival-skip').addEventListener('click',()=>{
      if(!hold?.forming)return;
      hold.forming=false;
      cinematic.start({skipImmediately:true});
    });
    screen.updateEncounter=dt=>{
      if(!hold||anchorFrame)return;
      hold.elapsed+=dt;
      if(hold.gate){
        if(!hold.willOpen){
          if(hold.elapsed<.68)return;
          hold.willOpen=true;
          screen.dataset.gatePhase='opening';
          arena.setOpen(true);ambience.open();
          feedback.cue('garden','contact');
          presentation?.celebrate();
        }
        if(arena.opened&&hold.elapsed>=1.94)completeGate(false);
        return;
      }
      if(hold.elapsed>=finale.trigger.settleSeconds&&encounter.play()){
        hold.forming=true;
        screen.classList.add('cinematic');
        $('arrival-passage').hidden=false;
        $('arrival-skip').hidden=false;
        screen.dataset.encounter='maanlicht-vormt-hert';
        ambience.spawn();
      }
      if(hold.forming){
        const p=Math.min(1,(hold.elapsed-finale.trigger.settleSeconds)/finale.spawnSeconds);
        arena.spawnGuardian(reduced||feedback.options.reduced?1:p);
        if(p<1&&!(reduced||feedback.options.reduced))return;
        hold.forming=false;
        arena.guardianPose(0,1,0);
        cinematic.start();
      }
      status=cinematic.update(dt);
      if(status.stage==='video'&&!status.buffering)cinematicAudio.play(status.seconds);
    };
  }
  let unlocked=Math.min(stops.length-1,Math.max(progress.findLastIndex(x=>x>0)+1,saved?.globalUnlocked??0));
  // The platform is an in-session position. Stored progress survives a fresh
  // world opening, while the entrance-to-platform walk always starts anew.
  let mode='world',follow=false,station=0,trip=null,arrival=0,idle=0,time=0,reaction='idle',reactionFrame=0,sample=false;
  const entry=terraces?new T.Vector3(stops[0].x,districtLayout.ground(stops[0].x,stops[0].z+2.55),stops[0].z+2.55):
    integrated?new T.Vector3(stops[0].x-.40,floor(0,10.13),10.13):null;
  const firstTerrace=terraces&&(!saved.arrived||settings.get('level')==='1');
  let entrance=integrated&&!firstTerrace&&!((fountainEdition||regional)&&saved.arrived), opening=false, preparing=false, routeFlow, pendingUnlock;
  if((fountainEdition||regional)&&!entrance&&!firstTerrace)station=saved.station;
  presentation?.select(station,false);
  areaIndex=station>=20?20:19;
  if((regional||fountainEdition)&&!entrance)(regional&&station>0?gardenLights[station]:station===0?magic:station===1?secondMagic:null)?.rest(performance.now()/1000);
  if((regional||fountainEdition)&&station>0)follow=true;
  let hero=Boolean(theme)&&station===0;
  if(fixedFollow&&!entrance){hero=false;follow=true;}
  let reveal=fountainEdition&&!entrance&&station===0&&progress[0]>0&&!progress[1];
  if(reveal){hero=false;follow=true;}
  let heading=entrance?2.99:.18, cameraDirty=true, oldWidth=0,oldHeight=0,chosen=0;
  const jewelScene=new T.Scene();jewelScene.environment=env;
  jewelScene.add(new T.HemisphereLight(0xffebeb,0x9665aa,3.1));
  const key=new T.DirectionalLight(0xffedc9,3.8);key.position.set(-2,4,4);jewelScene.add(key);
  const jewelCamera=new T.PerspectiveCamera(34,1,.1,18);jewelCamera.position.set(0,0,4.6);
  const jewelMeshes=theme?[]:jewels.map(makeJewel);
  if(jewelMeshes.length)jewelScene.add(...jewelMeshes);
  const board=!integrated&&puzzle(images,(i,moves,initial)=>{
    const mark=moves/initial>=.35?3:moves/initial>=.15?2:1;
    progress[i]=Math.max(progress[i],mark);
    unlocked=Math.max(unlocked,Math.min(stops.length-1,i+1));
    try {window.lunaraDemoStorage.setItem(progressKey,JSON.stringify(progress));}catch{}
    showStates();
  },(key)=>{reaction=key;reactionFrame=0;},jewelDefs);

  function button(text,classes=''){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.className=classes;return b;
  }
  const sourceButtons=names.map((name,i)=>{
    const nav=button(i+1);
    nav.dataset.level=String(i+1);
    nav.onclick=event=>travel(i,integrated,event);
    $('stations').append(nav);
    if(integrated)return {nav};
    const marker=button(i+1,'marker');
    marker.dataset.level=String(i+1);
    marker.onclick=()=>travel(i);
    $('markers').append(marker);
    return {marker,nav};
  });
  let tuinOrbit;
  const usesTuinOrbit=()=>tuinHerbouw&&tracking?.active&&(
    station<orbitLimit&&(!trip||trip.to<orbitLimit)||protectedFollow&&!trip);
  if(integrated){
    const canvas=renderer.domElement;
    let press;
    const hitAt=event=>{
      const box=canvas.getBoundingClientRect();
      return signs.pick(2*(event.clientX-box.left)/box.width-1,1-2*(event.clientY-box.top)/box.height,camera);
    };
    const canPick=()=>mode==='world'&&!hold&&!trip&&!opening&&!preparing;
    if(tuinHerbouw){
      const {horizontalCamera}=await import('../demo/tuinroute/horizontale-orbit.js');
      tuinOrbit=horizontalCamera(canvas,camera,controls.target,{height:2.12},{
        busy:()=>!canPick()||!usesTuinOrbit(),
        tap(event){
          const index=hitAt(event);
          if(index!==null&&allowed(index))travel(index,true);
        },
        clip(focus,eye,out){
          const aim=focus.clone();aim.y+=.88;
          scenes.district.clipCamera(aim,out);
        }
      });
    }
    canvas.addEventListener('pointerdown',event=>{
      if(!usesTuinOrbit()&&event.isPrimary&&event.button===0&&canPick())press={id:event.pointerId,x:event.clientX,y:event.clientY};
    });
    canvas.addEventListener('pointermove',event=>{
      if(event.pointerId===press?.id&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>8)press=null;
      if(event.pointerType==='mouse'&&!event.buttons){
        const index=canPick()?hitAt(event):null;
        canvas.classList.toggle('platform-selectable',index!==null&&allowed(index));
      }
    });
    canvas.addEventListener('pointerup',event=>{
      if(event.pointerId!==press?.id)return;
      const tapped=Math.hypot(event.clientX-press.x,event.clientY-press.y)<=8;
      press=null;
      if(tapped&&canPick()){
        const index=hitAt(event);
        if(index!==null&&allowed(index))travel(index,true);
      }
    });
    for(const name of ['pointercancel','pointerleave'])canvas.addEventListener(name,()=>{press=null;});
  }
  if(!integrated)for(const [i,def] of jewelDefs.entries()){
    const item=button('');
    item.setAttribute('aria-label',def.name+(theme?' bekijken':' in 3D bekijken'));
    const icon=new Image();icon.src=images[i];icon.alt='';
    item.append(icon,theme?.jewelLabels[i]??def.name);
    item.onclick=()=>{
      if(trip)return;
      const alreadySelected=mode==='jewel'&&i===chosen;
      chosen=i;setMode(alreadySelected?'world':'jewel');
    };
    $('collection').append(item);
  }
  const permitted=i=>(i<=unlocked&&(!core||i!==20||Boolean(progress[19])))||regional&&route.developerProfile;
  const allowed=i=>permitted(i)&&(!finale||i!==20||cleared());
  function showStates(){
    const signUnlock=regional&&route.developerProfile?stops.length-1:unlocked;
    signs?.status(progress,core&&!progress[19]?Math.min(19,signUnlock):signUnlock);
    sourceButtons.forEach(({marker,nav},i)=>{
      const state=progress[i]?'complete':allowed(i)?'open':'locked';
      for(const b of marker?[marker,nav]:[nav]){
        b.dataset.state=state;
        if(integrated)b.dataset.stars='★'.repeat(progress[i]);
        b.disabled=Boolean(trip)||opening||preparing||(integrated ? !allowed(i) : !$('explore').checked&&!allowed(i));
        b.setAttribute('aria-current',String(!entrance&&station===i));
        b.setAttribute('aria-label','Level '+(i+1)+' · '+names[i]+(state==='locked'?' · vergrendeld':state==='complete'?' · '+progress[i]+' sterren':' · beschikbaar'));
      }
    });
    if(regional){
      const nav=sourceButtons[trip?.to??station]?.nav;
      if(nav)nav.parentElement.scrollLeft=nav.offsetLeft-nav.parentElement.clientWidth/2+nav.offsetWidth/2;
    }
    const available=allowed(station)&&!trip&&!opening&&!preparing&&mode==='world';
    const doors=$('arena-deuren');
    if(doors&&station===19&&!trip&&mode==='world')$('scene-title').textContent='De Maanpoort';
    if(doors)doors.hidden=!arena||station!==19||!available||Boolean(hold)||Boolean(finale&&!route.developerProfile);
    if(finale){
      $('arrival-replay').hidden=!route.developerProfile||station!==19||!available||Boolean(hold)||Boolean(anchorFrame);
      $('arrival-replay').onclick=()=>{
        cinematicAudio.unlock();ambience.unlock();arena.setOpen(false);arena.showGuardian(false);
        encounter=createReplayEncounter();
        beginHold(true);
      };
      if(hold){$('play').disabled=true;sourceButtons.forEach(({nav})=>nav.disabled=true);}
    }
    $('play').disabled=!available||Boolean(hold);
    if(integrated)$('world-settings-open').disabled=Boolean(trip)||opening||preparing||mode!=='world';
    if(protectedFollow)$('camera-mode').disabled=mode!=='world'||followLocked();
    if(!integrated)$('puzzle-mode').disabled=!allowed(station)||Boolean(trip);
    $('play').childNodes[0].textContent=reveal?'Naar level 2 ':(allowed(station)?'Speel level ':'Vergrendeld · ')+(station+1)+' ';
    $('arrival').textContent=trip?((qualityBuild&&trip.renroute?'Lunara rent naar level ':'Lunara loopt naar level ')+(trip.to+1)):entrance?'Bij de ingang':names[station];
    if(integrated)screen.dataset.phase=trip?'walking':opening?'opening':preparing?'preparing':'garden';
  }
  function cameraLabel(){
    document.body.classList.toggle('following',mode==='world'&&follow);
    const caption=mode==='jewel'?'Terug naar tuin':follow||hero?'Tuinoverzicht':'Volg Lunara';
    if(integrated){
      $('camera-mode').setAttribute('aria-label',caption);
      $('camera-mode').querySelector('.camera-caption').textContent=caption==='Tuinoverzicht'?'Overzicht':'Volg Lunara';
    }else $('camera-mode').textContent=caption;
  }
  function createReplayEncounter(){
    let pending=true;
    return {get needsArrival(){return pending;},pending(){return pending;},play(){const active=pending;pending=false;return active;},continue(){}};
  }
  function beginHold(continueRoute){
    if(!anchorFrame&&!encounter.pending())return;
    const curve=encounterParts[0], axis=curve.getTangentAt(1).setY(0).normalize();
    heading=Math.atan2(axis.x,axis.z);
    const stop=curve.getPointAt(1);
    place(stop);
    hold={elapsed:0,continueRoute,stop,axis};
    const idleFrame=0;
    lunara.sample([{key:'idle',f:idleFrame,w:1}]);
    screen.dataset.encounter='aankomst-stop';
    if(!anchorFrame)cinematic.preload();
    showStates();
  }
  function beginGate(){
    const curve=gateParts[0];
    const axis=curve.getTangentAt(1).setY(0).normalize(),stop=curve.getPointAt(1);
    heading=Math.atan2(axis.x,axis.z);
    place(stop);
    arena.setOpen(false,true);
    const stopPosition=root.position.toArray();
    screen.dataset.gateStop=JSON.stringify(stopPosition);
    screen.dataset.gateClosed=String(!arena.open);
    screen.dataset.gatePhase='bij-gesloten-poort';
    hold={elapsed:0,gate:true,axis,stop};
    screen.classList.add('gate-cinematic');
    $('gate-skip').hidden=false;
    ambience.muffled();
    showStates();
  }
  function completeGate(skipped){
    screen.dataset.gateExit=JSON.stringify(root.position.toArray());
    arena.setOpen(true,true);
    window.lunaraDemoStorage.setItem(gateKey,'opened');
    screen.dataset.gatePhase=skipped?'overgeslagen':'open';
    hold=null;
    $('gate-skip').hidden=true;
    screen.classList.remove('gate-cinematic');
    resuming=gateParts[1];
    travel(20,false);
  }
  function travel(to,enter=false,event){
    if(hold||trip||opening||preparing||(integrated ? !allowed(to) : !$('explore').checked&&!allowed(to)))return;
    if(regionArt?.ensure&&to>=17&&!regionArt.ready){
      if(arrivalOnLoad)return;
      arrivalOnLoad=true;
      feedback?.unlock();presentation?.unlock();environment?.unlock();
      $('arrival').textContent='De Maanfontein wordt geladen…';
      prepareWaterArea().then(()=>{arrivalOnLoad=false;travel(to,enter,event);}).catch(()=>{
        arrivalOnLoad=false;$('arrival').textContent='De Maanfontein kon niet laden. Tik opnieuw om het te proberen.';
      });
      return;
    }
    if(regionArt?.ensure&&to>=15&&!regionArt.ready)prepareWaterArea().catch(()=>{});
    const selectedAt=performance.now();
    const phases=stabilization&&route.developerProfile&&firstTravel===null?{selectedAt,
      inputMs:event?.isTrusted?Math.max(0,selectedAt-event.timeStamp):null}:null;
    feedback?.unlock();
    presentation?.unlock();
    environment?.unlock();
    if(phases)phases.audioMs=performance.now()-selectedAt;
    environment?.contacts?.reset();
    reveal=false;
    setMode('world');
    if(to===station&&!entrance&&!resuming){if(enter)prepareRoute();return;}
    if(finale&&to===19&&station<18&&encounter.needsArrival&&!cleared())to=18;
    const gateApproach=Boolean(finale&&cleared()&&station===19&&to===20&&!resuming&&!gateCheckpoint());
    if(gateApproach){arena.setOpen(false,true);arena.showGuardian(false);ambience.unlock();screen.dataset.gatePhase='aanloop';}
    else if(finale&&station===19&&to===20)arena.setOpen(true,true);
    const firstArrival=Boolean(finale&&station===18&&to===19&&!resuming&&encounter.needsArrival&&!cleared());
    if(firstArrival){cinematicAudio.unlock();ambience.unlock();cinematic.preload();}
    let curve;
    if(resuming){curve=resuming;resuming=null;}
    else if(firstArrival)curve=encounterParts[0];
    else if(gateApproach)curve=gateParts[0];
    else if(entrance){
      const approach=new T.CatmullRomCurve3([entry,entry.clone().lerp(stops[0],.48),stops[0]]);
      approach.arcLengthDivisions=120;
      if(to===0)curve=approach;
      else{
        const direction=approach.getTangentAt(1);
        curve=new T.CurvePath();
        curve.add(approach);
        curve.add(leg(0,to,Math.atan2(direction.x,direction.z)));
      }
    }else {
      if(preparedLeg?.from===station&&preparedLeg.to===to)curve=preparedLeg.curve;
      else{
        curve=leg(station,to,heading);
        if(curves&&Math.abs(to-station)===1)curve=curves.smoothLeg(curve);
      }
    }
    preparedLeg=undefined;
    trip={curve,to,from:station,t:0,enter,turn:curve.getTangentAt(0).dot(reference.set(Math.sin(heading),0,Math.cos(heading)))<.9};
    trip.length=curve.getLength();
    trip.encounterStop=firstArrival;trip.gateStop=gateApproach;
    if(districtLayout?.arena&&station===19&&to<19)$('scene-title').textContent='De Betoverde Maantuinen';
    trip.started=selectedAt;
    trip.renroute=eagerRun&&!entrance&&Math.abs(to-station)===1;
    const defaultGait=trip.renroute?'enthousiast':'gemengd';
    if(measured&&landscaped)trip.audit={frames:0,behind:0,minDistance:Infinity,intervals:[],from:station+1,to:to+1};
    const crossing=core&&station!==to&&(station>=20||to>=20);
    // The crown gate lies on the final leg. A direct trip across the whole garden
    // needs the same walking finish as a departure from the royal platform.
    const gateLeg=engineering&&crossing&&to===20&&station<19?leg(19,20).getLength():trip.length;
    const reserve=finale&&station===19&&to===20?2.45:crossing&&to===20?Math.max(1.24,gateLeg-districtLayout.gateDistance+.18):1.24;
    const profile=profiledTravel?core?.travelFor(station+1,to+1):null;
    const sprint=core&&!(entrance&&to===0)?(profile?.plan??core.motion)(trip.length,reserve,Boolean(crossing&&to===20&&!finale)):null;
    trip.sprint=Boolean(sprint);
    trip.motion=sprint??(landscaped&&!(entrance&&to===0)?gaitKit.gardenGait(records,trip.length,display.scale.x,
      route.developerProfile?settings.get('gang')??defaultGait:defaultGait,fixedFollow):demoSequence(records,trip.length,trip.turn));
    if(phases)phases.planningMs=performance.now()-selectedAt-phases.audioMs;
    pathMagic?.start(curve);
    if(phases){
      phases.pathMs=performance.now()-selectedAt-phases.audioMs-phases.planningMs;
      firstTravel={...phases,from:station+1,to:to+1,peaks:[]};
    }
    if(followLocked()){
      controls.enabled=false;
      if(tracking?.manual)controls.dispatchEvent({type:'end'});
      tracking?.reset(tracking.manual||!tracking.active);
      if(trip.to===20)tuinOrbit?.calibrate(0);
    }else tracking?.reset();
    if(gardenStairs&&!(entrance&&to===0)){
      trip.climb=gardenStairs.plan(trip);
      if(measured)screen.stairTrace=[];
    }else if(staircase&&entrance&&to===0){
      trip.climb=staircase.plan(trip);
      if(measured)screen.stairTrace=[];
    }else if(waterStairs&&(to===1||station===1)&&Math.max(to,station)<=1){
      trip.climb=waterStairs.plan(trip);
      if(measured)screen.stairTrace=[];
    }
    if(trip.audit&&fixedFollow)Object.assign(trip.audit,{camera:[],planned:trip.motion.end/30,setupMs:performance.now()-selectedAt,
      sprint:trip.sprint,stride:trip.motion.stride,walkStretch:trip.motion.factor,walkStarts:trip.motion.walkStarts,phases:{}});
    if(profile&&trip.audit)trip.audit.profile=profile.name;
    // Scene preparation belongs to selection latency, not to the first step.
    if((profile?.progressiveLaunch??Boolean(gateShow))&&trip.sprint){
      trip.motionClock=null;
      trip.launchIdle=idle;
      trip.launchHeading=heading;
      if(measured)screen.departureTrace=[];
    }else if(qualityBuild&&trip.renroute)trip.motionClock=performance.now();
    if(measured&&profile)screen.departureTrace=[];
    if(measured)screen.dataset.walk=JSON.stringify({meters:trip.length,cadenceFactor:trip.motion.factor,plannedSeconds:trip.motion.end/30,settleDistance:reserve});
    follow=true;hero=false;cameraDirty=true;cameraLabel();showStates();
  }
  function showPuzzle(){
    if(!allowed(station)||trip)return;
    sample=false;
    board.open(levels[station],station,names[station]);
    setMode('puzzle');
  }
  function setMode(next){
    mode=next;
    presentation?.mute(next!=='world');
    environment?.visible(next==='world');
    if(integrated){controls.enabled=mode==='world';cameraDirty=true;cameraLabel();showStates();return;}
    document.body.classList.toggle('in-puzzle',mode==='puzzle');
    $('puzzle').hidden=mode!=='puzzle';
    $('markers').hidden=mode!=='world';
    $('world-mode').setAttribute('aria-pressed',String(mode==='world'));
    $('puzzle-mode').setAttribute('aria-pressed',String(mode==='puzzle'&&!sample));
    $('sample-board').setAttribute('aria-pressed',String(mode==='puzzle'&&sample));
    $('camera-mode').disabled=mode==='puzzle';
    $('scene-title').textContent=mode==='jewel'?jewelDefs[chosen].name:'';
    if(mode!=='jewel')$('scene-title').append('De Betoverde',document.createElement('br'),'Maantuinen');
    $('subtitle').textContent=mode==='jewel'?'Lunara’s speelstenen':'Lunara’s wereld';
    const enlarged=$('jewel-detail');
    if(enlarged){
      enlarged.hidden=mode!=='jewel';
      if(mode==='jewel'){enlarged.src=images[chosen];enlarged.alt=jewelDefs[chosen].name;}
    }
    if(mode==='puzzle'){court.add(root);display.scale.setScalar(.63);root.position.set(.5,.205,.28);root.rotation.y=.27;}
    else{world.add(root);display.scale.setScalar(.45);place(stops[station]);}
    controls.enabled=mode==='world';
    cameraDirty=true;
    cameraLabel();showStates();
  }
  function place(p){
    root.position.copy(p);
    if(regional&&p.z<=stops[0].z+LEVEL_ONE_RADIUS){
      root.position.y=districtLayout.ground(p.x,p.z);root.rotation.y=heading;return;
    }
    const levelOne=staircase?.elevation(p.x,p.z)??-Infinity;
    root.position.y=Math.max(p.y+.033,levelOne,...stops.map((s,i)=>i===0&&staircase?-Infinity:s.y+.207-.66*Math.max(0,p.distanceTo(s)-1)));
    if(fountainEdition&&Math.hypot(p.x-stops[1].x,p.z-stops[1].z)<2.65)root.position.y=waterWalkHeight(p.x,p.z);
    root.rotation.y=heading;
  }
  if(!integrated)$('explore').onchange=showStates;
  function showExample(){
    if(trip)return;
    sample=true;
    board.example();
    setMode('puzzle');
  }
  if(!integrated)$('sample-board').onclick=showExample;
  $('camera-mode').onclick=()=>{
    if(followLocked())return;
    if(mode==='jewel'){setMode('world');return;}
    if(tracking&&((!hero&&!follow)||tracking.manual)){hero=false;follow=true;tracking.reset();cameraDirty=true;cameraLabel();return;}
    tracking?.overview();
    if(hero){hero=false;follow=false;}
    else follow=!follow;
    cameraDirty=true;cameraLabel();
  };
  function prepareRoute(immediate=false){
    preparing=true;
    showStates();
    arrival=time;
    feedback.cue('garden','arrive');
    if(!activePlatform())signs.flash(station,performance.now());
    const open=()=>preparation.open({index:station,plan:districtLayout?.arena&&station===19?{...levels[station],name:names[station]}:levels[station],stars:progress[station],
      stock:routeFlow.inventory(),onStart(selection){preparing=false;openRoute(selection);},
      onDismiss(){preparing=false;showStates();$('play').focus({preventScroll:true});},
    });
    if(immediate)open();
    else setTimeout(open,reduced||feedback.options.reduced?120:activePlatform()?550:310);
    if(measured&&immediate)screen.journey.popupDelay=(performance.now()-screen.tripAudit.arrivedAt);
  }
  function activePlatform(){return station===0?magic:regional?gardenLights[station]:station===1?secondMagic:null;}
  function openRoute(selection,fixture=false){
    if(opening||mode!=='world')return;
    opening=true;
    if(!core)activePlatform()?.leave(performance.now()/1000);
    $('play').blur();
    screen.closest('main').inert=true;
    setMode('route-puzzle');
    if(stableRender){bloom?.release();journal?.mark('puzzelhof-openen',{level:station+1});}
    void routeFlow.open(station,names[station],selection,fixture);
  }
  let finalPassageSeen=Boolean(saved?.stars?.[19]&&cleared()&&(!finale||gateCheckpoint()));
  function beginCeremony(preview=false){
    const quiet=reduced||feedback.options.reduced;
    if(finale)arena.showGuardian(false);
    if(gateShow)gateShow.celebrate(performance.now()/1000,quiet,preview);
    else scenes.district.openPassage(!quiet);
    feedback.cue('garden','contact');
    presentation?.celebrate();
    if(core&&station===19&&(!gateShow||!trip))pathMagic.start(followLeg(19,20),gateShow?'ceremony':true);
    $('arrival').textContent=preview?'De Kroonpassage · testceremonie':'De doorgang naar De Maanfontein is open';
  }
  if(finalPassageSeen){
    if(finale)arena.setOpen(true,true);
    else scenes.district?.openPassage?.(false);
  }
  if(finale){
    arena.showGuardian(!cleared()&&(station===19||encounter.phase==='present'));
    if(anchorFrame){
      document.body.classList.add('anchor-capture');
      arena.setOpen(false);
      arena.showGuardian(anchorFrame==='eind');
      if(anchorFrame==='spawn')arena.guardianPose(0,1,0);
      beginHold(false);
    }
  }
  if(integrated){
    routeFlow=route.connectRoute(saved,modelUrl,next=>{
      if((fountainEdition||regional)&&next>unlocked)pendingUnlock=next;
      unlocked=next;showStates();
    },problem=>{
      journal?.mark('puzzelhof-gesloten',{level:station+1,problem:problem??null});
      opening=false;
      if(document.body.hasAttribute('data-twintig')&&saved.stars[19]&&cleared()&&!finalPassageSeen){
        finalPassageSeen=true;
        if(finale){
          arena.showGuardian(false);
          setTimeout(()=>{if(station===19&&!trip&&!hold)travel(20,false);},460);
        }else setTimeout(()=>beginCeremony(),gateShow?500:600);
      }
      activePlatform()?.rest(performance.now()/1000);
      if(pendingUnlock!==undefined){
        const index=pendingUnlock;pendingUnlock=undefined;
        if(index===1&&!regional){reveal=true;hero=false;follow=true;cameraDirty=true;cameraLabel();}
        // Start after the moon veil clears so the player sees the reveal.
        setTimeout(()=>{
          if(trip||mode!=='world'||(index===1&&!regional&&!reveal))return;
          signs.unlock(index,performance.now());
          feedback.cue('garden','contact');
          const nav=sourceButtons[index].nav;
          nav.animate([{filter:'brightness(1)'},{filter:'brightness(1.86) drop-shadow(0 0 7px #ffcd86)',offset:.32},{filter:'brightness(1)'}],
            {duration:reduced?320:1300});
          $('arrival').textContent=names[index]+' ontgrendeld';
        },reduced?130:gateShow&&index===20?1850:780);
      }
      setMode('world');
      screen.closest('main').inert=false;
      $('loading').textContent=problem??'';
      $('loading').hidden=!problem;
      $('play').focus({preventScroll:true});
      last=performance.now();scheduleTick();
    },core?.world.theme,core?.world.transition,puzzleGraphics?{...puzzleGraphics,mark:(phase,data)=>journal?.mark(phase,data)}:null);
    $('play').onclick=()=>travel(reveal?1:station,true);
  }else{
    $('play').onclick=$('puzzle-mode').onclick=showPuzzle;
    $('world-mode').onclick=()=>{if(!trip&&mode!=='world')setMode('world');};
  }
  if(hold)place(hold.stop);else place(entrance?entry:stops[station]);
  if(finale&&station===19&&cleared()&&!anchorFrame){
    const checkpoint=gateCheckpoint();
    if(checkpoint==='opened'){
      const point=gateParts[1].getPointAt(0),forward=gateParts[1].getTangentAt(0);
      heading=Math.atan2(forward.x,forward.z);place(point);resuming=gateParts[1];restartCrossing=true;
    }else if(!checkpoint)restartCrossing=true;
  }
  function resize(){
    const w=view.clientWidth,h=view.clientHeight;
    if(w===oldWidth&&h===oldHeight)return;
    oldWidth=w;oldHeight=h;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    jewelCamera.aspect=w/h;jewelCamera.position.z=w/h<.85?5.25:4.6;jewelCamera.updateProjectionMatrix();
    cameraDirty=true;
  }
  function positionCamera(delta){
    const tall=camera.aspect<.87;
    if(mode==='puzzle'){
      if(!cameraDirty)return;
      camera.fov=39;
      if(tall){
        const height=$('puzzle').getBoundingClientRect().top-screen.getBoundingClientRect().top;
        const scale=T.MathUtils.clamp(height*.79*2.88/(1.85*oldHeight),.25,.62);
        display.scale.setScalar(scale);
        camera.position.set(1.16,1.37,4.17);
        camera.lookAt(.46,.20+.94*scale,.19);
        camera.setViewOffset(oldWidth,oldHeight,0,(oldHeight-height)/2,oldWidth,oldHeight);
      }else{
        display.scale.setScalar(.63);
        camera.position.set(1.48,1.66,4.28);
        camera.lookAt(.32,.92,.16);
        camera.setViewOffset(oldWidth,oldHeight,-oldWidth*.23,0,oldWidth,oldHeight);
      }
    }else if(mode==='world'){
      if(hold){
        if(followLocked())controls.enabled=false;
        const {stop,axis}=hold, frame=finale.startCamera;
        camera.clearViewOffset();
        camera.fov=tall?frame.fovPortrait:69;
        if(referenceFraming)camera.setViewOffset(oldWidth,oldHeight,0,-oldHeight*.095,oldWidth,oldHeight);
        camera.position.copy(stop).addScaledVector(axis,-frame.distance);
        camera.position.y=root.position.y+frame.height-.2;
        controls.target.copy(stop).addScaledVector(axis,frame.ahead);
        controls.target.y=root.position.y+frame.targetHeight-.2;
        camera.lookAt(controls.target);camera.updateProjectionMatrix();return;
      }
      const orbitActive=usesTuinOrbit();
      controls.enabled=!orbitActive&&!followLocked();
      const evidenceView=!protectedFollow&&route?.developerProfile&&measured&&settings.get('kader');
      if(evidenceView==='boven'||evidenceView==='trap'){
        const p=stops[0];
        camera.clearViewOffset();
        const above=evidenceView==='boven';
        target.set(p.x,p.y+(above?.198:.37),p.z+(above?0:1.04));
        reference.set(p.x+(above?0:-2.63),p.y+(above?5.8:.94),p.z+(above?.002:2.66));
        camera.position.copy(reference);
        controls.target.copy(target);camera.lookAt(target);
        camera.fov=above?39:38;
        camera.updateProjectionMatrix();cameraDirty=false;
        return;
      }
      if(tracking?.active){
        camera.clearViewOffset();
        camera.fov=referenceFraming?(tall?77:69):(tall?54:47);
        if(referenceFraming)camera.setViewOffset(oldWidth,oldHeight,0,-oldHeight*.095,oldWidth,oldHeight);
        camera.updateProjectionMatrix();
        tracking.update(delta,root,trip,station);
        if(orbitActive){tuinOrbit.apply(delta,root.position,trip);if(measured)screen.dataset.tuinorbit=JSON.stringify(tuinOrbit.measure());}
        if(trip&&follow===tracking.manual){follow=!tracking.manual;cameraLabel();}
        cameraDirty=false;return;
      }
      if(!follow&&!cameraDirty){controls.update();return;}
      camera.clearViewOffset();
      camera.fov=tall?46:37;
      if(hero){
        camera.fov=tall?theme.heroPose.fov:48;
        target.fromArray(theme.heroPose.target);
        reference.fromArray(theme.heroPose.position);
        if(integrated){
          camera.fov=tall?53:46;
          target.y-=.40;reference.z+=.88;
          if(moonEdition){
            target.x+=tall?.12:.29;reference.x+=tall?.15:.57;
            reference.z+=tall?.58:.19;
            if(!tall){
              target.set(-2.01,1.14,6.50);reference.set(-.91,1.50,14.32);camera.fov=47;
            }
          }
          if(!protectedFollow&&route?.developerProfile&&measured&&settings.get('kader')==='platform'){
            const p=stops[0];
            target.set(p.x+.14,p.y+.13,p.z+.05);
            reference.set(p.x+.95,p.y+2.64,p.z+3.05);
            camera.fov=47;
          }
        }
      }else if(follow){
        const {x,y,z}=root.position;
        if(reveal){
          const next=stops[1];
          target.set(next.x+.56,next.y+.83,next.z-.54);
          reference.set(-2.27,2.09,4.91);camera.fov=tall?54:44;
        }else if(integrated&&(trip?trip.to===0:station===0)){
          target.set(x+.22,y+1.79,z-1.11);
          reference.set(x+.70,y+2.35,z+6.32);
          camera.fov=tall?52:41;
         }else if(regional){
          const closest=districtLayout.nearest(x,z);
          const forward=districtLayout.tangent(closest);
          const accent=atlas.haltes[closest].cameraAccent??0;
          const d=new T.Vector3(forward.x-forward.z*accent,0,forward.z+forward.x*accent).normalize();
          target.set(x+d.x*.92,y+1.00,z+d.z*.92);
          reference.set(x-d.x*5.74-d.z*.24,y+(tall?3.06:3.26),z-d.z*5.74+d.x*.24);
          camera.fov=tall?54:51;
          if(closest===1){
            target.set(x+.20,y+.55,z-.46);
            reference.set(x-2.97,y+1.66,z+2.20);
            camera.fov=tall?58:49;
          }
        }else if(fountainEdition&&(trip?trip.to===1:station===1)){
          const approach=T.MathUtils.smoothstep(8-z,1.80,5.45);
          target.set(x+.55*approach,y+.70+.07*approach,z-.16-.44*approach);
          // Keep the tracking camera in the arch opening as it follows Lunara.
          reference.set(-2.42+.15*approach,1.40+.69*approach,z+2.36);
          camera.fov=tall?57:47;
        }else{
          target.set(x,y+.67,z-(tall?1.13:1.75));
          reference.set(x+(tall?2.45:4.35),y+(tall?3.88:4.6),z+(tall?5.5:6.96));
        }
      }else{
        if(regional){
          const p=root.position;target.set(p.x,p.y+.44,p.z-1.10);
          reference.set(p.x+5.9,p.y+9.4,p.z+10.2);
        }else target.set(.45,1.28,-5.7);
        if(!regional)reference.set(tall?5.5:12.2,tall?19.9:18.8,tall?27.7:28);
      }
      const f=(!follow||reduced||!camera.position.lengthSq())?1:1-Math.exp(-delta*4.4);
      controls.target.lerp(target,f);
      camera.position.lerp(reference,f);
      if(!follow&&!hero&&tall)camera.setViewOffset(oldWidth,oldHeight,0,-oldHeight*.09,oldWidth,oldHeight);
      controls.update();
    }
    camera.updateProjectionMatrix();
    cameraDirty=false;
  }
  function mark(){
    if(integrated){
      if(measured){
        signs.center(projection).project(camera);
        screen.dataset.platformPoint=JSON.stringify({x:(projection.x+1)*oldWidth/2,y:(1-projection.y)*oldHeight/2});
        if(fountainEdition){
          signs.center(projection,1).project(camera);
          screen.dataset.secondPoint=JSON.stringify({x:(projection.x+1)*oldWidth/2,y:(1-projection.y)*oldHeight/2});
        }
        screen.dataset.actor=JSON.stringify(root.position.toArray());
        screen.dataset.inlayCenter=JSON.stringify(signs.alignment());
        screen.dataset.entrance=String(entrance);
        screen.dataset.stop=JSON.stringify(stops[0].toArray());
        screen.dataset.camera=JSON.stringify({position:camera.position.toArray(),target:controls.target.toArray(),fov:camera.fov,view:camera.view});
      }
      return;
    }
    for(const [i,{marker}] of sourceButtons.entries()){
      const s=stops[i];
      projection.set(s.x,s.y+(i===station?.42:.43),s.z).project(camera);
      const x=(projection.x+1)*oldWidth/2,y=(1-projection.y)*oldHeight/2;
      marker.hidden=(hero&&i!==0)||projection.z>1||x<14||y<16||x>oldWidth-14||y>oldHeight-14;
      if(!marker.hidden)marker.style.transform='translate3d('+Math.round(x+14)+'px,'+Math.round(y-17)+'px,0)';
    }
  }
  let last=performance.now(),nextFrame,lastAncillary=-Infinity;
  let liveFrameStats;
  let firstTravel=null,previousWorldFrame,previousWorldMetrics;
  if(stabilization&&route.developerProfile)compatibility.report.stabilization={startup,firstTravel:null};
  // Only the explicit route benchmark records displayed gait intervals.
  let gaitCapture=null;
  const glowStatus=[];
  function scheduleTick(){
    cancelAnimationFrame(nextFrame);
    nextFrame=requestAnimationFrame(tick);
  }
  function tick(now){
    const cpuStart=worldBudget?performance.now():0;
    if(gaitCapture && gaitCapture.previousTime!==null && gaitCapture.lastClip){
      (gaitCapture.intervals[gaitCapture.lastClip]??=[]).push(now-gaitCapture.previousTime);
    }
    if(gaitCapture){gaitCapture.previousTime=now;gaitCapture.lastClip=null;}
    if(recovery?.blocked){last=now;scheduleTick();return;}
    if(puzzleGraphics?.active)return;
    if(compatibility?.report.lost){scheduleTick();return;}
    if(mode==='route-puzzle'){
      const light=activePlatform();
      if(light&&light.state.charge>0&&$('puzzle-stage').hidden){
        light.update(now/1000,reduced||feedback.options.reduced);
        if(bloom&&!stableRender)bloom.render(world,camera,light.state.charge,reduced||feedback.options.reduced);
        else renderer.render(world,camera);
        scheduleTick();
      }
      return;
    }
    const dt=T.MathUtils.clamp((now-last)/1000,0,.14);last=now;
    if(!document.hidden){time+=dt;idle=(idle+dt*30)%283;}
    if(mode==='world'){
      gardenStairs?.restore();
      staircase?.restore();
      waterStairs?.restore();
      if(trip){
        // A slow first WebGL frame must not consume most of the visible push-off.
        // Subsequent frames use the same pose and route phase, with no catch-up teleport.
        const maxStep=trip.launchIdle!==undefined&&trip.t<10.2?.055:.14;
        const motionDt=trip.motionClock===undefined?dt:trip.motionClock===null?0:T.MathUtils.clamp((now-trip.motionClock)/1000,0,maxStep);
        if(trip.motionClock!==undefined)trip.motionClock=now;
        trip.t+=motionDt*30;
        const p=Math.min(1,trip.motion.distance(trip.t)/trip.length);
        const direction=trip.curve.getTangentAt(p);
        const yaw=Math.atan2(direction.x,direction.z);
        const diff=Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading));
        if(trip.launchHeading!==undefined&&trip.t<8.4){
          const angle=Math.atan2(Math.sin(yaw-trip.launchHeading),Math.cos(yaw-trip.launchHeading));
          heading=trip.launchHeading+angle*T.MathUtils.smootherstep(trip.t,0,8.4);
        }else heading+=diff*(1-Math.exp(-motionDt*12.5));
        place(trip.curve.getPointAt(p));
        const parts=trip.motion.parts(trip.t,idle);
        if(trip.launchIdle!==undefined&&trip.t<3.6){
          const weight=T.MathUtils.smoothstep(trip.t,0,3.6);
          parts[0].w=weight;parts.push({key:'idle',f:trip.launchIdle,w:1-weight});
        }
        lunara.sample(parts);
        if(gaitCapture)gaitCapture.lastClip=parts.reduce((best,p)=>p.w>best.w?p:best).key;
        if(core){
          if(finale&&trip.from===19&&trip.to===20&&districtLayout.approachDepth(root.position)>11.05)trip.crossedMaanpoort=true;
          const current=finale&&trip.from===19&&trip.to===20?(trip.crossedMaanpoort?20:19):
            districtLayout.arena&&trip.from<=19&&trip.to<=19?19:districtLayout.finishDepth(root.position)>=districtLayout.gateDistance?20:19;
          if(current!==areaIndex){
            areaIndex=current;
            gateShow?.pass(now/1000);
            if(measured)screen.gateCrossing={clip:parts[0]?.key,depth:districtLayout.finishDepth(root.position),time:now};
          }
          presentation.select(current);
          if(trip.audit)trip.audit.phases[parts[0]?.key]=(trip.audit.phases[parts[0]?.key]??0)+1;
          if(measured&&screen.departureTrace&&trip.t<=30){
            screen.departureTrace.push({time:trip.t/30,distance:p*trip.length,clip:parts[0]?.key,frame:parts[0]?.f,
              yaw:heading,position:root.position.toArray()});
          }
          const cadence=parts[0]?.key==='Sprint Loop'?.24:.50, beat=Math.floor(trip.t/(30*cadence));
          if(trip.beat!==beat){trip.beat=beat;if(!environment?.profile||environment.profile.preserve)presentation.step();}
        }
        if(trip.climb){
          const feet=trip.climb(trip.t);
          if(measured){
            for(const [i,foot] of feet.entries())if(bootMesh?.isSkinnedMesh){
              foot.sole=soleSamples[i].map(index=>{
                bootMesh.getVertexPosition(index,tracePoint);
                bootMesh.localToWorld(tracePoint);
                const h=regional?districtLayout.ground(tracePoint.x,tracePoint.z):waterStairs&&(trip.to===1||trip.from===1)?waterWalkHeight(tracePoint.x,tracePoint.z):staircase.elevation(tracePoint.x,tracePoint.z);
                return [...tracePoint.toArray(),h];
              });
            }
            screen.stairTrace.push({frame:trip.t,root:root.position.toArray(),feet});
          }
        }
        if(environment?.profile&&!environment.profile.preserve)environment.contacts?.update(now/1000);
        if(magic&&(!document.body.hasAttribute('data-twintig')||trip.to===0||magic.state.active)&&magic.walk(root,trip.to,now/1000)){
          feedback.cue('garden','contact');
          if(measured)screen.lightTrace.push({event:'voetcontact',frame:trip.t,at:now,wall:performance.timeOrigin+now,...magic.state.contact,foot:magic.state.foot});
        }
        if(regional){
          const closest=districtLayout.nearest(root.position.x,root.position.z);
          for(const i of new Set([closest,trip.from,trip.to])){
            const light=gardenLights[i];
            if(light&&(!document.body.hasAttribute('data-twintig')||trip.to===i||light.state.active)&&light.walk(root,trip.to,now/1000)){
              feedback.cue('garden','contact');
              if(measured)screen.lightTrace.push({event:'voetcontact-'+(i+1),at:now,foot:light.state.foot,gap:light.state.contact.gap});
            }
          }
        }
        if(secondMagic?.walk(root,trip.to,now/1000)){
          feedback.cue('garden','contact');
          if(measured)screen.lightTrace.push({event:'voetcontact-2',frame:trip.t,at:now,wall:performance.timeOrigin+now,...secondMagic.state.contact,foot:secondMagic.state.foot});
        }
        if(measured&&landscaped)screen.journey={u:p,from:trip.from+1,to:trip.to+1,manual:tracking.manual,meters:trip.length};
        if(trip.t>=trip.motion.end){
          if(measured&&landscaped){
            const arrivedAt=performance.now();
            screen.journey.elapsed=(arrivedAt-trip.started)/1000;
            if(trip.renroute||trip.sprint)trip.audit.arrivedAt=arrivedAt;
            screen.tripAudit=trip.audit;
          }
          if(trip.gateStop){
            trip=null;beginGate();
          }else if(trip.encounterStop){
            trip=null;beginHold(true);
          }else{
          const enter=trip.enter,immediate=trip.renroute||trip.sprint;
          station=trip.to;trip=null;entrance=false;place(stops[station]);arrival=time;
          if(finale&&station===20&&cleared()&&gateCheckpoint()==='opened'){
            window.lunaraDemoStorage.setItem(gateKey,'arrived');screen.dataset.gatePhase='aangekomen-21';
          }
          routeFlow?.arrive(station);showStates();
          if(activePlatform()){
            activePlatform().arrive(now/1000);
            if(measured)screen.lightTrace.push({event:station===1?'midden-2':'midden',at:now,wall:performance.timeOrigin+now});
          }
          if(enter)prepareRoute(immediate);
          }
        }
      }else if(!benchmark||benchmark.character)lunara.sample([{key:'idle',f:hold?0:idle,w:1}]);
      if(hold)screen.updateEncounter(dt);
      for(const [i,{glow}] of platforms.entries()){
        const opened=allowed(i),done=Boolean(progress[i]);
        const displayedArrival=i===station&&(!integrated||!entrance);
        const flags=(opened?1:0)+(done?2:0)+(displayedArrival?4:0);
        if(optimizeWorld&&!displayedArrival&&glowStatus[i]===flags)continue;
        glowStatus[i]=flags;
        glow.color.set(done?(integrated?'#ffd27b':'#75bb94'):opened?'#e5a944':'#9975be');
        glow.emissive.copy(glow.color);
        glow.emissiveIntensity=displayedArrival?.64+.75*Math.max(0,1-(time-arrival)*.43):opened?.22:.04;
      }
      if(regional){
        scenes.district.focus(root.position.x,root.position.z);
        if((!reduced||core)&&(!benchmark||benchmark.animations))scenes.district.animate(reduced?0:time,camera);
        if(core){
          pathMagic.update(time,dt,trip,root,reduced||feedback.options.reduced);
        presentation.update(root.position.distanceTo(gateShow?districtLayout.finishSite(15.7):stops.at(-1)));
        if(gateShow){
          const depth=districtLayout.finishDepth(root.position);
          const approach=trip?.to===20&&depth<districtLayout.gateDistance?1-(districtLayout.gateDistance-depth)/4.3:0;
          gateShow.update(now/1000,{approach,actor:root,reduced:reduced||feedback.options.reduced,cues:presentation.cue});
        }
        }
        gardenLights.forEach((light,i)=>{if(platforms[i].g.visible||light.state.charge)light.update(now/1000,reduced||feedback.options.reduced);});
        if(measured){
          const current=activePlatform();
          screen.dataset.halte=String(station+1);
          screen.dataset.licht=JSON.stringify({active:current?.state.active??false,rings:current?.state.rings,charge:current?.state.charge,resident:scenes.district.resident});
        }
      }
      if(!reduced&&(!benchmark||benchmark.animations)){
        if(waterPalace)scenes.district.environmentArt?.tickShaders?.(time);
        if(!waterPalace||areaIndex!==20||time-lastAncillary>=.068){
          scenes.update(time,camera);lastAncillary=time;
        }
      }
      signs?.update(now,reduced||feedback.options.reduced,trip?.to===0||preparing&&station===0,Boolean(magic));
      if(magic){
        magic.update(now/1000,reduced||feedback.options.reduced);
        if(measured){
          const value={active:magic.state.active,step:magic.state.step,charge:magic.state.charge,
            rings:[...magic.state.rings],numeral:signs.numeralFace.emissiveIntensity,crystal:platforms[0].activeCrystal.emissiveIntensity,
            bloom:Boolean(bloom),phase:screen.dataset.phase,popup:$('level-prep').open};
          screen.dataset.platformLight=JSON.stringify(value);
          if(trip||preparing||magic.state.active&&screen.lightTrace.length<1200)
            if(screen.lightTrace.length<1800)screen.lightTrace.push({at:now,frame:trip?.t??null,...value});
        }
      }
      if(secondMagic){
        secondMagic.update(now/1000,reduced||feedback.options.reduced);
        if(measured)screen.dataset.secondLight=JSON.stringify({active:secondMagic.state.active,step:secondMagic.state.step,
          rings:secondMagic.state.rings,charge:secondMagic.state.charge,numeral:signs.secondFace.emissiveIntensity,crystal:platforms[1].activeCrystal.emissiveIntensity});
      }
    }else if(mode==='puzzle'){
      reactionFrame+=dt*30;
      if(reaction!=='idle'&&reactionFrame>=lunara.duration(reaction)+5)reaction='idle';
      if(reaction==='idle')lunara.sample([{key:'idle',f:idle,w:1}]);
      else {
        const w=Math.min(1,reactionFrame/5,Math.max(0,(lunara.duration(reaction)+5-reactionFrame)/9));
        lunara.sample([{key:'idle',f:idle,w:1-w},{key:reaction,f:reactionFrame,w}]);
      }
    }
    resize();positionCamera(dt);
    if(finale)arena.clipSight(camera.position,root.position,Boolean(trip?.crossedMaanpoort&&!hold));
    if(waterShot&&!followLocked())showWaterShot();
    if(manualView&&mode==='world'&&!waterShot&&!followLocked()&&(tracking?.manual||(!tracking?.active&&!follow&&!hero)))manualView.apply(camera,controls.target,dt);
    else manualView?.reset();
    if(gardenDetail&&mode==='world'){
      camera.updateMatrixWorld();
      const sampleHeight=oldHeight*gardenTrialScale;
      gardenDetail.update(camera,sampleHeight,now);foliageDetail?.update(camera,sampleHeight,now);
    }
    if(waterPalace&&mode==='world')scenes.district.cullTerraces(camera);
    for(const {pad,light} of terraceBounceLights)if(!pad.visible)light.intensity=0;
    if(mode==='world'&&sceneDetail){
      camera.updateMatrixWorld();sceneDetail.update(camera,geometryProfile(),now);
    }
    if(compact){
      compact.update(camera,mode==='world'&&(optimizeWorld||areaIndex===20)&&!settings.has('volledige-instanties'),now);
      if(benchmark)screen.dataset.instanceVisibility=JSON.stringify(compact.evidence());
    }
    if(mode==='world'&&environment&&(!benchmark||benchmark.motion))environment.update(time,camera,root.position,reduced||feedback.options.reduced);
    if(shadowLight){
      const reuse=mode==='world'&&areaIndex===20;
      if(reuse&&(!lastShadow.equals(shadowLight.position)||renderer.shadowMap.autoUpdate)){
        renderer.shadowMap.needsUpdate=true;lastShadow.copy(shadowLight.position);
      }
      renderer.shadowMap.autoUpdate=!reuse;
    }
    if(trip?.audit){
      const a=trip.audit,dx=root.position.x-camera.position.x,dz=root.position.z-camera.position.z;
      const len=Math.hypot(dx,dz),dot=(dx*Math.sin(heading)+dz*Math.cos(heading))/Math.max(.001,len);
      a.frames++;if(dot>0)a.behind++;a.minDistance=Math.min(a.minDistance,len);
      if(a.previous!==undefined)a.intervals.push(now-a.previous);a.previous=now;
      if(a.camera)a.camera.push({t:now,u:screen.journey.u,manual:tracking.manual,actor:root.position.toArray(),
        eye:camera.position.toArray(),aim:controls.target.toArray(),...tracking.measure()});
    }
    if(regional&&!landscaped)scenes.district.clearSight(camera.position,root.position);
    if(mode==='jewel'){
      if(!theme){
        jewelMeshes.forEach((g,i)=>g.visible=i===chosen);
        jewelMeshes[chosen].rotation.y=reduced?-.23:Math.sin(time*.7)*.55;
      }
      renderer.render(jewelScene,jewelCamera);
    }else {
      const startRender=benchmark?.begin();
      const paint=()=>{
        if((benchmark?benchmark.bloom:bloom)&&mode==='world')return bloom.render(world,camera,
          Math.max(magic.state.charge,secondMagic?.state.charge??0,...gardenLights.filter(Boolean).map(l=>l.state.charge)),
          reduced||feedback.options.reduced,waterPalace&&areaIndex===20&&innerWidth<740);
        renderer.render(mode==='world'?world:court,camera);
        return {...renderer.info.render};
      };
      const worldStats=worldBudget?worldBudget.frame(world,camera,paint,cpuStart,mode,station+1):paint();
      if(mode==='world'||!worldBudget)liveFrameStats=worldStats;
      if(stabilization&&mode==='world'&&firstTravel&&!firstTravel.finished){
        const evidence=compatibility.report.stabilization;
        const delta=now-(previousWorldFrame??now),stats=worldBudget.snapshot();
        const stamp={atMs:performance.now()-firstTravel.selectedAt,frameMs:delta,cpuMs:stats.cpuFrameMs,renderMs:stats.cpuRenderMs,
          previousCpuMs:previousWorldMetrics?.cpuFrameMs,previousRenderMs:previousWorldMetrics?.cpuRenderMs,
          programs:renderer.info.programs?.length??null,triangles:stats.triangles};
        if(!evidence.firstTravel){
          firstTravel.first=stamp;
          firstTravel.selectedToRenderMs=stamp.atMs;
          evidence.firstTravel=firstTravel;
        }
        if(delta>32){
          firstTravel.peaks.push(stamp);
          firstTravel.peaks.sort((a,b)=>b.frameMs-a.frameMs);
          if(firstTravel.peaks.length>8)firstTravel.peaks.pop();
        }
        if(!trip)firstTravel.finished=true;
      }
      if(stabilization&&mode==='world'){previousWorldFrame=now;previousWorldMetrics=worldBudget.snapshot();}
      diagnostics?.frame(now,liveFrameStats);
      benchmark?.end(startRender);
      if(mode==='world')mark();
      if(measured&&regional&&(worldStats||benchmark))screen.dataset.regionRender=JSON.stringify(worldStats??renderer.info.render);
      if(measured&&!screen.dataset.geometry&&renderer.info.render.triangles){
        screen.dataset.geometry=JSON.stringify(worldStats??renderer.info.render);
        screen.dataset.draws=JSON.stringify([...measuredDraws].sort((a,b)=>b[1].triangles-a[1].triangles).slice(0,20));
        for(const [mesh,before] of measuredMeshes)mesh.onBeforeRender=before;
        measuredMeshes.length=0;
        measuredDraws.clear();
      }
    }
    manualView?.restore(camera);
    scheduleTick();
  }
  if(grounded)performance.mark('speelinterface-gereed');
  journal?.mark('interface-gereed');
  if(core&&measured&&route.developerProfile){
    screen.coreTest={
      worldFrame:worldBudget&&(()=>worldBudget.snapshot()),
      auditDraws:worldBudget&&((refreshShadow=false)=>{
        if(refreshShadow){
          world.traverse(light=>{if(light.isLight&&light.castShadow)light.shadow.needsUpdate=true;});
          renderer.shadowMap.needsUpdate=true;
        }
        return worldBudget.nextAudit();
      }),
      async scaleWorld(){return (await import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/scalability-probe.js')).scalabilityProbe(renderer,platforms[0].g);},
      inspectOrbit(){
        const test=camera.clone(),center=root.position.clone().add(new T.Vector3(0,.95,0)),rows=[];
        for(const radius of [3.43,5.25])for(let n=0;n<36;n++){
          const a=Math.PI*n/18;test.position.set(center.x+radius*Math.cos(a),center.y+1.17,center.z+radius*Math.sin(a));
          test.lookAt(center);manualView.apply(test,center,0);
          if(manualView.hits.length)rows.push({radius,degrees:n*10,actual:Math.hypot(test.position.x-center.x,test.position.z-center.z),hit:{...manualView.hits[0]}});
          manualView.restore(test);
        }
        manualView.reset();return {directions:72,blocked:rows};
      },
      markManual(){return {objects:manualView?.hits??[],camera:camera.position.toArray(),target:controls.target.toArray()};},
      placements(){return placement?.rows;},
      lod(){return sceneDetail?.evidence();},
      lodBudget(scale){if(recovery&&[1,.65,.3,.001].includes(scale)){lodScale=scale;calibratedProfile=null;}},
      geometryTrial(scale){
        if(!engineering||![1,.65,.3,.1].includes(scale))return;
        gardenTrialScale=scale;lodScale=scale;calibratedProfile=null;
      },
      shorelineShot(id,angle){
        const focus=[[-5.86,-2.14,-.13,1.9],[8.93,-6.84,-.12,1.85],[-7.70,-8.95,-.10,1.7],[6.45,-8.92,-.10,1.6],
          [-10.84,-16.13,3.04,1.45],[10.23,-17.80,3.59,1.4],[-4.54,-7.55,-.10,1.6],[5.82,-3.40,-.12,1.8],
          [-5.76,-11.33,.135,1.75],[4.55,-12.13,.025,1.65]][id];
        if(!focus){waterShot=null;cameraDirty=true;return;}
        const [x,z,height,reach]=focus,r=placement?.landmarks[id]?.reach??reach;
        const origin=stops[20],worldPoint=(sx,sy,sz)=>{
          const point=districtLayout.finishSite(10.60-sz,sx);point.y=origin.y+sy;return point;
        };
        waterShot=()=>{
          const ring=r+3.15;
          camera.clearViewOffset();camera.fov=52;camera.zoom=1;
          camera.position.copy(worldPoint(x+ring*Math.sin(angle),height+2.35,z+ring*Math.cos(angle)));
          camera.lookAt(worldPoint(x,height+1.05,z));camera.updateProjectionMatrix();
        };
      },
      orbitShore(angle){
        const origin=districtLayout.finishSite(17.6),point=districtLayout.finishSite(17.6+13.8*Math.cos(angle),13.8*Math.sin(angle));
        point.y=origin.y+6.6;origin.y+=1.25;
        waterShot=()=>{camera.clearViewOffset();camera.fov=64;camera.zoom=1;camera.position.copy(point);
          camera.lookAt(origin);camera.updateProjectionMatrix();};
      },
      waterShot(name){
        if(!waterPalace)return;
        const shots={fontein:[ [13.32,1.52,1.78],[17.95,0,1.79],61 ],
          wilg:[ [8.36,-4.47,1.88],[12.10,-6.65,2.30],61 ],
          kristal:[ [9.06,-1.47,.66],[10.94,-2.31,.27],42 ],
          waterval:[ [16.82,3.98,1.22],[25.4,6.12,2.39],54 ]};
        if(document.body.hasAttribute('data-maanatelier-v3'))shots.kristal=[[9.58,1.90,1.10],[11.22,2.43,.22],38];
        waterShot=shots[name];cameraDirty=true;
      },
      environment(){return environment?.evidence();},
      sound(name,value){feedback.setting(name,value);presentation.unlock();},
      record(){
        const graph=feedback.audioGraph();
        if(!graph)throw Error('Activeer eerst het geluid met een aanraking.');
        const mixer=graph.audio.createMediaStreamDestination();graph.limiter.connect(mixer);
        return new MediaStream([...renderer.domElement.captureStream(30).getVideoTracks(),...mixer.stream.getAudioTracks()]);
      }
    };
  }
  $('camera-mode').disabled=false;
  showStates();cameraLabel();setMode('world');
  if(!integrated&&(settings.get('view')==='puzzle'||location.hash==='#puzzel'))showPuzzle();
  if(!integrated&&settings.get('view')==='stones')showExample();
  if(settings.get('view')==='follow'){hero=false;follow=true;cameraDirty=true;cameraLabel();}
  if(settings.get('view')==='overview'){hero=false;cameraDirty=true;cameraLabel();}
  if(tracking&&follow&&!hero)tracking.reset(fixedFollow);
  let sampleRecoveryView, verifyRecoveryFrame;
  if(recovery){
    const [{sampleFrame},{materialWitness}]=await Promise.all([
      import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/render-recovery.js'),import('/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/material-witness.js')]);
    const witness=materialWitness(compatibility);
    sampleRecoveryView=()=>{
      const portrait=puzzleGraphics?.sample();
      if(portrait)return {...portrait,view:'Puzzelhof',visible:portrait.bright>=2};
      renderer.setRenderTarget(null);
      if(bloom&&mode==='world')bloom.render(world,camera,0,reduced||feedback.options.reduced,innerWidth<740);
      else renderer.render(mode==='jewel'?jewelScene:mode==='puzzle'?court:world,mode==='jewel'?jewelCamera:camera);
      const frame=sampleFrame(renderer);
      return {...frame,view:mode,visible:frame.bright>=12&&frame.luminance>29};
    };
    verifyRecoveryFrame=()=>{
      const view=sampleRecoveryView(),materials={};
      const meshes=new Map();
      if(bootMesh)meshes.set('Lunara',bootMesh);
      if(areaIndex===20&&!puzzleGraphics?.active)world.traverseVisible(mesh=>{
        const id=mesh.userData.geometryAsset;
        if(mesh.isMesh&&['fountain','pavilion','willow-trunk'].includes(id)&&!meshes.has(id))meshes.set(id,mesh);
      });
      for(const [name,mesh] of meshes)materials[name]=witness(mesh,world.environment);
      return {...view,materials,visible:view.visible&&Object.values(materials).every(row=>row===null||row.bright>=8)};
    };
    recovery.configure({
      phase:()=>trip?'onderweg':mode,
      reset(fallback){
        renderer.setRenderTarget(null);
        if(shadowLight){
          shadowLight.shadow.map?.dispose();
          shadowLight.shadow.map=null;
          shadowLight.shadow.needsUpdate=true;
        }
        renderer.shadowMap.enabled=!puzzleGraphics?.active;
        renderer.shadowMap.type=T.PCFShadowMap;
        renderer.shadowMap.needsUpdate=true;
        if(fallback){compatibility.holdBloom();bloom?.dispose();bloom=null;}
        else bloom?.release();
        compatibility.prepareScene(world);
      },
      verify:verifyRecoveryFrame,
      ready(){last=performance.now();scheduleTick();},
    });
  }
  if(grounded&&areaIndex===20&&!settings.has('standaard-compilatie')&&
      (bloom||compatibility?.id!=='compatibiliteit'&&compatibility?.report.pixels.halfTarget)){
    resize();positionCamera(0);camera.updateMatrixWorld();
    let routeEffects=[];
    if(tuneStartup&&renderer.extensions.has('KHR_parallel_shader_compile')){
      const begin=performance.now();
      const to=station-1,curve=followLeg(station,to);
      preparedLeg={from:station,to,curve};
      routeEffects=pathMagic.prepare(curve);
      startup.preparationMs=performance.now()-begin;
      startup.preparedRouteObjects=routeEffects.length;
    }
    const started=performance.now();
    if(stabilization)startup.availableParallelCompile=renderer.extensions.has('KHR_parallel_shader_compile');
    const prepared=bloom?await bloom.prepare(world,camera,routeEffects):await prepareView(renderer,world,camera,undefined,routeEffects);
    startup.shaderPreparationMs=performance.now()-started;
    if(prepared)performance.mark('maanfontein-shaders-voorbereid');
  }
  if(terraces&&areaIndex!==20&&!settings.has('standaard-compilatie')&&renderer.extensions.has('KHR_parallel_shader_compile')){
    resize();positionCamera(0);camera.updateMatrixWorld();
    const started=performance.now();
    const next=station===0?1:station-1;
    const curve=followLeg(station,next);
    const effects=pathMagic.prepare(curve);
    preparedLeg={from:station,to:next,curve};
    if(bloom)await bloom.prepare(world,camera,effects);
    else await prepareView(renderer,world,camera,undefined,effects);
    startup.terraceShaderPreparationMs=performance.now()-started;
    performance.mark('tuinpoort-shaders-voorbereid');
  }
  const firstRender=performance.now();
  tick(performance.now());
  startup.firstRenderCpuMs=performance.now()-firstRender;
  if(['ktx2','hybride'].includes(compatibility?.report.texturePipeline?.active)&&!verifyRecoveryFrame().visible){
    compatibility.note('KTX2-pilot terugval','De geïntegreerde materiaalcontrole bleef donker.');
    const fallback=new URL(location.href);
    fallback.searchParams.set('texturen','webp');fallback.searchParams.set('ktx-terugval','spelbeeld');
    location.replace(fallback);return;
  }
  if(measured||engineering)performance.mark('eerste-speelframe');
  if(stabilization)startup.interactiveMs=performance.getEntriesByName('eerste-speelframe')[0].startTime;
  $('loading').hidden=true;
  screen.dataset.ready='true';
  demoPhase(3);
  if(restartCrossing)requestAnimationFrame(()=>travel(20,false));
  journal?.mark('eerste-speelframe',{level:station+1,profile:compatibility.id});
}

main().catch(error=>{
  console.error(error);
  demoPhase('error');
  $('loading').textContent=error.message?.startsWith('WebGL 2')?error.message:
    'De Maantuinen konden niet laden. Probeer opnieuw.';
});
