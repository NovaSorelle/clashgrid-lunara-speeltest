import {normalizeStock, redeemStarters} from './loadout.js';

const fountain = document.body.hasAttribute('data-maanfontein');
const regional=document.body.hasAttribute('data-tuinroute');
const atlas=regional?await import('./tuinroute/catalogus.js'):null;
export const developerProfile = false;
const key = regional ? 'clashgrid-maantuinen-gebieden-v1'+(developerProfile?'-ontwikkeling':'') : 'clashgrid-lunara-demo-2026.12' + (developerProfile ? '-maanfontein-ontwikkeling' : '');
const central=document.body.hasAttribute('data-twintig')?await import('/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/wereldkoppeling.js'):null;
const profile=central?await import('/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/profiel.js'):null;
const store=profile?.playerStore;
const locked=change=>profile?profile.withRewardLock(change):change();
const capacity = atlas?.haltes.length ?? 5;
const allowed = value => Number.isInteger(value) && value >= 1 && value <= 3;
const $ = id => document.getElementById(id);
const unlock = stars => Math.min(capacity - 1, stars.indexOf(0) === -1 ? capacity - 1 : stars.indexOf(0));
const prizes = atlas?.prizes ?? [30,40,50,60,100];

function readStorage() {
  try { return JSON.parse(window.lunaraDemoStorage.getItem(key)); } catch { return null; }
}

export function readRoute() {
  if(regional){
    let legacy;
    try{legacy=JSON.parse(window.lunaraDemoStorage.getItem('clashgrid-lunara-demo-2026.12'+(developerProfile?'-maanfontein-ontwikkeling':'')));}catch{}
    const record=readStorage();
    const restored=atlas.restore(record,legacy,developerProfile,Number(new URLSearchParams(location.search).get('level')));
    if(central){
      const progress=central.readProgress(store);
      const known=central.projectProgress(progress,atlas.haltes);
      restored.stars=restored.stars.map((n,i)=>Math.max(n,known[i]));
      restored.globalUnlocked=progress.unlocked;
      const visited=atlas.haltes.findIndex(slot=>slot.id===record?.halte);
      if(!developerProfile&&visited>=0&&visited<=progress.unlocked)restored.station=visited;
      if(!developerProfile&&!record?.halte&&!legacy?.arrived){
        const resume=central.resumePlatform({areas:atlas.regions},progress);
        if(progress.unlocked>0){
          restored.station=resume?atlas.haltes.indexOf(resume):atlas.haltes.length-1;
          restored.arrived=true;
        }
      }
    }
    if(document.body.hasAttribute('data-tuinpoort-herbouw') && Number(new URLSearchParams(location.search).get('level'))===1){
      restored.station=0;
      restored.arrived=true;
    }
    return {...restored,stock:normalizeStock(restored.stock)};
  }
  const state=readStorage() ?? (developerProfile ? {stars:[3,0,0,0,0],station:0,arrived:true} : null);
  const stars = Array.from({length: capacity}, (_, i) => allowed(state?.stars?.[i]) ? state.stars[i] : 0);
  const station = Number.isInteger(state?.station) ? Math.min(unlock(stars), Math.max(0, state.station)) : 0;
  return {stars, station, arrived: state?.arrived === true, stock:normalizeStock(state?.stock)};
}

export async function keepRouteModel(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Lunara kon niet worden geladen.');
  const model = URL.createObjectURL(await response.blob());
  window.addEventListener('pagehide', event => { if (!event.persisted) URL.revokeObjectURL(model); });
  return model;
}

