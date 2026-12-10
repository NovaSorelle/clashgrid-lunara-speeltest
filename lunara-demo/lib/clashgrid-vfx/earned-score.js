// Choreography consumes the engine's events without changing their targets.
const order = ['row', 'column', 'nova', 'prism', 'butterfly'];
const scores = {
  row:                    ['gilded',   182, 0, 0,    1.00, 175, [0, 7, 12]],
  column:                 ['celestial',195, 1, 0,    1.08, 116, [0, 5, 12]],
  nova:                   ['arcane',   249, 0, 0,    1.14, 147, [0, 3, 10]],
  prism:                  ['rainbow',  257, 0, 0,    1.23, 277, [0, 4, 7, 11, 16]],
  butterfly:              ['flight',   389, 0, 0,    1.08, 370, [0, 7, 14, 19]],
  'row-row':              ['cross',    225, 0, 83,   1.44, 156, [0, 7, 12, 19]],
  'row-column':           ['cross',    243, 0, 0,    1.57, 196, [0, 5, 12, 17]],
  'column-column':        ['cross',    218, 1, 83,   1.47, 98,  [0, 7, 15, 22]],
  'row-nova':             ['siege',    231, 0, 51,   1.55, 139, [0, 3, 7, 12]],
  'column-nova':          ['siege',    251, 1, 51,   1.58, 110, [0, 5, 10, 17]],
  'row-prism':            ['relay',    232, 0, 69,   1.50, 247, [0, 4, 9, 14]],
  'column-prism':         ['relay',    245, 1, 69,   1.54, 220, [0, 3, 7, 17]],
  'nova-nova':            ['quake',    256, 0, 0,    1.74, 82,  [0, 7, 10, 15]],
  'nova-prism':           ['firework', 252, 0, 87,   1.64, 208, [0, 3, 8, 15]],
  'prism-prism':          ['spectrum', 284, 0, 0,    1.85, 294, [0, 4, 7, 11, 14, 21]],
  'row-butterfly':        ['courier',  407, 0, 0,    1.51, 330, [0, 4, 12, 19]],
  'column-butterfly':     ['courier',  418, 1, 0,    1.54, 262, [0, 7, 14, 22]],
  'nova-butterfly':       ['courier',  422, 0, 0,    1.63, 185, [0, 3, 12, 22]],
  'prism-butterfly':      ['swarm',    246, 0, 55,   1.57, 392, [0, 4, 11, 19]],
  'butterfly-butterfly':  ['flock',    405, 0, 0,    1.48, 440, [0, 5, 12, 19, 24]],
};

export function scoreForPower(frame, depth, reduced) {
  const raw = frame.powerEvents;
  const sources = [...(frame.combined ?? [])];
  const identity = sources.map(cell => frame.before.special[cell]).filter(type => order.includes(type))
    .sort((a, b) => order.indexOf(a) - order.indexOf(b)).join('-');
  const echo = raw.some(event => event.pulse === 2);
  const key = frame.combo && scores[identity] ? identity : raw[0].type === 'spectrum' ? 'prism-prism'
    : echo && raw.some(event => event.radius > 1) ? 'nova-nova' : raw[0].type;
  const [signature, base, axis, rest, weight, pitch, notes] = scores[key] ?? scores.row;
  const durationScale = reduced ? .64 : depth ? .83 : 1;
  const cluster = raw.length >= 4;
  const power = echo && cluster ? 1.70 : Math.min(1.86, weight + (cluster ? .14 : 0));
  const origin = raw.find(event => event.type === 'prism' || event.type === 'spectrum') ?? raw[0];
  const actionOffset = (event, i) => {
    if (signature === 'courier' && event.type !== 'butterfly') return 58;
    if (i && ['relay','firework','swarm'].includes(signature)) return rest + Math.min(i - 1, 5) * 36 + (event.type === 'butterfly' ? 117 : 0);
    if (signature === 'flock') return [0, 48, 81][i % 3];
    if (i && cluster) return Math.min(i, 5) * 38;
    return 0;
  };
  const actions = raw.map((event, i) => ({
    event, index: i, primary: i === 0, launch: Math.round(((echo ? 128 : base) + actionOffset(event, i)) * durationScale),
    secondAxis: Math.round(rest * durationScale), colorAlternation: i % 2, position: event.at,
  }));
  const last = Math.max(...actions.map(action => action.launch));
  return {
    key, signature: echo && signature === 'arcane' ? 'echo' : signature, echo, axis, power, pitch, notes,
    origin: origin.type === 'prism' || origin.type === 'spectrum' ? origin.from : origin.at,
    sources: sources.length ? sources : [origin.from], actions, reduced, durationScale,
    tail: last + Math.round((signature === 'spectrum' ? 444 : 326) * durationScale),
  };
}

