export const STORAGE_KEY = 'habit-rpg-v3';
export const INITIAL_HEATMAP_WEEKS = 3;
export const HEATMAP_STEPS = [3, 6, 12, Infinity];

export const ELEMENTS = [
  { key: 'fire', name: '火', color: '#ef5350', emoji: '🔥' },
  { key: 'water', name: '水', color: '#42a5f5', emoji: '💧' },
  { key: 'wood', name: '木', color: '#66bb6a', emoji: '🌿' },
  { key: 'light', name: '光', color: '#ffd54f', emoji: '✨' },
  { key: 'dark', name: '闇', color: '#7e57c2', emoji: '🌑' },
];

export const ELEMENT_ADVANTAGE = {
  fire: ['wood'],
  water: ['fire'],
  wood: ['water'],
  light: ['dark'],
  dark: ['light'],
};

export const ENERGY_GAIN_PER_WEIGHT = 2;
export const XP_GAIN_PER_WEIGHT = 10;
export const ENERGY_CAP_BASE = 10;
export const ENERGY_CAP_PER_5_LEVEL = 2;

export const BATTLE_COSTS = {
  basic: 2,
  guard: 3,
  ultimate: 10,
};

export const PLAYER_HP_BASE = 120;
export const PLAYER_HP_PER_LEVEL = 6;
export const ENEMY_ATTACK_INTERVAL = 1;

export const STREAK_TIERS = [
  { days: 3, habitXpPct: 5, habitEnergyPct: 0, globalAtkPct: 0, globalXpPct: 0, label: 'Warm' },
  { days: 7, habitXpPct: 5, habitEnergyPct: 5, globalAtkPct: 5, globalXpPct: 0, label: 'Hot' },
  { days: 14, habitXpPct: 10, habitEnergyPct: 10, globalAtkPct: 10, globalXpPct: 10, label: 'Master' },
  { days: 21, habitXpPct: 15, habitEnergyPct: 15, globalAtkPct: 15, globalXpPct: 10, label: 'Legend' },
  { days: 30, habitXpPct: 20, habitEnergyPct: 20, globalAtkPct: 20, globalXpPct: 15, label: 'Mythic' },
];

export function progressFactor(level) {
  if (level <= 3) return 0.3;
  if (level <= 6) return 0.5;
  if (level <= 10) return 0.7;
  if (level <= 15) return 0.9;
  if (level <= 19) return 1.0;
  if (level <= 24) return 1.2;
  return 1.5;
}
