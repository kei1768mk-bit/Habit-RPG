import { HEATMAP_STEPS } from '../data/config.js';
import { loadState, saveState, exportState } from './state.js';
import { addHabit, archiveHabit, moveHabit, toggleHabitForToday, updateHabit } from './habits.js';
import { claimAvailableQuestRewards, syncTodaySnapshot } from './progression.js';
import { dateKey } from './utils.js';
import { render, renderToast } from './render.js';

let state = loadState();
let activeTab = 'today';
let toastTimer;

const dom = {
  pages: [...document.querySelectorAll('.page')],
  pageMap: {
    today: document.getElementById('page-today'),
    habits: document.getElementById('page-habits'),
    stats: document.getElementById('page-stats'),
    collection: document.getElementById('page-collection'),
  },
  tabButtons: [...document.querySelectorAll('.tab-button')],
  resetButton: document.getElementById('resetButton'),
  exportButton: document.getElementById('exportButton'),
  habitForm: document.getElementById('habitForm'),
  habitNameInput: document.getElementById('habitNameInput'),
  habitColorInput: document.getElementById('habitColorInput'),
  habitWeightInput: document.getElementById('habitWeightInput'),
  heatmapMoreButton: document.getElementById('heatmapMoreButton'),
  toast: document.getElementById('toast'),
  currentCharacterVisual: document.getElementById('currentCharacterVisual'),
  currentLevel: document.getElementById('currentLevel'),
  currentFormName: document.getElementById('currentFormName'),
  currentFormDesc: document.getElementById('currentFormDesc'),
  currentAttribute: document.getElementById('currentAttribute'),
  nextEvolutionText: document.getElementById('nextEvolutionText'),
  todayDateLabel: document.getElementById('todayDateLabel'),
  todayXpText: document.getElementById('todayXpText'),
  todayCompletionText: document.getElementById('todayCompletionText'),
  todayProgressFill: document.getElementById('todayProgressFill'),
  toNextLevel: document.getElementById('toNextLevel'),
  globalStreakText: document.getElementById('globalStreakText'),
  levelFactorText: document.getElementById('levelFactorText'),
  skillPointText: document.getElementById('skillPointText'),
  skillPointTextCollection: document.getElementById('skillPointTextCollection'),
  habitCountText: document.getElementById('habitCountText'),
  dailyQuestList: document.getElementById('dailyQuestList'),
  todayHabitList: document.getElementById('todayHabitList'),
  bossStatusPill: document.getElementById('bossStatusPill'),
  bossVisual: document.getElementById('bossVisual'),
  bossNameText: document.getElementById('bossNameText'),
  bossDescText: document.getElementById('bossDescText'),
  bossRewardText: document.getElementById('bossRewardText'),
  bossFightArea: document.getElementById('bossFightArea'),
  bossHpText: document.getElementById('bossHpText'),
  bossFightState: document.getElementById('bossFightState'),
  bossHpFill: document.getElementById('bossHpFill'),
  nextUnlockList: document.getElementById('nextUnlockList'),
  habitManageList: document.getElementById('habitManageList'),
  statsSummaryGrid: document.getElementById('statsSummaryGrid'),
  heatmapGrid: document.getElementById('heatmapGrid'),
  habitStatList: document.getElementById('habitStatList'),
  evolutionCollectionGrid: document.getElementById('evolutionCollectionGrid'),
  bossCollectionGrid: document.getElementById('bossCollectionGrid'),
  skillList: document.getElementById('skillList'),
};

function showToast(message) {
  clearTimeout(toastTimer);
  renderToast(dom, message);
  toastTimer = setTimeout(() => renderToast(dom, ''), 2800);
}

function refresh(message = '') {
  syncTodaySnapshot(state);
  saveState(state);
  render(state, dom, actions);
  if (message) showToast(message);
}

const actions = {
  get activeTab() { return activeTab; },
  get todayKey() { return dateKey(); },
  onToggleHabit(habitId) {
    const result = toggleHabitForToday(state, habitId);
    let message = result.gainedXp > 0 ? `+${result.gainedXp} XP` : '更新しました';
    if (result.questRewards.gainedXp || result.questRewards.gainedSp) {
      const rewardText = [];
      if (result.questRewards.gainedXp) rewardText.push(`Quest +${result.questRewards.gainedXp}XP`);
      if (result.questRewards.gainedSp) rewardText.push(`Quest +${result.questRewards.gainedSp}SP`);
      message += ` / ${rewardText.join(' ')}`;
    }
    if (result.bossDefeated) message += ' / BOSS撃破！';
    refresh(message);
  },
  onMoveHabit(habitId, dir) {
    moveHabit(state, habitId, dir);
    refresh();
  },
  onEditHabit(habit) {
    const name = prompt('習慣名', habit.name);
    if (name === null) return;
    const weightRaw = prompt('重み（1〜9）', String(habit.weight));
    if (weightRaw === null) return;
    const weight = Math.max(1, Math.min(9, Number(weightRaw) || 1));
    const color = prompt('色（#RRGGBB）', habit.color) || habit.color;
    updateHabit(state, habit.id, { name: name.trim() || habit.name, weight, color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : habit.color });
    refresh('編集しました');
  },
  onArchiveHabit(habitId) {
    archiveHabit(state, habitId);
    refresh('アーカイブしました');
  },
  onUpgradeSkill(skillKey) {
    if (state.player.skillPoints <= 0) return;
    const current = state.player.skills[skillKey] || 0;
    const max = skillKey === 'guard' ? 3 : 10;
    if (current >= max) return;
    state.player.skills[skillKey] = current + 1;
    state.player.skillPoints -= 1;
    refresh(`${skillKey} を強化しました`);
  },
};

for (const button of dom.tabButtons) {
  button.addEventListener('click', () => {
    activeTab = button.dataset.tab;
    render(state, dom, actions);
  });
}

dom.resetButton.addEventListener('click', () => {
  if (!confirm('保存データを初期化しますか？')) return;
  localStorage.removeItem('habit-rpg-v3');
  location.reload();
});

dom.exportButton.addEventListener('click', async () => {
  const payload = exportState(state);
  try {
    await navigator.clipboard.writeText(payload);
    showToast('データをクリップボードにコピーしました');
  } catch {
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    showToast('新規タブにJSONを開きました');
  }
});

dom.habitForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = dom.habitNameInput.value.trim();
  if (!name) return showToast('習慣名を入力してください');
  addHabit(state, {
    name,
    color: dom.habitColorInput.value,
    weight: Math.max(1, Math.min(9, Number(dom.habitWeightInput.value) || 1)),
  });
  dom.habitForm.reset();
  dom.habitColorInput.value = '#ef5350';
  dom.habitWeightInput.value = '1';
  refresh('習慣を追加しました');
});

dom.heatmapMoreButton.addEventListener('click', () => {
  const current = state.app.heatmapWeeksVisible;
  const next = HEATMAP_STEPS.find(step => step > current);
  if (!next) return;
  state.app.heatmapWeeksVisible = next;
  refresh();
});

syncTodaySnapshot(state);
claimAvailableQuestRewards(state);
refresh();
