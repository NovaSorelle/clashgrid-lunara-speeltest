export const waterfallGuardian = Object.freeze({
  id: 'waterfall-guardian',
  level: 40,
  name: 'De Bewaker van het Watervalpaleis',
  maxHp: 180,
  turnLimit: 23,
  objective: { kind: 'locks', minimum: 6 },
  shield: { max: 22, matchAbsorption: 1 },
  phases: [
    { entersAt: 1, interval: 3, shield: 18 },
    { entersAt: .5, interval: 3, shield: 22 },
  ],
  damage: {
    match: 3, four: 6, five: 9, power: 11, combo: 23, character: 15, booster: 6,
    removed: .9, obstacle: 2, cascade: .52, maxCascadeWaves: 3, maxPerAction: 39, maxFreeAction: 19,
  },
  attack: { type: 'shield', event: 'attack' },
  presentation: { skin: 'lunara-water-dragon', portal: 'Saffierpoort',
    animationEvents: ['intro','hit','attack','shield','break','phase','defeat'],
    audioEvents: { attack: 'goal', break: 'goal', phase: 'goal', defeat: 'win' } },
  support: { enabled: true },
});

// Frames come from the committed engine resolve. The same cell address may legitimately
// hold a new stone in a later wave. Deduplicate inside each wave, never across waves.
export function actionDamage(frames, kind, rules) {
  if (!frames?.length) return { damage: 0, kind: 'match', waves: 0 };
  const relevant = frames.slice(0, rules.maxCascadeWaves);
  let damage = 0, best = kind === 'character' || kind === 'booster' ? kind : 'match';
  let powerCount = 0, comboCount = 0;
  for (const [index, frame] of relevant.entries()) {
    const removed = new Set(frame.removed).size;
    const impacted = [...(frame.struck ?? [])].filter(cell => (
      (frame.before.block[cell] && frame.before.block[cell] !== 'void' && !frame.after.block[cell]) ||
      (frame.before.ice[cell] ?? 0) > (frame.after.ice[cell] ?? 0)
    )).length;
    const combo = Boolean(frame.combo || frame.combined?.size > 1);
    const power = Boolean(frame.triggered?.length || frame.powerEvents?.length || frame.combined?.size);
    if (combo) { best = 'combo'; comboCount++; }
    else if (power && best === 'match') best = 'power';
    if (power) powerCount++;
    if (!removed && !impacted) continue;
    const matches = frame.matchKinds ?? [];
    const five = matches.some(value => value === 'five' || value === 'junction');
    const base = combo ? rules.combo : power ? rules.power : index === 0 && kind === 'character' ? rules.character :
      index === 0 && kind === 'booster' ? rules.booster : five ? rules.five : matches.includes('four') ? rules.four : rules.match;
    damage += (base + removed * rules.removed + impacted * rules.obstacle) * (index ? rules.cascade : 1);
  }
  const cap = kind === 'move' ? rules.maxPerAction : rules.maxFreeAction;
  return { damage: Math.min(cap, Math.round(damage)), kind: best, waves: frames.length, powerCount, comboCount };
}

const attacks = {
  shield(state, phase, events) {
    events.push({ type: 'attack', action: 'shield', previous: state.shield, strength: phase.shield });
    state.shield = Math.max(state.shield, phase.shield);
    events.push({ type: 'shield', value: state.shield });
  },
};

export function createBossStage(definition) {
  const d = definition;
  if (!d.id || !Number.isSafeInteger(d.maxHp) || d.maxHp <= 0 ||
      !d.phases?.length || !attacks[d.attack?.type]) throw new Error('Ongeldige bossconfiguratie.');
  const state = {
    hp: d.maxHp, maxHp: d.maxHp, shield: 0, maxShield: d.shield.max,
    phase: 1, turn: 0, nextAttack: d.phases[0].interval, status: 'playing',
    totalDamage: 0, powers: 0, combos: 0, shieldBreaks: 0,
  };
  let committed = 0;
  return {
    snapshot: () => ({ ...state }),
    apply({ id, frames, origin = 'move', objectivesMet, remainingMoves }) {
      if (state.status !== 'playing' || !Number.isSafeInteger(id) || id !== committed + 1 || !frames?.length) return [];
      committed = id;
      if (origin === 'move') state.turn++;
      const events = [];
      const hit = actionDamage(frames, origin, d.damage);
      state.powers += hit.powerCount;
      state.combos += hit.comboCount;
      if (state.hp > 0 && hit.damage > 0) {
        const before = state.shield;
        const shieldDamage = Math.min(before, hit.damage);
        state.shield -= shieldDamage;
        const hpDamage = Math.min(state.hp, hit.damage - shieldDamage);
        state.hp -= hpDamage;
        state.totalDamage += hpDamage + shieldDamage;
        events.push({ type: 'hit', ...hit, hpDamage, shieldDamage });
        if (before && !state.shield) { state.shieldBreaks++; events.push({ type: 'break' }); }
      }
      while (state.hp > 0 && state.phase < d.phases.length &&
             state.hp <= d.maxHp * d.phases[state.phase].entersAt) {
        state.phase++;
        const phase = d.phases[state.phase - 1];
        state.nextAttack = Math.max(state.turn + 1, Math.min(state.nextAttack, state.turn + phase.interval));
        events.push({ type: 'phase', value: state.phase });
      }
      if (!state.hp && objectivesMet) {
        state.status = 'victory';
        state.shield = 0;
        events.push({ type: 'defeat' });
      } else if (remainingMoves <= 0) {
        state.status = 'failed';
        events.push({ type: 'failed' });
      } else if (state.hp && origin === 'move' && state.turn >= state.nextAttack) {
        const phase = d.phases[state.phase - 1];
        attacks[d.attack.type](state, phase, events);
        state.nextAttack = state.turn + phase.interval;
      }
      return events;
    },
  };
}

export function candidateBossGoals(goals, definition = waterfallGuardian) {
  const goal = goals.find(goal => goal.kind === definition.objective.kind);
  if (!goal || goal.target !== definition.objective.minimum) throw new Error('De centrale bossdoelstelling is gewijzigd.');
  // The repeated score objective is replaced by HP in the experimental build.
  return [goal];
}
