const $ = id => document.getElementById(id);
export {goalInfo,placeStarters} from './loadout.js';

export async function connectCampaignBoard(number) {
  const post = (type, details = {}) => window.parent.postMessage({type, level: number, ...details}, location.origin);
  const query=new URLSearchParams(location.search);
  const regional=query.get('gebied')==='tuinpoort';
  if (!Number.isInteger(number) || number < 1 || !regional && number > 5) return null;
  const shared=regional && query.get('editie')==='twintig'?await import('/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/wereldkoppeling.js'):null;
  if(shared && query.get('puzzel')!==shared.puzzleId(number))throw Error('Onjuiste koppeling tussen halte en puzzel.');
  const response = await fetch(shared?shared.puzzleBlock(number):regional?'/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/tuinroute/puzzels.json':'/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/levels.json');
  if (!response.ok) throw Error('De Lunara-levelgegevens konden niet worden gelezen.');
  const data=await response.json();
  let levels=data.levels;
  if (new URLSearchParams(location.search).get('gebied') === 'maanfontein') {
    const {fountainLevels} = await import('./fontein/campagne.js');
    levels = await fountainLevels(levels);
  }
  const plan = regional ? data[query.get('puzzel')] : levels[number-1];
  if (!plan) throw Error('Dit level is niet beschikbaar.');
  document.body.dataset.routeLevel = number;
  document.querySelector('.level h1').textContent = 'Level ' + number;
  document.title = `Lunara · Level ${number} · ${plan.name??plan.source.title}`;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/puzzle-route.css';
  document.head.append(css);
  function readSafeArea() {
    const root = document.documentElement;
    const outer = window.parent.getComputedStyle(window.parent.document.documentElement);
    for (const edge of ['top', 'bottom']) {
      root.style.setProperty('--game-safe-' + edge, outer.getPropertyValue('--route-safe-' + edge).trim() || '0px');
    }
  }
  readSafeArea();
  window.addEventListener('resize', readSafeArea);

  const result = $('result'), title = $('result-title');
  const stars = document.createElement('div'), reward = document.createElement('p');
  stars.className = 'victory-stars';
  reward.className = 'victory-reward';
  reward.setAttribute('role', 'status');
  title.after(stars, reward);
  const exit = dialog => {
    const button = document.createElement('button');
    button.className = 'plate route-exit';
    button.type = 'button';
    button.textContent = 'Terug naar de tuin';
    button.onclick = () => post('lunara-puzzelhof-terug');
    dialog.append(button);
    return button;
  };
  const resultExit = exit(result);
  exit($('menu'));
  let started=false, startHandler;
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if(event.data?.level!==number)return;
    if(event.data.type==='lunara-puzzelhof-start'&&!started){
      started=true;
      startHandler?.(event.data.loadout);
      return;
    }
    if(event.data.type!=='lunara-puzzelhof-beloning')return;
    const dust = event.data.dust;
    if (!Number.isInteger(dust) || dust < 0 || !result.open) return;
    const regionEnd=regional&&number===(query.get('editie')==='twintig'?20:Object.keys(data).length);
    const note=query.has('wereldcore')&&number===21?'De Maanfontein bereikt':
      regionEnd?(query.get('editie')==='twintig'?'Doorgang naar De Maanfontein ontgrendeld':'Laatste speelbare halte voltooid'):
      number<5?'Level '+(number+1)+' geopend':'Introductieroute voltooid';
    reward.textContent = dust ? `+${dust} maanstof · ${note}`
      : 'Je beste score in sterren is opgeslagen.';
  });
  return {
    plan,
    onStart(callback){startHandler=callback;},
    inventory:()=>window.frameElement?.routeInventory?.read(),
    spend:id=>window.frameElement?.routeInventory?.spend(id),
    ready: () => post('lunara-puzzelhof-klaar'),
    error: () => post('lunara-puzzelhof-fout'),
    finish(won, count) {
      result.dataset.victory = String(won);
      stars.textContent = won ? '★'.repeat(count) + '☆'.repeat(3 - count) : '';
      stars.setAttribute('aria-label', won ? count + ' sterren' : '');
      reward.textContent = won ? 'Beloning vastleggen…' : 'Probeer het level opnieuw.';
      $('replay').hidden = won;
      if (won) {
        resultExit.focus();
        post('lunara-puzzelhof-voltooid', {stars: count});
      }
    },
  };
}
