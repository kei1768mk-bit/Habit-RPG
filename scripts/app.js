import { HEATMAP_STEPS } from '../data/config.js';
import { loadState, saveState, exportState, createInitialState } from './state.js';
import { addHabit, archiveHabit, moveHabit, predictHabitReward, toggleHabitForToday, updateHabit, updateHabitNote } from './habits.js';
import { ensureBoss, executeBattleAction, skillByKey, syncTodaySnapshot } from './progression.js';
import { dateKey } from './utils.js';
import { render, renderToast } from './render.js';

let state = loadState();
let activeTab = 'today';
let toastTimer;
let skillChoiceLock = false;
let selectedSkillChoiceKey = null;
const openNotes = {};
state.app.pendingBattleAction ??= null;
state.app.battleFx ??= null;

const dom = {
  pages: [...document.querySelectorAll('.page')],
  pageMap: {
    today: document.getElementById('page-today'),
    battle: document.getElementById('page-battle'),
    habits: document.getElementById('page-habits'),
    stats: document.getElementById('page-stats'),
    collection: document.getElementById('page-collection'),
  },
  tabButtons: [...document.querySelectorAll('.tab-button')],
  resetButton: document.getElementById('resetButton'),
  exportButton: document.getElementById('exportButton'),
  habitForm: document.getElementById('habitForm'),
  habitNameInput: document.getElementById('habitNameInput'),
  habitWeightInput: document.getElementById('habitWeightInput'),
  habitAttributeInput: document.getElementById('habitAttributeInput'),
  heatmapMoreButton: document.getElementById('heatmapMoreButton'),
  toast: document.getElementById('toast'),
  heroStage: document.getElementById('heroStage'),
  currentCharacterVisual: document.getElementById('currentCharacterVisual'),
  currentLevel: document.getElementById('currentLevel'),
  currentFormName: document.getElementById('currentFormName'),
  currentFormDesc: document.getElementById('currentFormDesc'),
  currentAttribute: document.getElementById('currentAttribute'),
  heroToNext: document.getElementById('heroToNext'),
  heroToNextXp: document.getElementById('heroToNextXp'),
  heroStreak: document.getElementById('heroStreak'),
  levelFill: document.getElementById('levelFill'),
  todayHabitList: document.getElementById('todayHabitList'),
  progressSummary: document.getElementById('progressSummary'),
  energySummary: document.getElementById('energySummary'),
  mainQuest: document.getElementById('mainQuest'),
  nextUnlockList: document.getElementById('nextUnlockList'),
  habitManageList: document.getElementById('habitManageList'),
  statsSummaryGrid: document.getElementById('statsSummaryGrid'),
  heatmapGrid: document.getElementById('heatmapGrid'),
  habitStatList: document.getElementById('habitStatList'),
  evolutionCollectionGrid: document.getElementById('evolutionCollectionGrid'),
  bossCollectionGrid: document.getElementById('bossCollectionGrid'),
  skillList: document.getElementById('skillList'),
  battleBossVisual: document.getElementById('battleBossVisual'),
  battleBossName: document.getElementById('battleBossName'),
  battleBossDesc: document.getElementById('battleBossDesc'),
  battleBossHpText: document.getElementById('battleBossHpText'),
  battleBossHpFill: document.getElementById('battleBossHpFill'),
  battlePlayerVisual: document.getElementById('battlePlayerVisual'),
  battlePlayerInfo: document.getElementById('battlePlayerInfo'),
  battleEnergyOrbit: document.getElementById('battleEnergyOrbit'),
  battleActionInfo: document.getElementById('battleActionInfo'),
  battleLog: document.getElementById('battleLog'),
  attackButtons: {
    basic: document.getElementById('basicAttackButton'),
    skill: document.getElementById('skillAttackButton'),
    guard: document.getElementById('guardButton'),
    ultimate: document.getElementById('ultimateAttackButton'),
  },
  skillChoiceModal: document.getElementById('skillChoiceModal'),
  skillChoiceTitle: document.getElementById('skillChoiceTitle'),
  skillChoiceList: document.getElementById('skillChoiceList'),
};

function showToast(message) {
  clearTimeout(toastTimer);
  renderToast(dom, message);
  toastTimer = setTimeout(() => renderToast(dom, ''), 2400);
}

function refresh(message = '') {
  syncTodaySnapshot(state);
  saveState(state);
  render(state, dom, actions);
  if (message) showToast(message);
}

