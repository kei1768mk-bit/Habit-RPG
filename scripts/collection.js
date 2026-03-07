import { BOSSES } from '../data/bosses.js';
import { EVOLUTIONS, PHOENIX_AFFINITIES } from '../data/evolutions.js';
import { ADVANCED_SKILLS, BASIC_SKILLS } from '../data/skills.js';

export function evolutionCards(state) {
  return EVOLUTIONS.map(evo => ({ ...evo, unlocked: state.player.unlockedEvolutionKeys.includes(evo.key) }));
}

export function affinityCards(state) {
  return PHOENIX_AFFINITIES.filter(a => a.key !== 'unawakened').map(aff => ({
    ...aff,
    unlocked: state.player.level >= 25,
    active: state.player.affinity === aff.key,
  }));
}

export function bossCards(state) {
  return BOSSES.map((boss, index) => ({
    ...boss,
    unlocked: index < state.player.currentBossIndex || state.player.defeatedBossKeys.includes(boss.key),
    current: index === state.player.currentBossIndex,
  }));
}

export function learnedSkillCards(state) {
  const keys = new Set(state.player.learnedSkills || []);
  return [...BASIC_SKILLS, ...ADVANCED_SKILLS].filter(skill => keys.has(skill.key));
}

export function affinitySummary(state) {
  return PHOENIX_AFFINITIES.find(a => a.key === state.player.affinity) || PHOENIX_AFFINITIES[0];
}
