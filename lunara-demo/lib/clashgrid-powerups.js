'use strict';

const ClashgridPowerUps = ({positions, row, col, area}) => {
  const line = type => type === 'row' || type === 'column';
  const family = type => line(type) ? 'line' : type;
  const live = (level, cells) => cells.filter(i => level.block[i] !== 'void' && (level.board[i] != null || level.block[i]));
  const distance = (a, b) => Math.abs(row(a) - row(b)) + Math.abs(col(a) - col(b));
  const canCombine = (a, b) => Boolean(a && b) || [a, b].some(type => type === 'prism' || type === 'butterfly');

  function choose(level, from, excluded) {
    const needed = new Set((level.goals || []).filter(goal => goal.kind === 'color' && level.collected[goal.color] < goal.target).map(goal => goal.color));
    const priority = i => level.block[i] ? 0 : level.ice[i] ? 1 : needed.has(level.board[i]) ? 2 : level.special[i] ? 3 : 4;
    return live(level, positions).filter(i => !excluded.has(i))
      .sort((a, b) => priority(a) - priority(b) || distance(a, from) - distance(b, from) || a - b)[0];
  }

  function cast(level, type, from, options = {}) {
    const {at = from, color = level.board[from], radius = 1, wide = false, echo = false} = options;
    let cells;
    if (type === 'row') cells = positions.filter(i => row(i) === row(at));
    else if (type === 'column') cells = positions.filter(i => col(i) === col(at));
    else if (type === 'cross') cells = positions.filter(i => Math.abs(row(i) - row(at)) <= (wide ? 1 : 0) || Math.abs(col(i) - col(at)) <= (wide ? 1 : 0));
    else if (type === 'nova') cells = area(at, radius);
    else if (type === 'prism') cells = positions.filter(i => level.board[i] === color);
    else if (type === 'spectrum') cells = positions;
    return {type, from, at, color, targets: live(level, cells), radius, wide, echo};
  }

  function flights(level, from, count, excluded, payload) {
    const events = [];
    const used = new Set([from, ...excluded]);
    for (let i = 0; i < count; i++) {
      const at = choose(level, from, used);
      if (at === undefined) break;
      used.add(at);
      events.push({type: 'butterfly', from, at, color: level.board[from], targets: [at]});
      if (payload) events.push(cast(level, payload, at, {radius: 2}));
    }
    return events;
  }

  function single(level, type, from, color, excluded = new Set()) {
    if (type === 'butterfly') return flights(level, from, 1, excluded);
    return [cast(level, type, from, {color, echo: type === 'nova'})];
  }

  function wave(events, consumed) {
    return {targets: new Set([...consumed, ...events.flatMap(event => event.targets)]), consumed, powerEvents: events};
  }

  function combine(level, a, b) {
    const first = level.special[a], second = level.special[b];
    const consumed = new Set([a, b].filter(i => level.special[i]));
    const avoid = new Set([a, b]);
    if (consumed.size === 1) {
      const source = first ? a : b, partner = first ? b : a;
      return wave(single(level, level.special[source], source, level.board[partner], avoid), consumed);
    }

    const prism = first === 'prism' ? a : second === 'prism' ? b : undefined;
    const butterfly = first === 'butterfly' ? a : second === 'butterfly' ? b : undefined;
    const types = [family(first), family(second)].sort();
    const combo = types.join('+');
    let transformed;
    let events;
    if (combo === 'prism+prism') events = [cast(level, 'spectrum', b)];
    else if (prism !== undefined) {
      const partner = prism === a ? b : a;
      const payload = level.special[partner];
      const colorCast = cast(level, 'prism', prism, {color: level.board[partner]});
      events = [colorCast];
      const conversions = colorCast.targets.filter(i => !avoid.has(i) && !level.block[i] && !level.ice[i]);
      transformed = new Set(conversions);
      const claimed = new Set(avoid);
      for (const [index, cell] of [partner, ...conversions].entries()) {
        const converted = line(payload) && index % 2 ? (payload === 'row' ? 'column' : 'row') : payload;
        const preferred = new Set([...claimed, ...colorCast.targets]);
        let actions = single(level, converted, cell, level.board[cell], preferred);
        if (payload === 'butterfly' && !actions.length) actions = flights(level, cell, 1, claimed);
        if (payload === 'butterfly' && !actions.length) actions = flights(level, cell, 1, avoid);
        if (payload === 'butterfly') for (const action of actions) claimed.add(action.at);
        for (const action of actions) action.converted = cell !== partner;
        events.push(...actions);
      }
    } else if (butterfly !== undefined) {
      const payload = level.special[butterfly === a ? b : a];
      events = flights(level, butterfly, payload === 'butterfly' ? 3 : 1, avoid, payload === 'butterfly' ? undefined : payload);
    } else if (combo === 'nova+nova') events = [cast(level, 'nova', b, {radius: 2, echo: true})];
    else events = [cast(level, 'cross', b, {wide: combo === 'line+nova'})];
    const result = wave(events, consumed);
    result.combo = combo;
    result.transformed = transformed;
    return result;
  }

  function repeat(level, events) {
    return wave(events.map(event => ({...cast(level, 'nova', event.from, {at: event.at, radius: event.radius}), pulse: 2})), new Set());
  }

  return {single, combine, wave, canCombine, repeat};
};

if (typeof module !== 'undefined') module.exports = ClashgridPowerUps;
