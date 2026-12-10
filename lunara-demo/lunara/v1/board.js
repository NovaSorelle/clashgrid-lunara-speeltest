import {jewels} from './jewels.js';

const el=id=>document.getElementById(id);
function node(tag,text,className){
  const item=document.createElement(tag);
  if(text)item.textContent=text;
  if(className)item.className=className;
  return item;
}
function image(src,alt=''){
  const img=new Image();
  img.src=src;img.alt=alt;
  img.draggable=false;
  return img;
}

export function puzzle(images, onWin, react, definitions=jewels) {
  const engine=Clashgrid, board=el('board');
  const boosters={hammer:'Hamer',bomb:'Bom',shuffle:'Schudden'};
  let state, definition, tiles, active, selected, equipped, finished, start, swallow;
  function render(note, hit){
    el('moves').textContent=state.moves;
    el('goals').replaceChildren(...engine.goalDetails(state).map(goal=>{
      const chip=node('span','','goal');
      const label=definitions[goal.color]?.name ?? (goal.kind==='score'?'punten':'lijnstenen');
      if(goal.kind==='color')chip.append(image(images[goal.color],label));
      chip.append(node('span',goal.value+'/'+goal.target+(goal.kind==='color'?'':' '+label)));
      chip.setAttribute('aria-label',label+' '+goal.value+' van '+goal.target);
      return chip;
    }));
    for(const [cell,{button,icon,layer}] of tiles){
      const stone=definitions[state.board[cell]];
      icon.hidden=!stone;
      if(stone&&icon.dataset.stone!==stone.id){icon.src=images[state.board[cell]];icon.dataset.stone=stone.id;}
      button.classList.toggle('ice',Boolean(state.ice[cell]));
      button.classList.toggle('block',Boolean(state.block[cell]));
      button.classList.remove('matched');
      if(hit?.has(cell)){void button.offsetWidth;button.classList.add('matched');}
      button.disabled=finished||(!stone&&!state.block[cell]);
      button.setAttribute('aria-pressed',String(cell===selected));
      button.setAttribute('aria-label',[
        stone?.name??'Leeg',state.ice[cell]&&'ijs',state.block[cell]&&'obstakel',state.special[cell]&&'lijnsteen',
        'rij '+(engine.row(cell)+1),'kolom '+(engine.col(cell)+1),
      ].filter(Boolean).join(', '));
      layer.textContent=state.block[cell]?'✥':state.special[cell]==='row'?'↔':state.special[cell]==='column'?'↕':'';
    }
    for(const btn of el('boosters').children){
      const key=btn.dataset.booster;
      btn.textContent=boosters[key]+' · '+state.boosters[key];
      btn.disabled=finished||!state.boosters[key];
      btn.setAttribute('aria-pressed',String(equipped===key));
    }
    el('message').textContent=note??'';
  }
  function settle(frames){
    selected=null;equipped=null;
    const hit=new Set(frames.flatMap(frame=>[...(frame.struck??[])]));
    if(engine.goalDetails(state).every(goal=>goal.value>=goal.target)){
      finished=true;react('win');onWin(active,state.moves,definition.moves);render('Level voltooid',hit);
    }else if(state.moves<1){
      finished=true;react('sad');render('Je zetten zijn op.',hit);
    }else{
      if(frames.length>1||frames.some(frame=>frame.matchKinds.some(kind=>kind!=='three')))react('happy');
      if(!engine.hint(state))engine.shuffle(state);
      render('',hit);
    }
  }
  function move(a,b){
    if(finished||!tiles.has(b)||!engine.adjacent(a,b))return;
    const frames=engine.move(state,a,b);
    if(frames)settle(frames);
    else {selected=null;render('Die wissel maakt geen match.');}
  }
  function select(cell){
    if(finished)return;
    if(equipped){
      const targets=equipped==='bomb'?engine.area(cell,1):[cell];
      state.boosters[equipped]--;
      settle(engine.resolve(state,{targets:new Set(targets),peelIce:true}));
    }else if(selected!==null&&engine.adjacent(selected,cell))move(selected,cell);
    else {selected=selected===cell?null:cell;render();}
  }
  function reset(){
    state=structuredClone(definition);state.random=engine.seededRandom(state.seed);
    selected=null;equipped=null;finished=false;start=null;
    react('idle');render();
  }
  function open(level,index,name){
    active=index;definition=level;tiles=new Map();
    el('turns').hidden=el('goals').hidden=el('boosters').hidden=el('retry').hidden=false;
    el('level-label').textContent='Level '+(index+1);
    el('board-title').textContent=name;
    board.style.gridTemplateColumns='repeat('+level.shape.cols+',minmax(0,1fr))';
    board.style.setProperty('--columns',level.shape.cols);
    board.parentElement.style.setProperty('--board-cols',level.shape.cols);
    board.replaceChildren();
    for(let y=0;y<level.shape.rows;y++)for(let x=0;x<level.shape.cols;x++){
      const cell=y*engine.size+x;
      const button=node('button','','cell'), icon=new Image(), layer=node('span','','layer');
      icon.alt='';icon.draggable=false;button.type='button';button.dataset.cell=cell;button.append(icon,layer);
      button.onclick=event=>{if(event.detail&&swallow===cell){swallow=null;return;}select(cell);};
      button.onpointerdown=event=>{
        swallow=null;
        if(equipped)return;
        start={x:event.clientX,y:event.clientY,id:event.pointerId};
        button.setPointerCapture(event.pointerId);
      };
      button.onpointercancel=()=>{start=null;};
      button.onpointerup=event=>{
        if(start?.id!==event.pointerId)return;
        const x=event.clientX-start.x,y=event.clientY-start.y;start=null;
        if(Math.max(Math.abs(x),Math.abs(y))<14)return;
        swallow=cell;move(cell,cell+(Math.abs(x)>Math.abs(y)?Math.sign(x):Math.sign(y)*engine.size));
      };
      tiles.set(cell,{button,icon,layer});board.append(button);
    }
    el('boosters').replaceChildren(...Object.keys(boosters).map(key=>{
      const button=node('button');
      button.type='button';button.dataset.booster=key;
      button.onclick=()=>{
        if(key==='shuffle'){
          if(engine.shuffle(state)){state.boosters[key]--;equipped=null;render('Stenen geschud.');}
          else render('Schudden lukt hier niet.');
        }else {equipped=equipped===key?null:key;selected=null;render(equipped?'Kies een vak voor '+boosters[equipped].toLowerCase()+'.':'');}
      };
      return button;
    }));
    reset();
  }
  function example(){
    el('level-label').textContent='Speelstenen';
    el('board-title').textContent='Lunara’s collectie';
    el('turns').hidden=el('goals').hidden=el('boosters').hidden=el('retry').hidden=true;
    el('message').textContent='Vergelijk de zes vormen op speelmaat.';
    board.style.gridTemplateColumns='repeat(6,minmax(0,1fr))';
    board.style.setProperty('--columns',6);
    board.parentElement.style.setProperty('--board-cols',6);
    const pattern=[0,1,2,3,4,5,3,5,0,4,1,2,4,2,1,0,5,3,1,4,3,5,2,0];
    board.replaceChildren(...pattern.map(i=>{
      const cell=node('span','','cell sample-cell');cell.append(image(images[i],definitions[i].name));return cell;
    }));
    react('idle');
  }
  el('retry').onclick=reset;
  return {open,example};
}
