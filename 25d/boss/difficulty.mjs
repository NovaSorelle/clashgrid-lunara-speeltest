import { AdaptivePolicy } from './lab-policy.mjs';
import { lossPriority, refillSelector } from './adaptive06.mjs';

export const assistanceRules = Object.freeze({
  version: '2026.12.09-support-06',
  thresholds: [0, 3, 5, 8, 11],
  tiers: ['Normaal', 'Licht', 'Gematigd', 'Strategisch', 'Maximaal'],
  weightBonus: [0, .04, .08, .14, .22],
});
const experimentalRules = {...assistanceRules, weightBonus:[0,.065,.13,.20,.28], drawBudget:[0,3,5,6,8]};

const finaleLevel = 20;
const rhythm = Object.freeze([
  'intro', 'easy', 'normal', 'easy', 'normal',
  'normal', 'challenge', 'relaxed', 'normal', 'challenge',
  'relaxed', 'normal', 'challenge', 'normal', 'hard',
  'relaxed', 'challenge', 'hard', 'normal', 'boss',
]);

export function difficultyProfile(levelNumber) {
  if (!Number.isSafeInteger(levelNumber) || levelNumber < 1 || levelNumber > 240) throw new RangeError('Level buiten de campagne.');
  return { area: Math.ceil(levelNumber / finaleLevel), position: (levelNumber - 1) % finaleLevel + 1,
    profile: rhythm[(levelNumber - 1) % finaleLevel] };
}

export function assistanceTier(failures, enabled, rules = assistanceRules) {
  if (!enabled) return 0;
  const total = Number.isSafeInteger(failures) ? Math.max(0, failures) : 0;
  return rules.thresholds.reduce((tier, threshold, index) => total >= threshold ? index : tier, 0);
}

export function applyAssistance(level, failures, enabled, rules = assistanceRules, {
  policy = 'legacy', latestLoss, guardian,
}={}) {
  const tier = assistanceTier(failures, enabled, rules);
  const average = level.refill?.colors?.length;
  if (tier && !average) throw new Error('Refillpalet ontbreekt.');
  // Preserve the engine's exact default refill and seed behaviour in neutral mode.
  if (!tier) return 0;
  if (policy==='legacy') AdaptivePolicy.attach(level, rules, tier, true);
  else {
    level.assistance = {tier, strength:experimentalRules.weightBonus[tier], drawBudget:experimentalRules.drawBudget[tier],
      opportunitiesLeft:0, opportunities:0, approach:'opportunity', priority:lossPriority(latestLoss,guardian)};
    level.chooseRefill=refillSelector;
  }
  return tier;
}
