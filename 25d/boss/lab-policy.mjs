'use strict';
const AdaptivePolicy = (() => {
  function skillModel(history, config) {
    let pressure = 0, tier = 0;
    for (const result of history) {
      // Only terminal play outcomes influence the next attempt.
      if (result.outcome === 'won') pressure -= config.winRecovery;
      else if (result.outcome === 'lost' && result.valid > 0) {
        pressure += config.lossStep + config.incompleteGoalBonus * result.remainingFraction;
      } else continue;
      pressure = Math.max(0, Math.min(config.thresholds.at(-1), pressure));
      const desired = config.thresholds.filter(value => pressure >= value).length - 1;
      tier += Math.sign(desired - tier);
    }
    return tier;
  }
  function probabilities(level, cell, palette, strength) {
    const mass = Array(6).fill(0);
    const targets = new Set(level.goals.filter(g => g.kind === 'color' && level.collected[g.color] < g.target).map(g => g.color));
    // Below and to the left are already processed by the engine's column-wise gravity.
    const left = cell % 10 ? cell - 1 : -1;
    const below = cell + 10;
    const nearby = [left,below].filter(i => i >= 0 && i < level.board.length);
    for (const color of palette) {
      const connected = nearby.some(i => level.board[i] === color && !level.block[i] && !level.ice[i]);
      const obstacle = nearby.some(i => level.board[i] === color && (level.ice[i] || ['vine','chain'].includes(level.block[i])));
      const suitability = Math.min(1, .65 * Number(targets.has(color)) + .35 * Number(connected) + .5 * Number(obstacle));
      mass[color] += 1 + strength * suitability;
    }
    const total = mass.reduce((a,b) => a+b, 0);
    return mass.map(value => value / total);
  }
  function choose(weights, draw) {
    let sum = 0, last;
    for (let color=0; color<weights.length; color++) {
      if (!weights[color]) continue;
      last=color;
      sum += weights[color];
      if (draw < sum) return color;
    }
    return last;
  }
  function distribution(level, cell, palette, draw) {
    const state = level.assistance;
    const tile = state.strength === 0 ? palette[Math.floor(draw * palette.length)] :
      choose(probabilities(level, cell, palette, state.strength), draw);
    state.draws[tile]++;
    if (state.preview && state.preview.length < 12) state.preview.push({cell,tile});
    return tile;
  }
  function attach(level, config, tier, enabled, preview=false) {
    if (!Number.isInteger(tier) || tier<0 || tier>=config.tiers.length) throw Error('Onbekend ondersteuningsniveau');
    const strength=enabled ? config.weightBonus[tier] : 0;
    if (!Number.isFinite(strength) || strength<0 || strength>.22 || (tier===0 && strength!==0))
      throw Error('Steun valt buiten de geteste Fair Play-grenzen.');
    level.assistance = {tier:enabled ? tier : 0, strength, draws:Array(6).fill(0), preview:preview?[]:null};
    level.chooseRefill=distribution;
  }
  return {skillModel,probabilities,attach};
})();
export {AdaptivePolicy};

