import { bombEffect } from './bomb-vfx.js';
import { powerEffect, powerTime } from './power-vfx.js';
import { playBoosterEffect } from './booster-vfx.js';
import { animateEffect } from './effects-clock.js';
import { crystalWave } from './crystal-impact.js';
import { scoreForPower, powerHitTime } from '../../lib/clashgrid-vfx/earned-score.js';
import { renderEarnedScore } from '../../lib/clashgrid-vfx/earned-render.js';
import { enchantedWind } from '../../lib/clashgrid-vfx/enchanted-wind.js';
import { revealPrism } from '../../lib/clashgrid-vfx/prism-reveal.js';
import { crestCanvas } from './power-art.js';

const jewelLight = ['#ffc660', '#be5bff', '#ff84c2', '#4df4ff', '#81fa73', '#6999ff'];
const theme = {gold: '#ffcb65', violet: '#ae61f5', lunar: '#e5ccff',
  rainbow: ['#ff75bb', '#b580ff', '#76b4ff', '#5aebd9', '#b9f386', '#ffd376']};
const jewelShadow = 'drop-shadow(0 2px 2px #180e22a8)';

export function createBoardMotion(board, cells, engine, showPieces, feedback) {
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = {get matches() { return feedback.previewReduced ?? (media.matches || feedback.options.reduced); }};
  const fx = document.createElement('div');
  fx.className = 'board-effects';
  fx.setAttribute('aria-hidden', 'true');
  board.parentElement.append(fx);
  const hammerStage = document.createElement('div');
  hammerStage.className = 'hammer-stage';
  hammerStage.setAttribute('aria-hidden', 'true');
  board.parentElement.append(hammerStage);
  const shell = board.parentElement, border = shell.querySelector('.frame');
  let recoilCopy;

  function shake(strength, tint = '#ffe1a0', axis) {
    if (reduced.matches || recoilCopy?.isConnected) return;
    const film = document.createElement('div');
    film.className = 'board-recoil';
    film.setAttribute('aria-hidden', 'true');
    const visualBoard = board.cloneNode(true), visualFrame = border.cloneNode(true);
    visualBoard.removeAttribute('id');
    visualBoard.querySelector('.board-effects')?.remove();
    visualBoard.inert = true;
    film.append(visualFrame, visualBoard);
    shell.append(film);
    recoilCopy = film;
    shell.classList.add('recoiling');
    const duration = strength > 6 ? 188 : 142;
    const directional = axis === 0 || axis === 1;
    const offset = (x, y, angle = 0) => {
      if (axis === 0) return `translate(${x * strength}px, 0)`;
      if (axis === 1) return `translate(0, ${x * strength}px)`;
      return `translate(${x * strength}px,${y * strength}px)${angle ? ' rotate(' + angle + 'deg)' : ''}`;
    };
    const animation = animateEffect(film, [
      {transform: 'translate(0,0)'},
      {transform: offset(-1, .55, -.65), offset: .14},
      {transform: offset(.80, -.35, .36), offset: .34},
      {transform: offset(-.42, .26), offset: .56},
      {transform: offset(.20, -.12), offset: .75},
      {transform: 'translate(0,0)'},
    ], {duration: directional ? Math.min(duration, 140) : duration, easing: 'linear'});
    animateEffect(visualFrame, [
      {filter: `drop-shadow(0 0 ${strength * 2}px ${tint}) brightness(${1 + strength / 19})`},
      {filter: 'drop-shadow(0 4px 7px #160c21ad) brightness(1)'},
    ], {duration: duration + 40});
    void animation.finished.finally(() => {
      film.remove();
      shell.classList.remove('recoiling');
    }).catch(() => {});
  }

  function syncRecoil(hit) {
    if (!recoilCopy?.isConnected) return;
    const visualTile = recoilCopy.querySelector(`[data-cell="${hit}"]`), tile = cells.get(hit).button;
    visualTile.dataset.ice = tile.dataset.ice;
    visualTile.dataset.lock = tile.dataset.lock;
    visualTile.querySelector('.gem').classList.toggle('empty', tile.querySelector('.gem').classList.contains('empty'));
  }

  function phase(name) {
    board.dataset.phase = name;
  }

  async function play(elements, frames, duration, easing = 'ease-out') {
    const active = elements.map((element, index) => animateEffect(element,
      typeof frames === 'function' ? frames(index) : frames, {duration, easing, fill: 'both'}));
    try {
      await Promise.all(active.map(animation => animation.finished));
    } finally {
      for (const animation of active) animation.cancel();
    }
  }

  async function exchange(a, b, returns = false) {
    feedback.cue('swap', 'game');
    const first = cells.get(a), second = cells.get(b);
    const gems = [first.gem, second.gem];
    const from = first.button.getBoundingClientRect(), to = second.button.getBoundingClientRect();
    const dx = to.left - from.left, dy = to.top - from.top;
    const atRest = {transform: 'translate(0, 0)'};
    function slide(reverse) {
      return play(gems, i => {
        if (reduced.matches) return [{opacity: .62}, {opacity: 1}];
        const sign = i ? -1 : 1;
        const atOther = {transform: `translate(${dx * sign}px, ${dy * sign}px)`};
        const passing = {transform: `translate(${dx * sign / 2 + Math.sign(dy) * sign * 2}px, ${dy * sign / 2 - Math.sign(dx) * sign * 2}px) scale(${i ? .92 : 1.06})`};
        return reverse ? [atOther, passing, atRest] : [atRest, passing, atOther];
      }, reduced.matches ? 70 : reverse ? 125 : 150, 'cubic-bezier(.27,.2,.3,1)');
    }
    for (const gem of gems) gem.classList.add('in-motion');
    try {
      phase('swap');
      await slide(false);
      if (returns) {
        feedback.cue('return', 'game');
        phase('return');
        await slide(true);
      }
    } finally {
      for (const gem of gems) gem.classList.remove('in-motion');
    }
  }

  function jewelPosition(cell, box) {
    const tile = cells.get(cell).button.getBoundingClientRect();
    return {x: tile.left - box.left + tile.width / 2, y: tile.top - box.top + tile.height / 2, size: tile.width};
  }

  async function windExchange(a, b, afterSwap) {
    const box = hammerStage.getBoundingClientRect();
    const pair = [a, b].map(cell => ({gem: cells.get(cell).gem, point: jewelPosition(cell, box)}));
    for (const {gem} of pair) gem.classList.add('in-motion');
    phase('wind-swap');
    try {
      await enchantedWind(hammerStage, pair, {reduced: reduced.matches, animate: animateEffect, cue: feedback.cue,
        onLand: () => showPieces(afterSwap, [a, b])});
    } finally {
      for (const {gem} of pair) gem.classList.remove('in-motion');
    }
  }

  function prismTargets(events, hits, position, launch) {
    const prism = events.find(event => event.type === 'prism' || event.type === 'spectrum');
    if (!prism) return;
    const affected = new Set(prism.targets);
    const targets = hits.filter(hit => hit.breaks && affected.has(hit.cell))
      .map(hit => ({...hit, gem: cells.get(hit.cell).gem}));
    if (!targets.length) return;
    const lit = new Set([prism.from, ...targets.map(hit => hit.cell)]);
    const otherGems = [...cells].filter(([cell, {gem}]) => !lit.has(cell) && !gem.classList.contains('empty'))
      .map(([, {gem}]) => gem);
    return revealPrism(hammerStage, position(prism.from), targets, otherGems, {
      launch, reduced: reduced.matches, animate: animateEffect,
    });
  }

  async function clearWave(frame, speed, depth) {
    const struck = [...new Set([...frame.struck, ...frame.creations.map(([cell]) => cell)])]
      .filter(cell => frame.before.board[cell] != null);
    const hits = struck.map(cell => {
      const {gem, stone} = cells.get(cell);
      const color = jewelLight[frame.before.board[cell]];
      const tint = document.createElement('span');
      tint.className = 'jewel-light';
      tint.style.setProperty('--facet-color', color);
      tint.style.setProperty('--jewel-alpha', `url("${stone.src}")`);
      gem.append(tint);
      gem.classList.add('in-motion', 'radiant');
      gem.style.setProperty('--facet-color', color);
      return {gem, stone, color, tint};
    });
    const removed = frame.removed.map(cell => cells.get(cell).gem);
    try {
      phase('match');
      feedback.cue('match', 'game', 1, depth);
      const glowTime = reduced.matches ? 125 : 190 * speed;
      await Promise.all([
        play(hits.map(hit => hit.stone), i => {
          const {color} = hits[i];
          const rest = `brightness(1) saturate(1) ${jewelShadow} drop-shadow(0 0 0 ${color}00) drop-shadow(0 0 0 ${color}00)`;
          return [
            {filter: rest, offset: 0},
            {filter: `brightness(1.60) saturate(1.25) ${jewelShadow} drop-shadow(0 0 3px ${color}d9) drop-shadow(0 0 6px ${color}8c)`, offset: .45},
            {filter: `brightness(1.30) saturate(1.14) ${jewelShadow} drop-shadow(0 0 4px ${color}a8) drop-shadow(0 0 0 ${color}00)`},
          ];
        }, glowTime, 'linear'),
        play(hits.map(hit => hit.tint), [
          {opacity: 0, offset: 0},
          {opacity: reduced.matches ? .35 : .94, offset: .46}, {opacity: reduced.matches ? .22 : .54},
        ], glowTime, 'linear'),
        play(hits.map(hit => hit.gem), reduced.matches ? [{opacity: 1}, {opacity: 1}] : [
          {transform: 'scale(1)'}, {transform: 'scale(1.14)', offset: .47}, {transform: 'scale(1.08)'},
        ], glowTime, 'linear'),
      ]);
      phase('clear');
      if (removed.length) feedback.cue('clear', 'game', 1, depth);
      await play(removed, reduced.matches ? [{opacity: 1}, {opacity: 0}] : [
        {opacity: 1, transform: 'scale(1.08)'},
        {opacity: .86, transform: 'scale(1.17)', offset: .23},
        {opacity: 0, transform: 'scale(.27)'},
      ], reduced.matches ? 100 : Math.max(180, 216 * speed), 'cubic-bezier(.35,.03,.62,1)');
      for (const gem of removed) gem.classList.add('empty');
    } finally {
      for (const {gem, tint} of hits) {
        tint.remove();
        gem.style.removeProperty('--facet-color');
        gem.classList.remove('in-motion', 'radiant');
      }
    }
  }

  async function fall(frame, speed) {
    const falling = [], incoming = [];
    const resting = {...frame.after, board: [...frame.after.board]};
    const rowPitch = cells.get(engine.size).button.getBoundingClientRect().top - cells.get(0).button.getBoundingClientRect().top;
    for (const [cell, {gem}] of cells) {
      const distance = frame.distance[cell];
      if (!distance) continue;
      const piece = {gem, offset: distance * rowPitch};
      if (!(frame.incoming?.has(cell) ?? !cells.has(cell - distance * engine.size))) falling.push(piece);
      else {
        incoming.push(piece);
        resting.board[cell] = null;
      }
    }
    async function drop(pieces, name) {
      if (!pieces.length) return;
      phase(name);
      const gems = pieces.map(piece => piece.gem);
      for (const gem of gems) gem.classList.add('in-motion');
      const max = Math.max(...pieces.map(piece => piece.offset / rowPitch));
      try {
        await play(gems, i => reduced.matches ? [{opacity: .4}, {opacity: 1}] : [
          {transform: `translateY(${-pieces[i].offset}px)`, easing: 'cubic-bezier(.5,.02,.75,.66)'},
          {transform: 'translateY(0)', offset: .87},
          {transform: 'translateY(0) scaleY(.95)', offset: .94},
          {transform: 'translateY(0)'},
        ], reduced.matches ? 80 : Math.min(290, 175 + max * 20) * speed, 'linear');
        feedback.cue('fall', 'game', name === 'refill' ? .74 : 1);
      } finally {
        for (const gem of gems) gem.classList.remove('in-motion');
      }
    }
    showPieces(resting);
    await drop(falling, 'fall');
    showPieces(frame.after);
    await drop(incoming, 'refill');
  }

  function startStrike(type, center, frame, targets) {
    const hammer = type === 'hammer';
    const layer = hammer ? hammerStage : fx;
    const box = layer.getBoundingClientRect();
    const origin = jewelPosition(center, box);
    const breaks = new Set(frame.removed);
    const shown = Object.fromEntries(Object.entries(frame.before).map(([field, values]) => [field, [...values]]));
    const hits = targets.map(cell => {
      const {x, y} = jewelPosition(cell, box), image = cells.get(cell).stone;
      const rect = image.getBoundingClientRect();
      return {cell, x, y, image, breaks: breaks.has(cell), spriteX: rect.left + rect.width / 2 - box.left,
        spriteY: rect.top + rect.height / 2 - box.top, width: rect.width, height: rect.height};
    });
    phase(hammer ? 'hammer-windup' : 'beam-charge');
    return playBoosterEffect(layer, type, origin, hits, {
      reduced: reduced.matches, cue: feedback.cue,
      onHit(cell) {
        const contact = hammer ? 'hammer-impact' : 'beam-impact';
        if (board.dataset.phase !== contact) {
          phase(contact);
          shake(hammer ? 7 : 2.4);
        }
        for (const field of Object.keys(shown)) shown[field][cell] = frame.cleared[field][cell];
        showPieces(shown, [cell]);
        syncRecoil(cell);
      },
    });
  }

  function earnedPower(frame, depth, position, box, applied) {
    const plan = scoreForPower(frame, depth, reduced.matches);
    const marks = new Map(), hits = new Map(), removed = new Set(frame.removed);
    const shown = Object.fromEntries(Object.entries(frame.before).map(([field, values]) => [field, [...values]]));
    const record = (cell, point, kind, time, axis) => {
      if (!frame.struck.has(cell) || !cells.has(cell)) return;
      const previous = hits.get(cell);
      if (!previous || previous.time > time) {
        hits.set(cell, {...point, cell, kind, time, axis, breaks: removed.has(cell), image: cells.get(cell).stone,
          color: jewelLight[frame.before.board[cell]] ?? theme.lunar});
      }
    };
    for (const action of plan.actions) {
      const event = action.event, center = position(event.at), source = position(event.from);
      const centerOfWave = event.type === 'prism' || event.type === 'spectrum' ? source : center;
      const list = [];
      for (const cell of event.targets) {
        const point = position(cell), time = powerHitTime(action, plan, point, centerOfWave, center.size);
        const axis = event.type === 'row' ? 0 : event.type === 'column' ? 1 : undefined;
        const color = jewelLight[frame.before.board[cell]] ?? theme.rainbow[cell % theme.rainbow.length];
        record(cell, point, event.type, time, axis);
        list.push({...point, time, color});
      }
      record(event.from, source, event.type, action.launch);
      marks.set(action, list);
    }
    const firstLaunch = Math.min(...plan.actions.map(action => action.launch));
    for (const cell of frame.combined ?? []) record(cell, position(cell), plan.key, firstLaunch);
    const prepared = [...hits.values()].sort((a, b) => a.time - b.time);
    const bounds = board.getBoundingClientRect();
    const visualBounds = {top: bounds.top - box.top, right: bounds.right - box.left,
      bottom: bounds.bottom - box.top, left: bounds.left - box.left};
    const axis = plan.key === 'row' ? 0 : plan.key === 'column' ? 1 : undefined;
    const color = axis === 1 || plan.echo ? theme.lunar : theme.gold;
    const draw = renderEarnedScore(hammerStage, plan, marks, prepared, {
      position, bounds: visualBounds, theme, artwork: cell => cells.get(cell)?.stone, crest: crestCanvas, animate: animateEffect,
      cue(stage) {
        feedback.earned(plan, stage);
        if (stage === 'launch') {
          phase('earned-impact');
          if (plan.signature !== 'rainbow') shake(axis !== undefined ? 5.2 : 5.2 + (plan.power - 1) * 7.3, color, axis);
        }
      },
    });
    const wave = crystalWave(hammerStage, prepared, {
      reduced: plan.reduced, combo: frame.combo, style: plan,
      onBatch(batch) {
        const changed = [];
        for (const {cell} of batch) {
          for (const field of Object.keys(shown)) shown[field][cell] = frame.cleared[field][cell];
          applied.add(cell);
          changed.push(cell);
        }
        showPieces(shown, changed);
        for (const cell of changed) syncRecoil(cell);
      },
      onContact(hit, count) {
        feedback.cue(hit.kind, 'contact', Math.min(1.38, .68 + count * .12), depth);
      },
      shake(kind, count) {
        if (axis !== undefined) shake(2.4 + Math.min(3, count) * .43, color, axis);
        else if (plan.signature === 'rainbow' && kind === 'prism') shake(5.2 + (plan.power - 1) * 7.3, color);
      },
    });
    const prismAction = plan.actions.find(({event}) => ['prism', 'spectrum'].includes(event.type));
    const reveal = prismAction && prismTargets([prismAction.event], prepared, position, prismAction.launch);
    return {cleared: wave.cleared, finished: Promise.all([wave.finished, draw, reveal])};
  }

  async function resolve(frames, tool) {
    for (const [index, frame] of frames.entries()) {
      const speed = index === 0 ? 1 : .8;
      showPieces(frame.before);
      const box = fx.getBoundingClientRect();
      const position = cell => jewelPosition(cell, box);
      const manual = index === 0 ? tool : null;
      const inventory = manual?.type === 'bomb' || manual?.type === 'orb'
        ? [{type: manual.type === 'bomb' ? 'nova' : 'prism', from: manual.center, at: manual.center,
          targets: manual.targets, radius: 1, inventory: true}]
        : [];
      const events = [...inventory, ...(frame.powerEvents || [])];
      const formations = frame.formations || [];
      const earned = !tool && events.length > 0;
      const line = !earned && !manual && !frame.combo && events.length === 1 && ['row', 'column'].includes(events[0].type) ? events[0] : null;
      const strike = manual?.type === 'hammer' ? manual : line ? {type: line.type, center: line.at} : null;
      const targets = strike ? (line ? line.targets : [strike.center]).filter(cell => frame.struck.has(cell)) : [];
      const hit = targets.length ? startStrike(strike.type, strike.center, frame, targets) : null;
      const applied = new Set(targets), tasks = [];
      const combo = frame.combo;
      const stageBox = hammerStage.getBoundingClientRect(), positions = new Map();
      const stagePosition = cell => {
        if (!positions.has(cell)) positions.set(cell, jewelPosition(cell, stageBox));
        return positions.get(cell);
      };
      try {
        await hit?.cleared;
        if (earned) {
          phase('earned-charge');
          const sweep = earnedPower(frame, index, stagePosition, stageBox, applied);
          tasks.push(sweep.finished);
          await sweep.cleared;
        }
        const visuals = line || earned ? [] : events.filter(event => event.type !== 'nova');
        if (visuals.length || formations.length) tasks.push(powerEffect(fx, visuals, formations, position, reduced.matches, combo, events, feedback.cue).finished);
        if (!earned && !line && events.length) {
          const taken = new Map(), removed = new Set(frame.removed), launches = events.map(event => powerTime(event, events, reduced.matches));
          const novas = events.filter(event => event.type === 'nova');
          if (combo === 'line+nova' || combo === 'prism+prism') {
            novas.push({...events[0], radius: combo === 'prism+prism' ? 3 : 2, visualOnly: true});
          }
          const shown = Object.fromEntries(Object.entries(frame.before).map(([field, values]) => [field, [...values]]));
          const remember = (cell, kind, time) => {
            if (!frame.struck.has(cell) || !cells.has(cell) || applied.has(cell)) return;
            if (taken.has(cell) && taken.get(cell).time <= time) return;
            const place = stagePosition(cell);
            taken.set(cell, {...place, cell, kind, time, breaks: removed.has(cell), image: cells.get(cell).stone,
              color: jewelLight[frame.before.board[cell]] ?? '#dbb6ff'});
          };
          for (const [i, event] of events.entries()) {
            const origin = stagePosition(event.at);
            const source = stagePosition(event.from);
            for (const [j, cell] of event.targets.entries()) {
              const target = stagePosition(cell);
              const dist = Math.hypot(target.x - origin.x, target.y - origin.y) / origin.size;
              const delay = event.type === 'nova' ? dist * 32 : event.type === 'butterfly' ? 0
                : ['prism', 'spectrum'].includes(event.type) ? 31 + (j % 6) * 13 : dist * 31;
              remember(cell, event.type, launches[i] + (reduced.matches ? delay * .56 : delay));
            }
            if (!frame.creations.some(([anchor]) => anchor === event.from)) {
              remember(event.from, event.type, source.x === origin.x && source.y === origin.y ? launches[i] : launches[i] + 4);
            }
          }
          // A combined power can consume its two source tiles even when neither is in its payload.
          for (const cell of frame.combined ?? []) remember(cell, 'combo', Math.min(...launches));
          phase(novas.length ? 'bomb-charge' : 'power');
          const prismIndex = events.findIndex(event => ['prism', 'spectrum'].includes(event.type));
          if (prismIndex !== -1) {
            tasks.push(prismTargets([events[prismIndex]], [...taken.values()], stagePosition, launches[prismIndex]));
          }
          if (combo) feedback.cue('combo', 'charge');
          else if (visuals.length) feedback.cue(visuals[0].type === 'spectrum' ? 'prism' : visuals[0].type, 'charge');
          for (const [i, event] of novas.slice(0, reduced.matches ? 2 : 4).entries()) {
            const origin = stagePosition(event.at);
            const spread = event.radius > 1 ? 1.65 : combo ? 1.30 : 1.13;
            const offset = powerTime(event, events, reduced.matches) - (reduced.matches ? 115 : 175);
            tasks.push(bombEffect(hammerStage, origin, origin.size * spread, reduced.matches, {
              offset, combo: Boolean(combo || event.pulse === 2), secondary: i > 0,
              cue: stage => {
                if (event.visualOnly || stage === 'charge' && (i || combo)) return;
                if (stage === 'impact') {
                  phase('bomb-impact');
                  shake(combo ? 10 : i ? 4 : 8.5, '#ffc375');
                }
                feedback.cue('bomb', stage, i ? .64 : combo ? 1.27 : 1);
              },
            }));
          }
          if (taken.size) {
            let first = true;
            const impacts = crystalWave(hammerStage, [...taken.values()], {
              reduced: reduced.matches, combo,
              onBatch(batch) {
                for (const {cell} of batch) {
                  for (const field of Object.keys(shown)) shown[field][cell] = frame.cleared[field][cell];
                  applied.add(cell);
                }
                const changed = batch.map(hit => hit.cell);
                showPieces(shown, changed);
                for (const cell of changed) syncRecoil(cell);
              },
              onContact(contact, count) {
                const kind = contact.kind === 'spectrum' ? 'prism' : contact.kind;
                if (first) {
                  if (combo) feedback.cue('combo', 'impact', 1.22);
                  else if (kind !== 'nova') feedback.cue(kind, kind === 'butterfly' ? 'impact' : 'launch');
                  first = false;
                }
                feedback.cue(kind, 'contact', Math.min(1.35, .63 + count * .12), index);
              },
              shake(kind, count) {
                if (kind !== 'nova') shake(combo ? 5.7 : kind === 'butterfly' ? 4.3 : 1.8 + Math.min(count, 4) * .55);
              },
            });
            tasks.push(impacts.finished);
            await impacts.cleared;
          }
        }
        const remaining = {...frame, struck: new Set([...frame.struck].filter(cell => !applied.has(cell))),
          removed: frame.removed.filter(cell => !applied.has(cell))};
        if (remaining.struck.size || formations.length) await clearWave(remaining, speed, index);
        if (formations.length && frame.cleared) {
          phase('forge');
          feedback.cue('forge', 'game', 1, index);
          showPieces(frame.cleared);
          await play(formations.map(({anchor}) => cells.get(anchor).gem), reduced.matches ?
            [{opacity: .3}, {opacity: 1}] : [{transform: 'scale(.62)'}, {transform: 'scale(1.16)', offset: .52}, {transform: 'scale(1)'}],
          reduced.matches ? 90 : 175);
        }
        await fall(frame, speed);
      } finally {
        await Promise.all([...tasks, hit?.finished]);
      }
    }
  }

  return {exchange, windExchange, resolve};
}
