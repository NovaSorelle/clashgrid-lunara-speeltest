import {campaignLength} from '../campagne/wereldkoppeling.js';
import {connectTravel,movementAdapter,normalLevelTravel,areaTransitionTravel} from './travel-profiles.js';
import {environmentProfiles} from './environment/profiles.js';
import {illuminatedPath} from './path-light.js';
import {areaPresentation} from './area.js';
import {gateEffects} from './gate-effects.js';
import {gardenCamera} from '../../lunara/demo/koningsroute/volgcamera.js';
import {placePlatformSigns} from '../../lunara/demo/platform-signs.js';
import {platformMagic} from '../../lunara/demo/maanpoort/platformlicht.js';
import {createPreparation} from '../../lunara/demo/preparation.js';

export const cameraDefaults=Object.freeze({id:'lunara-2026.12.03.3',distance:3.43,height:2.12,look:.95});
export function validateWorld(world,movementTypes){
  const errors=[];
  for(const key of ['character','world','camera'])if(!world[key])errors.push('Ontbreekt: '+key);
  if(world.core!==1)errors.push('Deze configuratie vereist CLASHGRID Core 1.');
  if(world.camera!==cameraDefaults.id)errors.push('Onbekend cameraprofiel.');
  const motion=world.motion,adapter=movementAdapter(motion?.type,movementTypes);
  if(!motion?.model||!motion?.records||!motion?.curves||!Number.isFinite(motion.scale)||motion.scale<=0)
    errors.push('Model, bronclips, schaal of rootcurves ontbreken.');
  if(!adapter)errors.push('Onbekend bewegingstype: '+motion?.type);
  else errors.push(...adapter.validate(motion,world.transition));
  if(world.theme?.gems?.length!==6||!world.theme?.border||!world.theme?.powerTheme||!world.theme?.route)errors.push('Steenset, bordingang of effectpalet ontbreekt.');
  if(!world.areas?.length)errors.push('Gebiedsregister ontbreekt.');
  const used=new Set();
  for(const area of world.areas??[]){
    if(!area.id||!area.title||!area.audio||!Number.isInteger(area.first)||!Number.isInteger(area.last)||
      area.first<1||area.last>campaignLength||area.last-area.first!==19||area.first%20!==1||
      used.has(area.id)||used.has(area.first))errors.push('Ongeldig of dubbel gebied: '+area.id);
    used.add(area.id);used.add(area.first);
  }
  if(world.transition){
    const {colors,reward,doors}=world.transition;
    if(!colors||['gold','violet','petals'].some(key=>!Number.isInteger(colors[key])||colors[key]<0||colors[key]>0xffffff))
      errors.push('Ongeldig kleurenpalet voor gebiedsovergang.');
    if(!reward||!Number.isSafeInteger(reward.amount)||reward.amount<0||reward.status!=='experimenteel')
      errors.push('Configureer de experimentele gebiedsbeloning.');
    if(!doors?.length||doors.some(door=>!world.areas.some(area=>area.id===door.from&&area.last===door.level)||
      !world.areas.some(area=>area.id===door.to&&area.first===door.level+1)))
      errors.push('Ongeldige gebiedskoppeling.');
    if(!(world.transition.crossfadeSeconds>=1&&world.transition.crossfadeSeconds<=3))errors.push('Audiocrossfade valt buiten het profiel.');
  }
  return errors;
}

export async function connectWorld(url,{movementTypes,environmentUrl}={}){
  const get=async path=>{
    const response=await fetch(path);
    if(!response.ok)throw Error('World Core kon niet laden: '+path);
    return response.json();
  };
  const query=new URLSearchParams(location.search);
  const sandbox=query.get('profiel')==='ontwikkelaar'&&query.get('configuratie')==='proef';
  const world=await get(sandbox?url.replace(/wereld(-overgang)?\.json$/,'wereld$1-proef.json'):url),errors=validateWorld(world,movementTypes);
  if(errors.length)throw Error(errors.join(' '));
  if(environmentUrl)world.environment=await get(environmentUrl);
  const environments=environmentProfiles(world);
  const [motion,records]=await Promise.all([get(world.motion.curves),get(world.motion.records)]);
  const travel=connectTravel(world,motion,records,movementAdapter(world.motion.type,movementTypes));
  const assetPaths=[world.motion.model,world.theme.border,
    ...world.theme.gems.map(id=>'/clashgrid-lunara-speeltest/lunara-demo/lunara/v2/art/'+id+'.webp')];
  const unavailable=await Promise.all(assetPaths.map(async path=>{
    const response=await fetch(path,{method:'HEAD'});
    return response.ok?null:path;
  }));
  if(unavailable.some(Boolean))throw Error('Ontbrekende Core-assets '+unavailable.filter(Boolean).join(', '));
  const body=document.body;
  body.dataset.coreCharacter=world.character;
  body.dataset.coreWorld=world.world;
  body.dataset.volgafstand=String(cameraDefaults.distance);
  body.dataset.volghoogte=String(cameraDefaults.height);
  body.dataset.volgblik=String(cameraDefaults.look);
  return {
    world,records,
    createRenderer:async options=>(await import('./render-compatibility.js')).compatibleRenderer({recover:true,...options}),
    camera:gardenCamera,
    signs:placePlatformSigns,
    platform:platformMagic,
    preparation:feedback=>createPreparation(feedback,world.theme),
    travelFor:travel.forLevels,
    environment:environments?async options=>(await import('./environment/controller.js')).connectEnvironment(environments,options):null,
    // Historical entry pages keep their single-profile behavior.
    motion:travel.profiles[world.transition?areaTransitionTravel:normalLevelTravel].plan,
    path:options=>illuminatedPath({...options,color:world.theme.route}),
    presentation:feedback=>areaPresentation(world,feedback),
    gate:options=>world.transition?gateEffects({...options,settings:world.transition.colors}):null,
  };
}

