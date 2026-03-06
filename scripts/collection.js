import { BOSSES } from '../data/bosses.js';
import { EVOLUTIONS, ATTRIBUTES } from '../data/evolutions.js';

export function evolutionCards(state) {
  return EVOLUTIONS.map(evo => ({
    ...evo,
    unlocked: state.player.unlockedEvolutionKeys.includes(evo.key),
  }));
}

export function bossCards(state) {
  return BOSSES.map(boss => ({
    ...boss,
    unlocked: state.player.defeatedBossKeys.includes(boss.key),
  }));
}

export function attributeSummary(state) {
  const attr = ATTRIBUTES.find(a => a.key === state.player.attribute);
  return attr ?? { key: 'unawakened', name: 'Unawakened', summary: 'まだ属性は眠っている。' };
}