export function connectRoute(state, modelUrl, onChange, onReturn,theme,transition,puzzleGraphics) {
  let stage = $('puzzle-stage'), screen = $('moon-passage'), title = $('passage-title');
  let active, timer, transitioning = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const legacyDust = () => (state.dustOffset??0) + state.stars.reduce((sum, stars, i) => sum + (stars ? prizes[i] : 0), 0);
  const update = () => {
    const moondust = central ? central.sharedDust(store,legacyDust()) : legacyDust();
    $('route-treasure').textContent = `${moondust} maanstof`;
    onChange(Math.max(unlock(state.stars),Math.min(capacity-1,state.globalUnlocked??0)));
  };
  const currentStock=()=>{
    const fallback=normalizeStock(readStorage()?.stock??state.stock);
    return central?central.sharedInventory(store,fallback):fallback;
  };
  const save = stock => {
    if(central && stock)central.saveInventory(store,stock);
    state.stock=stock??currentStock();
    try { window.lunaraDemoStorage.setItem(key, JSON.stringify(regional?atlas.serialize(state,readStorage()):state)); }
    catch { $('route-treasure').textContent += ' · opslaan niet beschikbaar'; }
  };
  function veil(open, text) {
    if (open) { title.textContent = text; screen.hidden = false; }
    const frames = open && !reduced.matches ? [
      {opacity: 0, clipPath: 'circle(3% at 50% 56%)'},
      {opacity: 1, clipPath: 'circle(110% at 50% 52%)'},
    ] : open ? [{opacity: 0}, {opacity: 1}] : [{opacity: 1}, {opacity: 0}];
    if (open && !reduced.matches) screen.firstElementChild.animate([
      {transform: 'scale(.82) rotate(-17deg)', filter: 'brightness(1.7)'},
      {transform: 'scale(1) rotate(0)', filter: 'brightness(1)'},
    ], {duration: 500, easing: 'ease-out'});
    return screen.animate(frames, {duration: reduced.matches ? 100 : open ? 445 : 465,
      easing: 'cubic-bezier(.36,.03,.24,1)'}).finished.then(() => { if (!open) screen.hidden = true; });
  }
  async function returnToGarden(won, problem) {
    if (!active || transitioning) return;
    transitioning = true;
    clearTimeout(timer);
    await veil(true, won ? 'Terug met maanstof' : 'Terug naar de tuin');
    if(document.body.hasAttribute('data-stabiele-renderer')){
      const child=active.frame.contentDocument?.defaultView;
      if(child)child.dispatchEvent(new child.Event('clashgrid-puzzelhof-opruimen'));
    }
    puzzleGraphics?.close();
    active.frame.remove();
    active = null;
    stage.hidden = true;
    onReturn(problem);
    await veil(false);
    transitioning = false;
  }
  window.addEventListener('message', async event => {
    if (!active || event.origin !== location.origin || event.source !== active.frame.contentWindow) return;
    const message = event.data;
    if (message?.level !== active.index + 1) return;
    if (message.type === 'lunara-puzzelhof-klaar' && !active.ready) {
      active.ready = true;
      clearTimeout(timer);
      const {stock,loadout}=await locked(()=>{
        const stock=currentStock();
        const loadout=redeemStarters(active.selection,stock);
        if(loadout.length)save(stock);
        return {stock,loadout};
      });
      active.frame.contentWindow.postMessage({type:'lunara-puzzelhof-start',level:active.index+1,stock,loadout},location.origin);
      await veil(false);
      active?.frame.focus();
    } else if (message.type === 'lunara-puzzelhof-fout') {
      void returnToGarden(false, 'Het Puzzelhof kon niet laden. Probeer het opnieuw.');
    } else if (message.type === 'lunara-puzzelhof-voltooid' && allowed(message.stars)) {
      const {index} = active;
      if(active.frame.dataset.maanpoortBoss&&active.frame.bossVictory!=='moon-stag')return;
      if(active.won)return;
      const bossWin=Boolean(active.frame.dataset.maanpoortBoss);
      const dust = await locked(()=>{
        const prize=state.stars[index]?0:prizes[index];
        const granted=central?central.grantDust(store,atlas.haltes[index].puzzle,prize,legacyDust()):prize;
        const door=transition?.doors.find(door=>door.level===index+1);
        const finishBonus=door?central.grantDust(store,'gebied-'+door.from,transition.reward.amount,legacyDust()+granted):
          index===19&&document.body.hasAttribute('data-world-core')?
            central.grantDust(store,'gebied-tuinpoort',250,legacyDust()+granted):0;
        state.stars[index]=Math.max(state.stars[index],message.stars);
        if(central)central.applyProgress(store,atlas.haltes,state.stars);
        save();
        if(bossWin)window.lunaraDemoStorage.setItem('clashgrid-maanpoort-overwinning','lunara-moon-stag');
        return granted+finishBonus;
      });
      active.won = true;
      update();
      active.frame.contentWindow.postMessage({type: 'lunara-puzzelhof-beloning', level: index + 1, dust}, location.origin);
    } else if (message.type === 'lunara-puzzelhof-terug') {
      void returnToGarden(active.won);
    }
  });
  if(central && state.stars.some(Boolean)){
    // Merge saves created before the shared campaign as soon as the world opens.
    void locked(()=>central.applyProgress(store,atlas.haltes,state.stars)).catch(()=>{
      $('route-treasure').textContent+=' · opslaan niet beschikbaar';
    });
  }
  update();
  return {
    arrive(index) { state.station = index; state.arrived = true; save(); },
    inventory:currentStock,
    async open(index, name, selection) {
      if (active || transitioning) return false;
      const frame = document.createElement('iframe');
      frame.title = `Lunara · Level ${index + 1} · ${name}`;
      if(!puzzleGraphics)frame.dataset.routeModel = modelUrl;
      if(puzzleGraphics)frame.borrowPuzzleGraphics=()=>{
        if(active?.frame!==frame||transitioning)throw Error('Dit Puzzelhof is inmiddels gesloten.');
        return puzzleGraphics.acquire();
      };
      if(theme)frame.worldJewelArt=theme.gems;
      active = {frame, index, ready: false, won: false, selection};
      if(index===19&&document.body.hasAttribute('data-maanpoort-finale'))frame.dataset.maanpoortBoss='true';
      frame.routeInventory={
        read:currentStock,
        spend(id){ return locked(()=>{
          if(!active?.ready||active.frame!==frame)return null;
          const stock=currentStock();
          if(!Object.hasOwn(stock,id)||stock[id]<1)return null;
          stock[id]--;save(stock);return stock;
        }); },
      };
      await veil(true, name);
      const campaignRoute=regional?(document.body.hasAttribute('data-twintig')?'&editie=twintig':'')+
        '&gebied=tuinpoort&puzzel='+encodeURIComponent(atlas.haltes[index].puzzle):fountain?'&gebied=maanfontein':'';
      frame.src=(theme?.border??'../puzzelhof/index.html')+'?lantern='+(index+1)+campaignRoute+(theme?'&wereldcore=1':'');
      stage.hidden = false;
      stage.append(frame);
      puzzleGraphics?.mark('puzzelhof-iframe-geopend',{level:index+1});
      timer = setTimeout(() => returnToGarden(false, 'Het Puzzelhof doet te lang over laden. Probeer opnieuw.'), 45000);
      return true;
    },
  };
}
