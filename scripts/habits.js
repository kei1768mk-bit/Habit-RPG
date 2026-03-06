import { uid, dateKey } from './utils.js';
import { activeHabits, currentEarnedXp, currentMaxXp, syncTodaySnapshot, applyBossDamage, addXp, growthMultiplier, claimAvailableQuestRewards, maybeSpawnBoss } from './progression.js';

export function addHabit(state, { name, color, weight }) {
  const habits = activeHabits(state);
  state.habits.push({
    id: uid('habit'),
    name,
    color,
    weight,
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
  const current = habits[index];
  const target = habits[targetIndex];
  const a = state.habits.find(h => h.id === current.id);
  const b = state.habits.find(h => h.id === target.id);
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
  syncTodaySnapshot(state);
}

export function toggleHabitForToday(state, habitId) {
  const habits = activeHabits(state);
  const habit = habits.find(h => h.id === habitId);
  if (!habit) return { gainedXp: 0, levelsGained: 0, bossDefeated: false, questRewards: { gainedXp: 0, gainedSp: 0 } };
  const today = dateKey();
  const log = state.dailyLogs[today] ?? { completedHabitIds: {}, questClaims: {} };
  state.dailyLogs[today] = log;
  const completed = !!log.completedHabitIds[habitId];

  let gainedXp = 0;
  let levelsGained = 0;
  let bossDefeated = false;

  if (completed) {
    delete log.completedHabitIds[habitId];
  } else {
    log.completedHabitIds[habitId] = habit.weight;
    maybeSpawnBoss(state);
    const bossOutcome = applyBossDamage(state, habit.weight);
    if (bossOutcome.defeated) {
      bossDefeated = true;
      const levelUp = addXp(state, bossOutcome.rewardXp);
      levelsGained += levelUp.levelsGained;
      gainedXp += bossOutcome.rewardXp;
    }
    const earned = Math.max(1, Math.round(habit.weight * growthMultiplier(state)));
    const levelUp = addXp(state, earned);
    gainedXp += earned;
    levelsGained += levelUp.levelsGained;
  }

  syncTodaySnapshot(state);
  const questRewards = claimAvailableQuestRewards(state);
  return { gainedXp, levelsGained, bossDefeated, questRewards };
}
