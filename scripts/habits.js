import { ELEMENTS, ENERGY_GAIN_PER_WEIGHT, XP_GAIN_PER_WEIGHT } from '../data/config.js';
import { uid, dateKey, clamp } from './utils.js';
import {
  activeHabits,
  addXp,
  claimQuestReward,
  displayHabitStreak,
  elementEnergyCap,
  ensureBoss,
  ensureDailyLog,
  globalStreakBonus,
  habitStreakBonus,
  syncTodaySnapshot,
} from './progression.js';

function colorForAttribute(attribute) {
  return ELEMENTS.find(e => e.key === attribute)?.color || '#ef5350';
}

export function addHabit(state, { name, attribute, weight }) {
  const habits = activeHabits(state);
  state.habits.push({
    id: uid('habit'),
    name,
    attribute,
    color: colorForAttribute(attribute),
    weight,
    note: '',
    order: habits.length ? habits[habits.length - 1].order + 1 : 1,
    archived: false,
    createdAt: dateKey(),
  });
  syncTodaySnapshot(state);
}

export function moveHabit(state, habitId, direction) {
  const habits = activeHabits(state);
  const index = habits.findIndex(h => h.id === habitId);
  if (index < 0) return;
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= habits.length) return;
  const a = state.habits.find(h => h.id === habits[index].id);
  const b = state.habits.find(h => h.id === habits[targetIndex].id);
  [a.order, b.order] = [b.order, a.order];
}

export function archiveHabit(state, habitId) {
  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) return;
  habit.archived = true;
  syncTodaySnapshot(state);
}

export function updateHabit(state, habitId, patch) {
  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) return;
  Object.assign(habit, patch);
  if (patch.attribute) habit.color = colorForAttribute(patch.attribute);
  syncTodaySnapshot(state);
}

export function updateHabitNote(state, habitId, note) {
  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) return;
  habit.note = note;
}

export function predictHabitReward(state, habitId) {
  const habit = activeHabits(state).find(h => h.id === habitId);
  if (!habit) return { xp: 0, energy: 0, streak: 0, streakBonus: 0 };
  const streakInfo = habitStreakBonus(state, habitId);
  const globalBonus = globalStreakBonus(state);
  const xp = Math.round(habit.weight * XP_GAIN_PER_WEIGHT * (1 + (streakInfo.habitXpPct + globalBonus.globalXpPct) / 100));
  const energy = Math.round(habit.weight * ENERGY_GAIN_PER_WEIGHT * (1 + streakInfo.habitEnergyPct / 100));
  return { xp, energy, streak: streakInfo.streak, streakBonus: streakInfo.habitXpPct };
}

export function toggleHabitForToday(state, habitId) {
  const habit = activeHabits(state).find(h => h.id === habitId);
  if (!habit) return { gainedXp: 0, gainedEnergy: 0, element: null, questReward: { xp: 0, energy: 0 } };
  ensureBoss(state);
  const key = dateKey();
  const log = ensureDailyLog(state, key);
  const completed = !!log.completedHabitIds[habitId];
  let gainedXp = 0;
  let gainedEnergy = 0;

  if (completed && !state.app.devMode) {
    return { gainedXp: 0, gainedEnergy: 0, element: habit.attribute, questReward: { xp: 0, energy: 0 }, alreadyDone: true };
  }

  if (completed && state.app.devMode) {
    delete log.completedHabitIds[habitId];
  } else {
    log.completedHabitIds[habitId] = true;
    const reward = predictHabitReward(state, habitId);
    gainedXp = reward.xp;
    gainedEnergy = reward.energy;
    const cap = elementEnergyCap(state);
    state.player.energies[habit.attribute] = clamp((state.player.energies[habit.attribute] || 0) + gainedEnergy, 0, cap);
    addXp(state, gainedXp);
    log.elementEnergySnapshot[habit.attribute] = (log.elementEnergySnapshot[habit.attribute] || 0) + gainedEnergy;
  }

  syncTodaySnapshot(state);
  log.earnedXpSnapshot = activeHabits(state).reduce((sum, h) => {
    if (!log.completedHabitIds[h.id]) return sum;
    return sum + predictHabitReward(state, h.id).xp;
  }, 0);

  const questReward = claimQuestReward(state);
  return { gainedXp, gainedEnergy, element: habit.attribute, questReward };
}