function spawnOrbAnimation(sourceEl, targetEl, color) {
  if (!sourceEl || !targetEl) return;
  const from = sourceEl.getBoundingClientRect();
  const to = targetEl.getBoundingClientRect();
  const orb = document.createElement('div');
  orb.className = 'flying-orb';
  orb.style.setProperty('--orb-color', color);
  orb.style.left = `${from.left + from.width / 2}px`;
  orb.style.top = `${from.top + from.height / 2}px`;
  document.body.appendChild(orb);
  requestAnimationFrame(() => {
    orb.style.transform = `translate(${to.left + to.width / 2 - (from.left + from.width / 2)}px, ${to.top + to.height / 2 - (from.top + from.height / 2)}px) scale(0.4)`;
    orb.style.opacity = '0';
  });
  setTimeout(() => orb.remove(), 700);
}

function setBattleFx(fx) {
  state.app.battleFx = fx;
  render(state, dom, actions);
  setTimeout(() => {
    state.app.battleFx = null;
    render(state, dom, actions);
  }, 650);
}

function finalizeSkillChoice(skillKey) {
  const pending = state.player?.pendingChoices?.[0];
  if (!pending || !Array.isArray(pending.options)) return false;
  if (!pending.options.includes(skillKey)) return false;
  state.player.learnedSkills ??= [];
  if (!state.player.learnedSkills.includes(skillKey)) state.player.learnedSkills.push(skillKey);
  state.player.pendingChoices.shift();
  selectedSkillChoiceKey = null;
  skillChoiceLock = false;
  dom.skillChoiceModal.classList.add('hidden');
  dom.skillChoiceList.innerHTML = '';
  return true;
}

const actions = {
  get activeTab() { return activeTab; },
  get todayKey() { return dateKey(); },
  get openNotes() { return openNotes; },
  get selectedSkillChoiceKey() { return selectedSkillChoiceKey; },
  predictHabitReward(habitId) { return predictHabitReward(state, habitId); },
  skillByKey,
  onToggleHabit(habitId, sourceEl) {
    const result = toggleHabitForToday(state, habitId);
    const habit = state.habits.find(h => h.id === habitId);
    refresh([result.gainedXp ? `+${result.gainedXp} XP` : '', result.gainedEnergy ? `${habit?.name || ''} ${result.gainedEnergy}EN` : ''].filter(Boolean).join(' / ') || '更新しました');
    setTimeout(() => {
      if (habit && sourceEl) {
        spawnOrbAnimation(sourceEl, dom.currentCharacterVisual, '#ffd54f');
        spawnOrbAnimation(sourceEl, dom.currentCharacterVisual, habit.color);
      }
    }, 20);
  },
  onMoveHabit(habitId, dir) {
    moveHabit(state, habitId, dir);
    refresh();
  },
  onEditHabit(habit) {
    const name = prompt('習慣名', habit.name);
    if (name === null) return;
    const weightRaw = prompt('重み（1〜5）', String(habit.weight));
    if (weightRaw === null) return;
    const weight = Math.max(1, Math.min(5, Number(weightRaw) || 1));
    const attribute = prompt('属性（fire / water / wood / light / dark）', habit.attribute) || habit.attribute;
    updateHabit(state, habit.id, { name: name.trim() || habit.name, weight, attribute });
    refresh('編集しました');
  },
  onArchiveHabit(habitId) {
    archiveHabit(state, habitId);
    refresh('アーカイブしました');
  },
  onMoreHeatmap() {
    const nextStep = HEATMAP_STEPS.find(step => step > state.app.heatmapWeeksVisible);
    if (!nextStep) return;
    state.app.heatmapWeeksVisible = nextStep;
    refresh();
  },
  onSelectBattleElement(element) {
    state.player.selectedBattleElement = element;
    state.app.pendingBattleAction = null;
    render(state, dom, actions);
  },
  onChooseBattleAction(actionType) {
    state.app.pendingBattleAction = { actionType, count: 1 };
    render(state, dom, actions);
  },
  onChangeBattleCount(delta) {
    if (!state.app.pendingBattleAction) return;
    state.app.pendingBattleAction.count = Math.max(1, (state.app.pendingBattleAction.count || 1) + delta);
    render(state, dom, actions);
  },
  onCancelBattleAction() {
    state.app.pendingBattleAction = null;
    render(state, dom, actions);
  },
  onConfirmBattleAction() {
    const pending = state.app.pendingBattleAction;
    if (!pending) return;
    const result = executeBattleAction(state, pending.actionType, state.player.selectedBattleElement, pending.count || 1);
    state.app.pendingBattleAction = null;
    if (result.ok) {
      setBattleFx({ bossHit: result.damage > 0, bossDefeated: result.bossDefeated, damage: result.damage, element: state.player.selectedBattleElement });
      refresh(result.message || `${result.damage} ダメージ！`);
    } else {
      refresh(result.message);
    }
  },
  onToggleNote(habitId) {
    openNotes[habitId] = !openNotes[habitId];
    render(state, dom, actions);
  },
  onSaveHabitNote(habitId, note) {
    updateHabitNote(state, habitId, note);
    refresh('メモを保存しました');
  },
  onEditStartedAt() {
    const value = prompt('Totalの開始日を YYYY-MM-DD 形式で入力してください', state.app.startedAt);
    if (!value) return;
    state.app.startedAt = value;
    refresh('開始日を更新しました');
  },
  onEditHabitStartedAt(habitId) {
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit) return;
    const value = prompt('習慣の開始日を YYYY-MM-DD 形式で入力してください', habit.createdAt || state.app.startedAt);
    if (!value) return;
    updateHabit(state, habitId, { createdAt: value });
    refresh('開始日を更新しました');
  },
  onSelectSkillChoice(skillKey) {
    selectedSkillChoiceKey = selectedSkillChoiceKey === skillKey ? null : skillKey;
    render(state, dom, actions);
    return true;
  },
  onCancelSkillChoice() {
    selectedSkillChoiceKey = null;
    render(state, dom, actions);
  },
  onConfirmSkillChoice() {
    if (skillChoiceLock || !selectedSkillChoiceKey) return false;
    skillChoiceLock = true;
    const ok = finalizeSkillChoice(selectedSkillChoiceKey);
    if (ok) refresh('スキルを習得しました');
    else {
      skillChoiceLock = false;
      render(state, dom, actions);
    }
    return ok;
  },
};

