'use strict';

const Clashgrid = (() => {
  const size = 10;
  const height = 12;
  const positions = Array.from({length: size * height}, (_, index) => index);
  const row = index => Math.floor(index / size);
  const col = index => index % size;
  const adjacent = (a, b) => Math.abs(row(a) - row(b)) + Math.abs(col(a) - col(b)) === 1;
  const powerFactory = typeof module !== 'undefined' ? require('./clashgrid-powerups.js') :
    typeof ClashgridPowerUps === 'function' ? ClashgridPowerUps : null;
  const powers = powerFactory?.({positions, row, col, area});

  function seededRandom(seed) {
    const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    next.state = () => seed;
    return next;
  }

  function swap(board, a, b) {
    [board[a], board[b]] = [board[b], board[a]];
  }

  function runs(board) {
    const result = [];
    for (const start of positions) {
      const color = board[start];
      if (color == null) continue;
      for (const step of [1, size]) {
        const coordinate = step === 1 ? col(start) : row(start);
        if (coordinate && board[start - step] === color) continue;
        const limit = (step === 1 ? size : height) - coordinate;
        let length = 1;
        while (length < limit && board[start + length * step] === color) length++;
        if (length >= 3) result.push({step, cells: Array.from({length}, (_, offset) => start + offset * step)});
      }
    }
    return result;
  }

  const matches = board => new Set(runs(board).flatMap(run => run.cells));
  const fixed = (level, i) => level.ice[i] || level.block[i];

  function canSwap(level, a, b) {
    return adjacent(a, b) && level.board[a] != null && level.board[b] != null &&
      !fixed(level, a) && !fixed(level, b);
  }

  function combination(level, a, b) {
    const first = level.special[a];
    const second = level.special[b];
    return level.powerUps ? powers.canCombine(first, second) : first === 'prism' || second === 'prism' || Boolean(first && second);
  }

  function hint(level) {
    for (const a of positions) {
      for (const b of [a + 1, a + size]) {
        if (!canSwap(level, a, b)) continue;
        if (combination(level, a, b)) return [a, b];
        if (level.board[a] === level.board[b]) continue;
        swap(level.board, a, b);
        const targets = level.powerUps ? matchWave(level).targets : matches(level.board);
        const valid = level.powerUps ? targets.has(a) || targets.has(b) : targets.size > 0;
        swap(level.board, a, b);
        if (valid) return [a, b];
      }
    }
    return null;
  }

  function swapGems(level, a, b) {
    swap(level.board, a, b);
    swap(level.special, a, b);
  }

  function matchWave(level, preferred = []) {
    const groups = [];
    const patterns = runs(level.board);
    if (level.powerUps) for (const i of positions) {
      if (col(i) === size - 1 || row(i) === height - 1 || level.board[i] == null) continue;
      const square = [i, i + 1, i + size, i + size + 1];
      if (square.every(cell => level.board[cell] === level.board[i])) patterns.push({step: 0, cells: square});
    }
    for (const run of patterns) {
      const touching = groups.filter(group => run.cells.some(i => group.cells.has(i)));
      const cells = new Set([...run.cells, ...touching.flatMap(group => [...group.cells])]);
      const merged = [run, ...touching.flatMap(group => group.runs)];
      for (const group of touching) groups.splice(groups.indexOf(group), 1);
      groups.push({cells, runs: merged});
    }
    const targets = new Set();
    const creations = new Map();
    const formations = [];
    const matchKinds = [];
    for (const group of groups) {
      for (const i of group.cells) targets.add(i);
      const lines = group.runs.filter(run => run.step);
      const longest = lines.reduce((a, b) => !a || a.cells.length < b.cells.length ? b : a, null);
      const intersection = [...group.cells].find(i => {
        const horizontal = lines.find(run => run.step === 1 && run.cells.includes(i));
        const vertical = lines.find(run => run.step === size && run.cells.includes(i));
        if (!horizontal || !vertical) return false;
        const hasArm = ({cells}) => Math.max(cells.indexOf(i), cells.length - 1 - cells.indexOf(i)) >= 2;
        return !level.powerUps || hasArm(horizontal) || hasArm(vertical);
      });
      const span = longest?.cells.length ?? 0;
      const square = group.runs.find(run => run.step === 0);
      const type = span >= 5 ? 'prism' : intersection !== undefined ? 'nova' : span === 4 ?
        ((longest.step === 1) !== Boolean(level.powerUps) ? 'row' : 'column') : square ? 'butterfly' : null;
      const kind = level.powerUps && type === 'prism' ? 'five' : intersection !== undefined ? 'junction' :
        span >= 5 ? 'five' : span === 4 ? 'four' : square ? 'square' : 'three';
      matchKinds.push(kind);
      if (!type) continue;
      const nearest = type === 'butterfly' ? square.cells : longest.cells;
      const anchor = [...preferred, intersection, ...nearest, ...group.cells].find(i =>
        group.cells.has(i) && !fixed(level, i) && !level.special[i]);
      if (anchor !== undefined) {
        creations.set(anchor, type);
        formations.push({anchor, type, cells: [...group.cells]});
      }
    }
    return {targets, creations, matchKinds, formations};
  }

  function area(index, radius) {
    return positions.filter(i => Math.abs(row(i) - row(index)) <= radius && Math.abs(col(i) - col(index)) <= radius);
  }

  function effect(level, type, index, color = level.board[index]) {
    switch (type) {
      case 'row': return positions.filter(i => row(i) === row(index));
      case 'column': return positions.filter(i => col(i) === col(index));
      case 'nova': return area(index, 2);
      case 'prism': return positions.filter(i => level.board[i] === color);
      default: return [];
    }
  }

  function comboWave(level, a, b) {
    const first = level.special[a];
    const second = level.special[b];
    const targets = new Set([a, b]);
    let extra;
    if (first === 'prism' && second === 'prism') {
      extra = positions;
    } else if (first === 'prism' || second === 'prism') {
      const other = first === 'prism' ? b : a;
      extra = effect(level, 'prism', other);
      if (level.special[other]) extra = extra.flatMap(i => [i, ...effect(level, level.special[other], i)]);
    } else if (first === 'nova' && second === 'nova') {
      extra = area(b, 3);
    } else {
      const width = first === 'nova' || second === 'nova' ? 1 : 0;
      extra = positions.filter(i => Math.abs(row(i) - row(b)) <= width || Math.abs(col(i) - col(b)) <= width);
    }
    for (const i of extra) targets.add(i);
    return {targets, consumed: new Set([a, b])};
  }

  function applyWave(level, {targets, creations = new Map(), consumed = new Set(), transformed = new Set(),
    peelIce = false, powerEvents = []}) {
    const hittable = i => (level.board[i] != null || level.powerUps && level.block[i] && level.block[i] !== 'void') && !creations.has(i);
    const struck = new Set([...targets].filter(hittable));
    const triggered = [];
    const effects = [...powerEvents];
    const landings = new Set(effects.filter(event => event.type === 'butterfly').map(event => event.at));
    const claimed = new Set([...creations.keys(), ...consumed, ...transformed, ...landings]);
    for (const i of struck) {
      if (!level.special[i] || consumed.has(i) || transformed.has(i) || level.ice[i] > 1 ||
          ((peelIce || landings.has(i)) && level.ice[i]) || level.block[i]) continue;
      triggered.push(i);
      if (level.powerUps) {
        claimed.add(i);
        const actions = powers.single(level, level.special[i], i, level.board[i], claimed);
        for (const action of actions) {
          effects.push(action);
          if (action.type === 'butterfly') {
            claimed.add(action.at);
            landings.add(action.at);
          }
          for (const target of action.targets) if (hittable(target)) struck.add(target);
        }
      } else for (const target of effect(level, level.special[i], i)) {
        if (hittable(target)) struck.add(target);
      }
    }
    const removed = [];
    const uncovered = new Set();
    for (const i of struck) {
      if (level.ice[i] > 0) {
        level.ice[i]--;
        if (level.ice[i] > 0) continue;
        if (peelIce || landings.has(i)) {
          uncovered.add(i);
          continue;
        }
      }
      if (level.block[i]) {
        level.block[i] = null;
        if (level.board[i] != null && (peelIce || level.powerUps)) uncovered.add(i);
        continue;
      }
      level.collected[level.board[i]]++;
      level.board[i] = null;
      level.special[i] = null;
      removed.push(i);
    }
    for (const [i, type] of creations) level.special[i] = type;
    return {struck, removed, triggered, uncovered, powerEvents: effects};
  }

  function drop(level, held = new Set(), incoming) {
    const distance = Array(positions.length).fill(0);
    for (let column = 0; column < size; column++) {
      let bottom = height - 1;
      while (bottom >= 0) {
        const end = bottom * size + column;
        if (fixed(level, end) || held.has(end)) {
          bottom--;
          continue;
        }
        let top = bottom;
        while (top > 0) {
          const above = (top - 1) * size + column;
          if (fixed(level, above) || held.has(above)) break;
          top--;
        }
        let target = bottom;
        for (let source = bottom; source >= top; source--) {
          const from = source * size + column;
          if (level.board[from] == null) continue;
          const to = target * size + column;
          level.board[to] = level.board[from];
          level.special[to] = level.special[from];
          distance[to] = target - source;
          target--;
        }
        const gaps = target - top + 1;
        for (; target >= top; target--) {
          const i = target * size + column;
          const palette=level.refill?.colors;
          const draw = level.random();
          level.board[i] = level.chooseRefill
            ? level.chooseRefill(level, i, palette, draw)
            : palette ? palette[Math.floor(draw * palette.length)] : Math.floor(draw * 6);
          level.special[i] = null;
          distance[i] = gaps;
          incoming?.add(i);
        }
        bottom = top - 1;
      }
    }
    return distance;
  }

  function shuffle(level) {
    const movable = positions.filter(i => !fixed(level, i) && level.board[i] != null);
    const shuffled = movable.map(i => [level.board[i], level.special[i]]);
    for (let attempt = 0; attempt < 300; attempt++) {
      for (let i = shuffled.length - 1; i > 0; i--) swap(shuffled, i, Math.floor(level.random() * (i + 1)));
      const candidate = {...level, board: [...level.board], special: [...level.special]};
      movable.forEach((i, offset) => { [candidate.board[i], candidate.special[i]] = shuffled[offset]; });
      if ((level.powerUps ? matchWave(candidate).targets : matches(candidate.board)).size || !hint(candidate)) continue;
      level.board = candidate.board;
      level.special = candidate.special;
      return true;
    }
    return false;
  }

  function goalDetails(level) {
    const goals=level.goals||[{kind:level.goal,target:level.target,color:level.color}];
    return goals.map(goal=>{
      let value;
      if(goal.kind==='ice')value=(level.initialIce??goal.target)-level.ice.filter(Boolean).length;
      else if(goal.kind==='locks')value=(level.initialLocks??goal.target)-level.block.filter(type=>type==='chain'||type==='vine').length;
      else if(goal.kind==='color')value=level.collected[goal.color];
      else if(goal.kind==='score')value=level.score;
      else value=level.counters?.[goal.kind]||0;
      return {...goal,value:Math.min(goal.target,Math.max(0,value||0))};
    });
  }

  const goalProgress=level=>goalDetails(level).reduce((sum,goal)=>sum+goal.value,0);
  const isLine=type=>type==='row'||type==='column';

  function resolve(level, wave) {
    const frames = [];
    const snapshot = () => ({board: [...level.board], special: [...level.special], block: [...level.block], ice: [...level.ice]});
    while (wave.targets.size) {
      const before = snapshot();
      const hit = applyWave(level, wave);
      if(level.counters){
        level.counters.lineMade+=[...(wave.creations||[])].filter(([,type])=>isLine(type)).length;
        const fired=new Set([...hit.triggered,...(wave.consumed||[])]);
        const newLines = hit.powerEvents.filter(event => event.converted && isLine(event.type)).length;
        level.counters.lineFired+=[...fired].filter(i=>isLine(before.special[i])).length + newLines;
      }
      const points = hit.struck.size * 100 * (frames.length + 1);
      level.score += points;
      const cleared = level.powerUps ? snapshot() : undefined;
      const incoming = level.powerUps ? new Set() : undefined;
      const distance = drop(level, hit.uncovered, incoming);
      frames.push({before, matchKinds: wave.matchKinds || [], ...hit, points, distance, creations: [...(wave.creations || [])], combined: wave.consumed,
        formations: wave.formations || [], combo: wave.combo, incoming, cleared, after: snapshot()});
      const echoes = hit.powerEvents.filter(event => event.echo);
      const repeat = echoes.length ? powers.repeat(level, echoes) : null;
      wave = repeat?.targets.size ? repeat : matchWave(level);
    }
    return frames;
  }

  const energyRates = {ordinary:8, four:12, five:16, cascade:2, cascadeCap:6, cap:22};
  function moveEnergy(frames, origin) {
    if (origin !== 'player' || !frames?.length) return 0;
    const first = frames[0], kinds = first.matchKinds || [], r = energyRates;
    const base = first.combined ? r.ordinary : kinds.some(k=>k==='five'||k==='junction') ? r.five :
      kinds.includes('four') ? r.four : r.ordinary;
    const rounds = frames.slice(1).filter(f=>f.matchKinds?.length).length;
    return Math.min(r.cap, base + Math.min(r.cascadeCap, r.cascade * rounds));
  }

  const skillRules={
    path:{cap:6,hits:1},storm:{cap:2,hits:1,maxDistance:4},area:{cap:1,hits:1,radius:1},line:{cap:1,hits:1},double:{cap:3,hits:2},
    color:{cap:1,hits:1,perColor:8},plus:{cap:2,min:2,hits:1,radius:1},x:{cap:1,hits:1,radius:2},
    triple:{cap:2,hits:3},twins:{cap:2,hits:1,perColor:4}
  };
  function skillPlan(level, mode, anchors, axis='row') {
    const {cap,hits,radius,perColor}=skillRules[mode];
    const valid = i => Number.isInteger(i) && i>=0 && i<positions.length && level.board[i]!=null;
    const ordinary = i => valid(i) && !level.special[i] && !level.block[i];
    const colorMode = mode==='color' || mode==='twins';
    const chosen = [], targets = new Set(), colors = new Set();
    if(mode==='storm'){
      for(const a of anchors){
        if(chosen.length===2||!ordinary(a)||fixed(level,a)||chosen.includes(a))continue;
        if(chosen.length && (level.board[chosen[0]]===level.board[a] ||
          Math.abs(row(chosen[0])-row(a))+Math.abs(col(chosen[0])-col(a))>skillRules.storm.maxDistance))continue;
        chosen.push(a);
      }
      if(chosen.length===2){
        const preview={...level,board:[...level.board],special:[...level.special]};
        swapGems(preview,...chosen);
        const wave=matchWave(preview,[chosen[1],chosen[0]]);
        if(chosen.some(i=>wave.targets.has(i)))return {mode,chosen,targets:[...wave.targets],creations:[...wave.creations],cap,hits};
      }
      return {mode,chosen,targets:[],creations:[],cap,hits};
    }
    for (const a of anchors) {
      if(mode==='path' && chosen.length && !adjacent(chosen.at(-1),a))continue;
      if (chosen.length===cap || !valid(a) || chosen.includes(a)) continue;
      if (colorMode && (!ordinary(a) || colors.has(level.board[a]))) continue;
      chosen.push(a);
      if (colorMode) {
        colors.add(level.board[a]);
        const dist=i=>Math.abs(row(a)-row(i))+Math.abs(col(a)-col(i));
        positions.filter(i=>ordinary(i)&&level.board[i]===level.board[a])
          .sort((i,j)=>dist(i)-dist(j)||i-j).slice(0, perColor).forEach(i=>targets.add(i));
        continue;
      }
      for (const i of positions.filter(valid)) {
        const dy=Math.abs(row(i)-row(a)), dx=Math.abs(col(i)-col(a));
        if (mode==='area' && Math.max(dx,dy)<=radius || mode==='plus' && dx+dy<=radius ||
            mode==='line' && (axis==='row'?dy:dx)===0 || mode==='x' && dy===dx && dy<=radius ||
            (mode==='double'||mode==='triple'||mode==='path') && i===a) targets.add(i);
      }
    }
    return {chosen,targets:[...targets],cap,hits,incomplete:chosen.length<(skillRules[mode].min||1)};
  }

  function skillResolve(level,plan) {
    if(plan.incomplete)return [];
    if(plan.mode==='storm'){
      const checked=skillPlan(level,'storm',plan.chosen);
      if(!checked.targets.length)return [];
      swapGems(level,...checked.chosen);
      return resolve(level,matchWave(level,[checked.chosen[1],checked.chosen[0]]));
    }
    const frames=[], held=new Set();
    const snapshot=()=>({board:[...level.board],ice:[...level.ice],special:[...level.special],block:[...level.block]});
    for(let pulse=0;pulse<plan.hits;pulse++){
      const before=snapshot(), hit=applyWave(level,{targets:new Set(plan.targets),peelIce:true});
      for(const i of hit.uncovered)held.add(i);
      // Later pulses can land on an empty tile before the single refill.
      level.score+=hit.struck.size*100;
      frames.push({before,...hit,after:snapshot(),distance:positions.map(()=>0),creations:[],matchKinds:[],pulse});
    }
    if(!frames.length)return frames;
    const last=frames.at(-1);
    last.distance=drop(level,new Set([...held].filter(i=>level.board[i]!=null)));
    last.after=snapshot();
    return frames.concat(resolve(level,matchWave(level)));
  }

  function move(level, a, b) {
    if (!canSwap(level, a, b)) return null;
    swapGems(level, a, b);
    const combined = combination(level, a, b);
    const wave = combined ? (level.powerUps ? powers.combine(level, a, b) : comboWave(level, a, b)) : matchWave(level, [b, a]);
    if (!wave.targets.size || level.powerUps && !combined && !wave.targets.has(a) && !wave.targets.has(b)) {
      swapGems(level, a, b);
      return null;
    }
    if (level.moves !== null) level.moves--;
    if(level.counters)level.counters.matches++;
    return resolve(level, wave);
  }

  function activatePower(level, cell, color = level.board[cell]) {
    if (!level.powerUps || !level.special[cell] || fixed(level, cell)) return [];
    return resolve(level, powers.wave(powers.single(level, level.special[cell], cell, color), new Set([cell])));
  }

  return {size, height, positions, row, col, adjacent, swap, matches, hint, seededRandom,
    skillPlan, skillResolve, moveEnergy, energyRates, skillRules, fixed, canSwap, swapGems, matchWave, applyWave, drop, shuffle, area, goalDetails, goalProgress, resolve, move, activatePower};
})();

if (typeof module !== 'undefined') module.exports = Clashgrid;