export function powerHitTime(action, plan, target, center, span) {
  const {type, wide} = action.event;
  const dx = Math.abs(target.x - center.x) / span, dy = Math.abs(target.y - center.y) / span;
  let travel;
  if (type === 'row' || type === 'column') travel = (type === 'row' ? dx : dy) * 34;
  else if (type === 'cross') {
    const horizontal = dy <= (wide ? 1.12 : .12);
    const vertical = dx <= (wide ? 1.12 : .12);
    const rowTime = horizontal ? dx * 33 + (plan.axis ? action.secondAxis / plan.durationScale : 0) : Infinity;
    const colTime = vertical ? dy * 33 + (!plan.axis ? action.secondAxis / plan.durationScale : 0) : Infinity;
    travel = Math.min(rowTime, colTime);
  } else if (type === 'nova' || type === 'spectrum') travel = Math.hypot(dx, dy) * (type === 'spectrum' ? 25 : 39);
  else if (type === 'prism') travel = 34 + Math.hypot(dx, dy) * 12;
  else travel = 0;
  return action.launch + Math.round((Number.isFinite(travel) ? travel : 0) * plan.durationScale);
}

export function powerAccent(plan, stage, {tone, grit, chord, glass}) {
  const {pitch, power, signature, notes, axis, echo, actions} = plan;
  const heavy = ['arcane', 'echo', 'quake', 'siege', 'firework'].includes(signature);
  const aerial = ['flight', 'courier', 'swarm', 'flock'].includes(signature);
  const spectral = ['rainbow', 'spectrum', 'relay', 'firework', 'swarm'].includes(signature);
  if (stage === 'charge') {
    grit(pitch * .70, spectral ? 3700 : 2100, aerial ? .34 : .25, .085, 0, 2.4, .061);
    tone(pitch / 2, pitch * 1.8, .26, .081, 'triangle', 0);
    chord(pitch, notes.slice(0, 3), aerial ? .049 : .045, .34, .051);
    if (aerial) for (let i = 0; i < (signature === 'flock' ? 5 : 3); i++) {
      grit(3300 + i * 570, 7820 - i * 320, .085, .047, .07 + i * .041, 1.5);
      tone(pitch * (3 + i * .37), pitch * (4 + i * .21), .18, .026, 'sine', .082 + i * .052);
    }
  } else if (stage === 'launch') {
    const sub = signature === 'spectrum' ? 71 : heavy ? (echo ? 123 : 86) : axis ? 94 : aerial ? 218 : 145;
    tone(sub, heavy || spectral ? 36 : 57, heavy || signature === 'spectrum' ? .59 : .32, .32 * power, 'sine');
    tone(sub * 2.22, sub * .7, .23, .102 * power, 'triangle');
    grit(axis ? 790 : heavy ? 318 : 1610, heavy ? 102 : axis ? 4500 : aerial ? 390 : 4100,
      heavy ? .39 : .29, .137 * power, 0, axis ? 1.42 : 1.08);
    chord(pitch * (echo ? .72 : 1), notes, .085 * power, heavy ? .74 : .48, .038);
    if (aerial || spectral) grit(pitch * 7.5, 770, .225, .085, .04, 1.4);
    if (heavy || signature === 'cross') glass(.78 * power, echo ? 1.29 : .91, .028, 5);
  } else if (stage === 'relay') {
    const delivered = signature === 'courier' ? actions.find(action => action.event.type !== 'butterfly')?.event.type : null;
    const bass = delivered === 'nova' || signature === 'firework' ? 103 : axis ? 170 : 241;
    tone(bass, bass * .43, .23, .145, 'triangle');
    grit(bass * 5, delivered === 'nova' ? 280 : 3761, .23, .11, 0, 1.6);
    glass(.64, pitch / 250, .014, 4);
  }
}
