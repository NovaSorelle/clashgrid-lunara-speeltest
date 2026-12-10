import {lunaraSymbols} from '/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/wereldkoppeling.js';
import {goalInfo, jewelArt, jewelNames, starters} from './loadout.js';

const $ = id => document.getElementById(id);
const make = (tag, className, text) => {
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
};
const picture = url => Object.assign(make('img'),{src:url,alt:'',draggable:false});
const jewel = name => picture(`../v2/art/${name}.webp`);

// Inherits the campaign preparation contract from CLASHGRID/voorbereiding.js:
// open with supplied goals and counts, toggle a Set, call begin only on Start.
export function createPreparation(feedback,theme) {
  const dialog=$('level-prep'), items=$('prep-items'), start=$('prep-start'), close=$('prep-close');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let chosen=new Set(), begin, dismiss, closing=false;
  const reduced=()=>motion.matches||feedback.options.reduced;
  function animate(enter) {
    const open=[{opacity:0,transform:'translateY(12px) scale(.96)'},{opacity:1,transform:'none'}];
    return dialog.animate(enter?open:open.reverse(),{
      duration:reduced()?110:enter?395:245,easing:enter?'cubic-bezier(.16,.76,.2,1)':'ease-in',fill:'both',
    }).finished;
  }
  async function finish(launch) {
    if(!dialog.open||closing)return;
    closing=true;start.disabled=close.disabled=true;
    const selected=[...chosen];
    feedback.unlock();
    feedback.cue('garden',launch?'start':'close');
    await animate(false);
    dialog.close();
    for(const animation of dialog.getAnimations())animation.cancel();
    const next=launch?()=>begin(selected):dismiss;
    chosen.clear();
    next?.();
  }
  close.onclick=()=>void finish(false);
  start.onclick=()=>void finish(true);
  dialog.addEventListener('cancel',event=>{event.preventDefault();void finish(false);});
  return {
    open({index,plan,stars,stock,onStart,onDismiss}) {
      if(dialog.open)return;
      chosen=new Set();begin=onStart;dismiss=onDismiss;closing=false;start.disabled=close.disabled=false;
      $('prep-number').textContent='Level '+(index+1);
      $('prep-name').textContent=plan.name;
      $('prep-limit').textContent=plan.moves+' zetten';
      $('prep-stars').textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
      if(document.body.hasAttribute('data-maanpoort')){
        $('prep-stars').replaceChildren(...Array.from({length:3},(_,n)=>{
          const star=make('span','prep-star'+(n<stars?' is-earned':''),'★');
          star.setAttribute('aria-hidden','true');
          return star;
        }));
      }
      $('prep-stars').setAttribute('aria-label',stars+' van drie sterren behaald');
      $('prep-goals').replaceChildren(...plan.goals.map(goal=>{
        const color=plan.campaignSymbols?lunaraSymbols[goal.color]:goal.color;
        const [name,symbol]=goal.kind==='color'?[jewelNames[color]]:goalInfo[goal.kind];
        const row=make('li','prep-goal');
        const icon=goal.kind==='color'?
          (plan.campaignSymbols&&theme?jewel(theme.gems[goal.color]):jewel(jewelArt[color])):make('span','prep-symbol',symbol);
        icon.setAttribute('aria-hidden','true');
        row.append(icon,make('span','prep-goal-name',name),make('strong','prep-count',goal.target));
        return row;
      }));
      const help=$('prep-hint');
      help.textContent='Optioneel · verschijnt op het bord bij de start.';
      items.replaceChildren(...Object.entries(starters).map(([id,item])=>{
        const count=stock[item.stock], button=make('button','prep-booster');
        button.type='button';button.dataset.item=id;button.disabled=count<1;
        button.setAttribute('aria-pressed','false');
        button.setAttribute('aria-label',item.name+', '+count+' beschikbaar');
        const art=make('span','prep-booster-art'), badge=make('span','prep-stock',count);
        art.append(picture(`../puzzelhof/media/${item.art}.webp`),badge);
        button.append(art,make('span','prep-booster-label',item.name));
        button.onclick=()=>{
          if(closing)return;
          if(chosen.has(id))chosen.delete(id);else chosen.add(id);
          const enabled=chosen.has(id);
          button.setAttribute('aria-pressed',String(enabled));
          button.classList.remove('booster-spark');void button.offsetWidth;button.classList.add('booster-spark');
          help.textContent=enabled?item.description:chosen.size?'Geselecteerde boosters verschijnen op het bord.':'Optioneel · verschijnt op het bord bij de start.';
          feedback.unlock();
          feedback.cue('garden',enabled?'equip':'unequip');
        };
        return button;
      }));
      dialog.classList.toggle('prep-reduced',reduced());
      dialog.showModal();
      feedback.cue('garden','open');
      void animate(true);
    },
  };
}
