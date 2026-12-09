import {initialStock,normalizeStock} from '/clashgrid-lunara-speeltest/lunara/demo/loadout.js';
import {waterfallGuardian} from './boss/guardian.mjs';

const key='clashgrid-lunara-public-profile-v1';
const bossByLevel=new Map([[waterfallGuardian.level,waterfallGuardian.id]]);
const adaptiveLevels=new Set([21,...bossByLevel.keys()]);

function readProfile() {
  let profile;
  try { profile=JSON.parse(localStorage.getItem(key)); } catch {}
  return {unlocked:Math.min(39,Math.max(21,Number(profile?.unlocked)||21)),
    stars:profile?.stars??{}, stock:normalizeStock(profile?.stock??initialStock),
    failures:profile?.failures??{}, defeated:profile?.defeated??{},
    encounters:profile?.encounters??{}, guides:profile?.guides??{}, lossDetails:profile?.lossDetails??{},
    assist:profile?.assist!==false};
}

export function puzzleAdapter({owner, animationReview=false, acquire, onResult, onClose, onError, onAttempt=()=>{}}) {
  const panel=document.querySelector('#puzzle');
  const label=document.querySelector('#puzzle-title');
  const mount=document.querySelector('#puzzle-frame');
  const launch=document.querySelector('#puzzle-start');
  const profile=owner?{unlocked:21,stars:{},stock:{...initialStock},failures:{},defeated:{},
    encounters:{},guides:{},lossDetails:{},assist:true}:readProfile();
  let active=null, frame=null, deadline=0, started=false;
  const receivedAttempts=new Set();
  function save(){
    if(owner)return;
    try{localStorage.setItem(key,JSON.stringify(profile));}catch{}
  }
  function close(){
    if(active===null)return;
    clearTimeout(deadline);
    frame?.remove();frame=null;active=null;started=false;
    panel.hidden=true;launch.hidden=false;onClose();
  }
  document.querySelector('#puzzle-close').addEventListener('click',close);
  launch.addEventListener('click',async()=>{
    if(active===null||frame)return;
    const level=active;
    const ownerFailures=0;
    launch.hidden=true;
    
    let graphics;
    try{graphics=await acquire();}
    catch(error){onError(error.message);close();return;}
    if(active!==level)return;
    frame=document.createElement('iframe');
    frame.borrowPuzzleGraphics=graphics;
    frame.title='Puzzelhof · Level '+active;
    receivedAttempts.clear();
    if(adaptiveLevels.has(active)){
      frame.bossRun={
        level, owner, failures:owner?ownerFailures:Math.max(0,Number(profile.failures[level])||0),
        animationReview:owner&&animationReview,
        assistanceEnabled:profile.assist,
        guideSeen:profile.guides[level]===true,
        lossDetail:profile.lossDetails[level]??null,
        markGuideSeen(){profile.guides[level]=true;save();},
        setAssistance(enabled){profile.assist=enabled===true;save();}
      };
    }
    frame.routeInventory={
      read:()=>({...profile.stock}),
      spend:id=>{
        if(!Object.hasOwn(profile.stock,id)||profile.stock[id]<1)return null;
        profile.stock[id]--;save();return {...profile.stock};
      }
    };
    frame.src='/clashgrid-lunara-speeltest/lunara/puzzelhof/?lantern='+active+'&gebied=tuinpoort&editie=twintig&puzzel=campagne-'+String(active).padStart(3,'0');
    launch.hidden=true;
    mount.append(frame);
    deadline=setTimeout(()=>{onError('Het puzzelbord reageert niet.');close();},25000);
  });
  addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
    const message=event.data;
    if(message?.level!==active)return;
    if(message.type==='lunara-puzzelhof-klaar'&&!started){
      clearTimeout(deadline);started=true;
      frame.contentWindow.postMessage({type:'lunara-puzzelhof-start',level:active,loadout:[]},location.origin);
    }else if(message.type==='lunara-puzzelhof-poging'&&started&&frame.bossRun){
      if(!['won','lost'].includes(message.outcome)||!/^[0-9a-f]{16}$/.test(message.attemptId)||
        receivedAttempts.has(message.attemptId))return;
      receivedAttempts.add(message.attemptId);
      if(!owner&&message.outcome==='lost'){
        profile.failures[active]=Math.min(999,(Number(profile.failures[active])||0)+1);
        const goals=Array.isArray(message.goals)?message.goals.slice(0,8).filter(x=>typeof x?.kind==='string'&&
          Number.isFinite(x.target)&&Number.isFinite(x.value)).map(({kind,target,value})=>({kind,target,value})):[];
        const hp=Number.isFinite(message.hp)?message.hp:null;
        const shield=Number.isFinite(message.shield)?message.shield:null;
        profile.lossDetails[active]={hp,shield,goals};
        frame.bossRun.lossDetail=profile.lossDetails[active];
        save();
      }
      const {level,outcome,turns,powers,combos,remainingMoves,hp,shield,support,difficulty,goals}=message;
      onAttempt({level,outcome,turns,powers,combos,remainingMoves,hp,shield,support,difficulty,goals,
        ownerExercise:owner,failures:owner?frame.bossRun.failures:profile.failures[active]??0});
    }else if(message.type==='lunara-puzzelhof-terug'){close();}
    else if(message.type==='lunara-puzzelhof-fout'){onError('Het bestaande puzzelbord kon niet laden.');close();}
    else if(message.type==='lunara-puzzelhof-voltooid'&&started&&Number.isInteger(message.stars)&&message.stars>=1&&message.stars<=3){
      const bossId=bossByLevel.get(active);
      if(bossId){
        if(frame.bossVictory!==bossId)return;
        delete frame.bossVictory;
        profile.defeated[active]=bossId;
      }
      const previous=profile.unlocked;
      profile.stars[active]=Math.max(profile.stars[active]??0,message.stars);
      if(adaptiveLevels.has(active)){
        profile.failures[active]=0;
        delete profile.lossDetails[active];
      }
      profile.unlocked=Math.min(39,Math.max(previous,active+1));save();
      onResult(active,previous,profile);
      frame.contentWindow.postMessage({type:'lunara-puzzelhof-beloning',level:active,dust:0},location.origin);
    }
  });
  return {profile, save, hasBossVictory(level){
    const bossId=bossByLevel.get(level);
    return Boolean(bossId&&profile.defeated[level]===bossId);
  }, get open(){return active!==null;}, show(level){
    if(active!==null||!owner&&level.level>profile.unlocked)return;
    active=level.level;label.textContent='Level '+active+' · '+level.title;panel.hidden=false;
    
    document.querySelector('#puzzle-start').focus();
  }};
}
