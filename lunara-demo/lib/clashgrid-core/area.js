import {environmentalAudio} from './environment-audio.js';

export function areaPresentation(world,feedback){
  const title=document.getElementById('scene-title');
  const original=title.innerHTML;
  let previous,animation,visible=true;
  const transition=world.transition;
  const audio=environmentalAudio(feedback,transition);
  function titleSweep(plate){
    const sweep=document.createElement('span');
    sweep.setAttribute('aria-hidden','true');
    sweep.style.cssText='position:absolute;inset:10% 1% 2%;border-radius:46%;pointer-events:none;mix-blend-mode:screen;'+
      'background:linear-gradient(116deg,transparent 30%,#e6a3ff17 43%,#ffd98090 49%,#fff5ceaa 51%,transparent 61%);background-size:258% 100%';
    plate.append(sweep);
    sweep.animate([{opacity:0,backgroundPosition:'110% 0'},{opacity:.87,offset:.29},
      {opacity:.68,offset:.69},{opacity:0,backgroundPosition:'-42% 0'}],{duration:1420,easing:'ease-in-out'}).finished.then(()=>sweep.remove());
    const shimmer=title.animate([{textShadow:'0 0 0 #f7c68000'},{textShadow:'0 0 14px #ffe4a0,0 1px 3px #a3510c',offset:.27},
      {textShadow:'0 0 24px #dca2fcb0,0 1px 4px #331e25',offset:.57},{textShadow:'0 1px #6b331c,0 2px 3px #190f22'}],
    {duration:1055,delay:480,easing:'ease-out'});
    return shimmer;
  }
  return {
    select(index,animate=true){
      const area=world.areas.find(area=>index+1>=area.first&&index+1<=area.last);
      if(!area||previous===area.id)return;
      const changed=Boolean(previous);
      previous=area.id;
      audio.setArea(area.audio,world.environment?.themes?.[area.id]?.music);
      if(transition)document.dispatchEvent(new CustomEvent('clashgrid:area-transition',{
        detail:{id:area.id,first:area.first,last:area.last,environment:area.environment??null,animate:changed&&animate},
      }));
      animation?.cancel();
      const soft=feedback.options.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
      const plate=title.closest('.intro');
      if(changed&&animate&&!soft){
        const ghost=title.cloneNode(true);
        ghost.removeAttribute('id');ghost.setAttribute('aria-hidden','true');
        ghost.style.cssText='position:absolute;inset:0;display:grid;align-content:center;justify-items:center;pointer-events:none';
        plate.append(ghost);
        ghost.animate([{opacity:1,filter:'brightness(1.3)'},{opacity:.76,filter:'brightness(2) blur(.8px)',offset:.42},
          {opacity:0,filter:'brightness(2.4) blur(6px)',transform:'translateY(-9px)'}],{duration:540,fill:'forwards'}).finished.then(()=>ghost.remove());
        for(let i=0;i<(transition?32:16);i++){
          const spark=document.createElement('span');
          const angle=i*2.39996,x=Math.cos(angle),y=Math.sin(angle);
          spark.setAttribute('aria-hidden','true');
          spark.style.cssText='position:absolute;border-radius:50%;width:4px;height:4px;left:50%;top:51%;pointer-events:none;color:'+
            (i%3?'#ffe9a8':'#e296ff')+';background:currentColor;box-shadow:0 0 7px currentColor';
          plate.append(spark);
          spark.animate([{opacity:0,transform:'scale(.3)'},{opacity:1,offset:.21},
            {opacity:0,transform:'translate('+x*(74+i*2)+'px,'+y*(23+i*.9)+'px) scale(.1)'}],
            {duration:725+i*21,delay:i*19,fill:'both',easing:'ease-out'}).finished.then(()=>spark.remove());
        }
      }
      if(index+1<=world.areas[0].last)title.innerHTML=original;
      else title.textContent=area.title;
      title.dataset.area=area.id;
      if(!changed||!animate)return;
      if(transition)audio.announce('passage');
      else feedback.cue('garden','arrive');
      animation=title.animate(soft?[{opacity:.68},{opacity:1}]:[
        {opacity:0,filter:'brightness(2) drop-shadow(0 0 14px #f4c38f)'},
        {opacity:.05,offset:.30},
        {opacity:1,filter:'brightness(1.65) drop-shadow(0 0 17px #eabdff)',offset:.53},
        {opacity:1,filter:'none'},
      ],{duration:soft?310:1120,easing:'ease-out'});
      if(!soft)plate.animate([{filter:'drop-shadow(0 0 13px #dca549) brightness(1.41)'},{filter:'drop-shadow(0 3px 4px #190c27b0)'}],{duration:1250,easing:'ease-out'});
      if(transition&&!soft)titleSweep(plate);
    },
    unlock(){audio.unlock()},
    celebrate(){audio.celebrate();},
    cue(kind){audio.announce(kind);},
    step(){audio.step();},
    mute(muted){visible=!muted;audio.visible(visible);},
    update(distance){audio.distance(distance);},
  };
}

