import { STORAGE_KEY, INITIAL_HEATMAP_WEEKS } from '../data/config.js';
import { uid, dateKey } from './utils.js';

export function createInitialState() {
  const today = dateKey();
  return {
    version: 3,
    app: {
      startedAt: today,
      heatmapWeeksVisible: INITIAL_HEATMAP_WEEKS,
    },
    habits: [
      { id: uid('habit'), name: '筋トレ', color: '#ef5350', weight: 2, order: 1, archived: false, createdAt: today },
      { id: uid('habit'), name: '読書', color: '#2a67f6', weight: 1, order: 2, archived: false, createdAt: today },
      { id: uid('habit'), name: '散歩', color: '#13b47a', weight: 1, order: 3, archived: false, createdAt: today },
    ],
    dailyLogs: {},
    player: {
      level: 1,
      xpInLevel: 0,
      totalXp: 0,
      skillPoints: 0,
      skills: { growth: 0, attack: 0, guard: 0 },
      attribute: 'unawakened',
      activeBossKey: null,
      activeBossHp: 0,
      defeatedBossKeys: [],
      unlockedEvolutionKeys: ['egg'],
      lastLevelUpAt: null,
    },
  };
}

export function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }
  try {
    const parsed = JSON.parse(raw);
    parsed.app ??= { startedAt: dateKey(), heatmapWeeksVisible: INITIAL_HEATMAP_WEEKS };
    parsed.habits ??= [];
    parsed.dailyLogs ??= {};
    parsed.player ??= createInitialState().player;
    parsed.player.skills ??= { growth: 0, attack: 0, guard: 0 };
    parsed.player.defeatedBossKeys ??= [];
    parsed.player.unlockedEvolutionKeys ??= ['egg'];
    return parsed;
  } catch {
    const initial = createInitialState();
    saveState(initial);
    return initial;
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportState(state) {
  return JSON.stringify(state, null, 2);
}
