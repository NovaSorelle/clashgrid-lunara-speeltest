export function renderJournal(build, enabled) {
  if (!enabled) return null;
  const prefix='clashgrid-render:'+build+':';
  const id=()=>globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2);
  let tab=id(),previous=null,available=true;
  try {
    tab=sessionStorage.getItem(prefix+'tab')??tab;
    sessionStorage.setItem(prefix+'tab',tab);
    previous=JSON.parse(window.lunaraDemoStorage.getItem(prefix+tab)??'null');
    if(!previous&&performance.getEntriesByType('navigation')[0]?.type==='reload'){
      const recent=window.lunaraDemoStorage.getItem(prefix+'recent');
      if(recent&&recent!==tab){
        const candidate=JSON.parse(window.lunaraDemoStorage.getItem(prefix+recent)??'null');
        if(candidate?.end===null&&Date.now()-candidate.start<30*60*1000)previous={...candidate,tabUncertain:true};
      }
    }
  } catch { available=false; }
  const navigation=performance.getEntriesByType('navigation')[0]?.type??'onbekend';
  const loadType=previous&&!previous.end?'herstart zonder afsluitmarkering':navigation==='reload'?'normaal herladen':navigation;
  const run={id:id(),start:Date.now(),end:null,navigation,loadType,events:[],incidents:[],sample:null,benchmark:null,
    previous:previous?{id:previous.id,start:previous.start,end:previous.end,events:previous.events,sample:previous.sample,
      incidents:previous.incidents??[],benchmark:previous.benchmark,tabUncertain:previous.tabUncertain??false}:null};
  let lastSample=-Infinity;
  function flush(){
    if(!available)return;
    try { window.lunaraDemoStorage.setItem(prefix+tab,JSON.stringify(run));window.lunaraDemoStorage.setItem(prefix+'recent',tab); }
    catch { available=false; }
  }
  function mark(phase, detail={}){
    const event={...detail,phase,at:Date.now()};
    run.events.push(event);
    if(run.events.length>36)run.events.shift();
    if(/^(contextverlies|context hersteld|weergaveherstel geblokkeerd|shader|lichtprobe)$/.test(phase)){
      run.incidents.push(event);
      if(run.incidents.length>24)run.incidents.shift();
    }
    flush();
  }
  mark('document-start',{navigation,loadType});
  window.addEventListener('pagehide',event=>{
    run.end=event.persisted?'bfcache':'pagehide';mark('pagehide',{persisted:event.persisted});
  });
  window.addEventListener('pageshow',event=>{
    if(event.persisted){run.end=null;mark('bfcache-hervat');}
  });
  document.addEventListener('visibilitychange',()=>mark('zichtbaarheid',{state:document.visibilityState}));
  return {
    mark,
    sample(next){const now=performance.now();if(now-lastSample<6000)return;lastSample=now;run.sample=next;flush();},
    benchmark(result){run.benchmark=result;flush();},
    read(){return {available,run,interpretation:'Een ontbrekende pagehide is een aanwijzing voor onderbreking. Een browserpagina kan de reden van WebContent-procesbeëindiging niet vaststellen.'};},
  };
}
