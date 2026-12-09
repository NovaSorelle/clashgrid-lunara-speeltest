// The engine remains responsible for gravity, matches and committed moves.
// Assistance ranks visible information and can bias a bounded number of draws.
const STRIDE = 10, HEIGHT = 12;
const cells = Array.from({length:STRIDE*HEIGHT}, (_, index)=>index);
const locks = new Set(['vine','chain']);
const index = (x,y) => y>=0 && y<HEIGHT && x>=0 && x<STRIDE ? y*STRIDE+x : -1;
const neighbors = cells.map(cell=>{
  const x = cell % STRIDE, y = Math.floor(cell / STRIDE);
  return [index(x-1,y), index(x+1,y), index(x,y-1), index(x,y+1)].filter(i=>i>=0);
});
const linesAndSquares = cells.map(cell=>{
  const x=cell%STRIDE,y=Math.floor(cell/STRIDE);
  const shapes=[];
  for(const [dx,dy] of [[1,0],[0,1]]) {
    for(let offset=0;offset<3;offset++){
      shapes.push([0,1,2].map(n=>index(x+(n-offset)*dx,y+(n-offset)*dy)));
    }
  }
  for(const left of [x-1,x]) for(const top of [y-1,y]) {
    shapes.push([index(left,top),index(left+1,top),index(left,top+1),index(left+1,top+1)]);
  }
  return shapes.filter(shape=>shape.every(i=>i>=0));
});

const blocked = (level,cell)=>level.block[cell] || level.ice[cell];
function relevantTile(level, cell, color) {
  if ((level.block[cell]==='void') || color===null) return false;
  return level.goals.some(goal=>
    (goal.kind==='locks' && locks.has(level.block[cell])) ||
    (goal.kind==='ice' && level.ice[cell]>0) ||
    (goal.kind==='color' && goal.color===color && level.collected[color]<goal.target));
}

export function lossPriority(loss, guardian) {
  const relevantGoals = Array.isArray(loss?.goals) ? loss.goals.filter(x => Number.isFinite(x.target) && Number.isFinite(x.value) && x.target>0) : [];
  const remaining = relevantGoals.reduce((sum,g)=>sum + Math.max(0, Math.min(1,1-g.value/g.target)), 0);
  const hp = guardian && Number.isFinite(loss?.hp) ? Math.max(0,Math.min(1,loss.hp/guardian.maxHp)) : 0;
  if (remaining > .08 && remaining >= hp*.68) return 'objective';
  if (hp > .12) return 'damage';
  return 'balanced';
}

export function refillOpportunity(level,cell,color,priority='balanced') {
  if (!linesAndSquares[cell] || level.block[cell]==='void') return 0;
  let best=0;
  for (const shape of linesAndSquares[cell]) {
    const others=shape.filter(i=>i!==cell);
    if(others.some(i=>level.board[i]==null||level.block[i]==='void'))continue;
    const gaps=others.filter(i=>level.board[i]!==color);
    // Never give a bonus for an immediate forced match or square.
    if(!gaps.length)return 0;
    if(gaps.length>1)continue;
    const gap=gaps[0];
    if(blocked(level,gap))continue;
    const from=neighbors[gap].find(i=>!shape.includes(i)&&!blocked(level,i)&&level.board[i]===color);
    if(from===undefined)continue;
    const target=shape.some(i=>relevantTile(level,i,color));
    const choice=target?(priority==='objective'?1:.94):shape.length>3?(priority==='damage'?.91:.8):.48;
    best=Math.max(best,choice);
  }
  return best;
}

export function refillSelector(level,cell,palette,draw) {
  const assist = level.assistance;
  const ordinary=palette[Math.floor(draw*palette.length)];
  if (assist.opportunitiesLeft<=0) return ordinary;
  const opportunities=palette.map(color=>refillOpportunity(level,cell,color,assist.priority));
  if(!opportunities.some(Boolean))return ordinary;
  // The draw budget counts eligible draws, independent of which colour wins.
  assist.opportunitiesLeft--;
  assist.opportunities++;
  const weights=opportunities.map(opportunity=>1+opportunity*assist.strength);
  const sum=weights.reduce((a,b)=>a+b,0);
  let sample=draw*sum;
  for(const [i,weight] of weights.entries()) {
    sample -= weight;
    if(sample<0)return palette[i];
  }
  return palette.at(-1);
}

export function refillOnTurn(level) {
  if(level.assistance?.approach==='opportunity')
    level.assistance.opportunitiesLeft=level.assistance.drawBudget;
}

function firstWave(engine,powers,state,a,b) {
  if (powers?.canCombine(state.special[a],state.special[b])) return powers.combine(state,a,b);
  const wave = engine.matchWave(state,[b,a]);
  return wave.targets.has(a) || wave.targets.has(b) ? wave : null;
}

function moveReason(detail, boss) {
  if(detail.shieldBreak)return 'Deze wissel kan het waterschild doorbreken.';
  if(detail.objectives)return 'Deze wissel raakt direct een openstaand doel.';
  if(detail.combo)return 'Combineer deze power-ups voor extra impact.';
  if(detail.formation)return 'Met deze wissel kun je een power-up maken.';
  if(detail.shieldHit&&boss?.shield)return 'Met deze wissel kun je het waterschild raken.';
  return 'Deze wissel maakt een match.';
}
export function strategicHint(engine,powers,level,{boss,priority='balanced',rules}={}) {
  const probe={...level,board:[...level.board],special:[...level.special]};
  let best=null,strategicOptions=0,legalOptions=0;
  for(const a of engine.positions) for(const b of [a+1,a+engine.size]) {
    if(!engine.canSwap(probe,a,b))continue;
    if(probe.board[a]===probe.board[b]&&!probe.special[a]&&!probe.special[b])continue;
    engine.swapGems(probe,a,b);
    try {
      const wave=firstWave(engine,powers,probe,a,b);
      if(!wave)continue;
      legalOptions++;
      const combo=Boolean(wave.combo);
      const objectives=[...wave.targets].filter(i=>relevantTile(probe,i,probe.board[i])).length;
      const formation=wave.creations?.size||0;
      const kind=wave.matchKinds?.includes('five')||wave.matchKinds?.includes('junction')?'five':
        wave.matchKinds?.includes('four')?'four':'match';
      const first=combo?rules?.combo:wave.consumed?.size?rules?.power:rules?.[kind];
      // This is a conservative estimate from the initial wave only.
      const estimate=(first||0)+[...wave.targets].filter(i=>probe.board[i]!=null&&!blocked(probe,i)).length*(rules?.removed||0);
      const shieldBreak=Boolean(boss?.shield && estimate>=boss.shield);
      const detail={pair:[a,b],combo,objectives,formation,shieldBreak,shieldHit:estimate>0};
      if(objectives||combo||formation||shieldBreak)strategicOptions++;
      const score=objectives*(priority==='objective'?13:9)+Number(combo)*10+
        formation*7+Number(shieldBreak)*9+estimate*(priority==='damage'?.33:.21)+wave.targets.size*.08;
      if(best===null||score>best.score)best={...detail,score};
    } finally {engine.swapGems(probe,a,b);}
  }
  if(best===null)return null;
  return {...best,legalOptions,strategicOptions,text:moveReason(best,boss)};
}
