import { INITIAL_HEATMAP_WEEKS, STORAGE_KEY } from '../data/config.js';
import { BASIC_SKILLS } from '../data/skills.js';
import { dateKey, uid } from './utils.js';

export function createInitialState() {
  const today = dateKey();
  return {
    version: 6,
    app: {
      startedAt: today,
      heatmapWeeksVisible: INITIAL_HEATMAP_WEEKS,
      devMode: true,
      pendingBattleAction: null,
      battleFx: null,
    },
    habits: [
      { id: uid('habit'), name: '筋トレ', attribute: 'fire', color: '#ef5350', weight: 2, note: '', order: 1, archived: false, createdAt: today },
      { id: uid('habit'), name: '読書', attribute: 'light', color: '#ffd54f', weight: 1, note: '', order: 2, archived: false, createdAt: today },
      { id: uid('habit'), name: '散歩', attribute: 'wood', color: '#66bb6a', weight: 1, note: '', order: 3, archived: false, createdAt: today },
    ],
    dailyLogs: {},
    player: {
      level: 1,
      xpInLevel: 0,
      totalXp: 0,
      affinity: 'unawakened',
      hp: 126,
      maxHp: 126,
      guardStacks: 0,
      energies: { fire: 0, water: 0, wood: 0, light: 0, dark: 0 },
      selectedBattleElement: 'fire',
      learnedSkills: BASIC_SKILLS.map(skill => skill.key),
      pendingChoices: [],
      unlockedEvolutionKeys: ['egg'],
      currentBossIndex: 0,
      currentBossHp: null,
      defeatedBossKeys: [],
      battleActionCount: 0,
      battleLog: ['フェニックスは静かに目を覚ました。'],
    },
  };
}

export function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const state = createInitialState();
    saveState(state);
    return state;
  }
  try {
    const parsed = JSON.parse(raw);
    const init = createInitialState();
    parsed.app ??= init.app;
    parsed.app.pendingBattleAction ??= null;
    parsed.app.battleFx ??= null;
    parsed.habits ??= init.habits;
    parsed.dailyLogs ??= {};
    parsed.player ??= init.player;
    parsed.player.energies ??= init.player.energies;
    parsed.player.learnedSkills ??= init.player.learnedSkills;
    parsed.player.pendingChoices ??= [];
    parsed.player.unlockedEvolutionKeys ??= ['egg'];
    parsed.player.currentBossIndex ??= 0;
    parsed.player.currentBossHp ??= null;
    parsed.player.defeatedBossKeys ??= [];
    parsed.player.battleActionCount ??= 0;
    parsed.player.battleLog ??= ['フェニックスは静かに目を覚ました。'];
    parsed.player.guardStacks ??= 0;
    parsed.habits = parsed.habits.map((h, i) => ({ note: '', attribute: 'fire', color: '#ef5350', ...h, order: h.order ?? i + 1 }));
    return parsed;
  } catch {
    const state = createInitialState();
    saveState(state);
    return state;
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportState(state) {
  return JSON.stringify(state, null, 2);
}