for (const button of dom.tabButtons) {
  button.addEventListener('click', () => {
    activeTab = button.dataset.tab;
    render(state, dom, actions);
  });
}

dom.habitForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = dom.habitNameInput.value.trim();
  if (!name) return;
  addHabit(state, {
    name,
    weight: Math.max(1, Math.min(5, Number(dom.habitWeightInput.value) || 1)),
    attribute: dom.habitAttributeInput.value,
  });
  dom.habitForm.reset();
  dom.habitWeightInput.value = '1';
  dom.habitAttributeInput.value = 'fire';
  refresh('習慣を追加しました');
});

dom.exportButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(exportState(state));
    showToast('データを書き出しました');
  } catch {
    showToast('書き出しに失敗しました');
  }
});

dom.heatmapMoreButton.addEventListener('click', () => actions.onMoreHeatmap());
dom.attackButtons.basic.addEventListener('click', () => actions.onChooseBattleAction('basic'));
dom.attackButtons.skill.addEventListener('click', () => actions.onChooseBattleAction('skill'));
dom.attackButtons.guard.addEventListener('click', () => actions.onChooseBattleAction('guard'));
dom.attackButtons.ultimate.addEventListener('click', () => actions.onChooseBattleAction('ultimate'));

dom.battleActionInfo.addEventListener('click', (event) => {
  const step = event.target.closest('[data-battle-step]');
  const confirmButton = event.target.closest('[data-battle-confirm]');
  const cancelButton = event.target.closest('[data-battle-cancel]');
  if (step) actions.onChangeBattleCount(Number(step.dataset.battleStep || 0));
  if (confirmButton) actions.onConfirmBattleAction();
  if (cancelButton) actions.onCancelBattleAction();
});

dom.skillChoiceList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-skill]');
  const confirmButton = event.target.closest('[data-skill-confirm]');
  const cancelButton = event.target.closest('[data-skill-cancel]');
  if (button) {
    event.preventDefault();
    actions.onSelectSkillChoice(button.dataset.skill);
    return;
  }
  if (confirmButton) {
    event.preventDefault();
    actions.onConfirmSkillChoice();
    return;
  }
  if (cancelButton) {
    event.preventDefault();
    actions.onCancelSkillChoice();
  }
});

dom.resetButton.addEventListener('click', () => {
  if (!confirm('保存データを初期化しますか？')) return;
  state = createInitialState();
  activeTab = 'today';
  selectedSkillChoiceKey = null;
  refresh('データを初期化しました');
});

ensureBoss(state);
refresh();
