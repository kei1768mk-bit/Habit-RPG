import { progressFactor } from '../data/config.js';
import { BOSSES } from '../data/bosses.js';
import { EVOLUTIONS } from '../data/evolutions.js';
import { DAY_MS, addDays, clamp, dateKey, percent, sum } from './utils.js';

export function activeHabits(state) {
  return state.habits.filter(h => !h.archived).sort((a, b) => a.order - b.order);
}

export function ensureDailyLog(state, key = dateKey()) {
  state.dailyLogs[key] ??= {
    completedHabitIds: {},
    maxXpSnapshot: 0,
    earnedXpSnapshot: 0,
    completionRate: 0,
    questClaims: {},
    updatedAt: Date.now(),
  };
  return state.dailyLogs[key];
}

export function currentMaxXp(state) {
  return sum(activeHabits(state).map(h => h.weight));
}

export function currentRequiredXp(state) {
  return Math.max(1, Math.ceil(currentMaxXp(state) * progressFactor(state.player.level)));
}

export function currentEarnedXp(state, key = dateKey()) {
  const log = ensureDailyLog(state, key);
  return Object.values(log.completedHabitIds).reduce((acc, v) => acc + (v || 0), 0);
}

export function growthMultiplier(state) {
  return 1 + state.player.skills.growth * 0.05;
}

export function attackMultiplier(state) {
  return 1 + state.player.skills.attack * 0.05;
}

export function guardSkips(state) {
  return state.player.skills.guard || 0;
}

export function syncTodaySnapshot(state, key = dateKey()) {
  const log = ensureDailyLog(state, key);
  log.maxXpSnapshot = currentMaxXp(state);
  log.earnedXpSnapshot = currentEarnedXp(state, key);
  log.completionRate = log.maxXpSnapshot ? log.earnedXpSnapshot / log.maxXpSnapshot : 0;
  log.updatedAt = Date.now();
  return log;
}

export function getEvolutionForLevel(level) {
  let current = EVOLUTIONS[0];
  for (const evo of EVOLUTIONS) {
    if (level >= evo.level) current = evo;
  }
  return current;
}

export function nextEvolution(level) {
  return EVOLUTIONS.find(e => e.level > level) ?? null;
}

export function unlockedAttribute(state) {
  return state.player.attribute || 'unawakened';
}

export function ensureEvolutionUnlocks(state) {
  for (const evo of EVOLUTIONS) {
    if (state.player.level >= evo.level && !state.player.unlockedEvolutionKeys.includes(evo.key)) {
      state.player.unlockedEvolutionKeys.push(evo.key);
    }
  }
}

export function maybeUnlockAttribute(state) {
  if (state.player.level < 25) return;
  if (state.player.attribute !== 'unawakened') return;
  const maxSkill = Object.entries(state.player.skills).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'growth';
  state.player.attribute = maxSkill === 'attack' ? 'flame' : maxSkill === 'guard' ? 'frost' : 'storm';
}

export function bossForLevel(level) {
  return BOSSES.find(b => b.level === level) ?? null;
}

export function nextBoss(state) {
  return BOSSES.find(b => !state.player.defeatedBossKeys.includes(b.key) && b.level >= state.player.level) ?? null;
}

export function maybeSpawnBoss(state) {
  if (state.player.activeBossKey) return;
  const boss = bossForLevel(state.player.level);
  if (!boss) return;
  if (state.player.defeatedBossKeys.includes(boss.key)) return;
  state.player.activeBossKey = boss.key;
  state.player.activeBossHp = boss.hp;
}

export function activeBoss(state) {
  if (!state.player.activeBossKey) return null;
  return BOSSES.find(b => b.key === state.player.activeBossKey) ?? null;
}

export function bossRewardXp(state) {
  const boss = activeBoss(state);
  return boss?.rewardXp ?? 0;
}

export function applyBossDamage(state, baseDamage) {
  const boss = activeBoss(state);
  if (!boss) return { defeated: false, damage: 0, rewardXp: 0 };
  const damage = Math.max(1, Math.round(baseDamage * attackMultiplier(state)));
  state.player.activeBossHp = clamp(state.player.activeBossHp - damage, 0, boss.hp);
  if (state.player.activeBossHp === 0) {
    state.player.defeatedBossKeys.push(boss.key);
    state.player.activeBossKey = null;
    state.player.activeBossHp = 0;
    return { defeated: true, damage, rewardXp: boss.rewardXp };
  }
  return { defeated: false, damage, rewardXp: 0 };
}

export function addXp(state, amount) {
  if (amount <= 0) return { levelsGained: 0 };
  state.player.totalXp += amount;
  state.player.xpInLevel += amount;
  let levelsGained = 0;
  while (state.player.xpInLevel >= currentRequiredXp(state)) {
    state.player.xpInLevel -= currentRequiredXp(state);
    state.player.level += 1;
    state.player.skillPoints += 1;
    state.player.lastLevelUpAt = Date.now();
    levelsGained += 1;
    ensureEvolutionUnlocks(state);
    maybeUnlockAttribute(state);
    maybeSpawnBoss(state);
  }
  return { levelsGained };
}

export function questDefinitions(state) {
  const maxXp = Math.max(1, currentMaxXp(state));
  const habitCount = Math.max(1, activeHabits(state).length);
  const global = displayGlobalStreak(state);
  return [
    {
      key: 'count',
      title: `習慣を${Math.min(habitCount, Math.max(1, Math.ceil(habitCount * 0.5)))}個達成`,
      description: '今日の達成数を積み上げる',
      rewardType: 'xp',
      rewardValue: 2,
      done: Object.keys(ensureDailyLog(state).completedHabitIds).length >= Math.min(habitCount, Math.max(1, Math.ceil(habitCount * 0.5))),
    },
    {
      key: 'xp',
      title: `合計XP ${Math.max(1, Math.ceil(maxXp * 0.6))}以上`,
      description: '重みの大きい習慣で一気に稼ぐ',
      rewardType: 'xp',
      rewardValue: 3,
      done: ensureDailyLog(state).earnedXpSnapshot >= Math.max(1, Math.ceil(maxXp * 0.6)),
    },
    {
      key: 'streak',
      title: 'ストリークを維持',
      description: '昨日までの連続を今日もつなぐ',
      rewardType: 'sp',
      rewardValue: global > 0 ? 1 : 2,
      done: Object.keys(ensureDailyLog(state).completedHabitIds).length > 0 || displayGlobalStreak(state) > 0,
    },
  ];
}

export function claimAvailableQuestRewards(state) {
  const log = ensureDailyLog(state);
  const quests = questDefinitions(state);
  let gainedXp = 0;
  let gainedSp = 0;
  for (const quest of quests) {
    if (!quest.done || log.questClaims[quest.key]) continue;
    log.questClaims[quest.key] = true;
    if (quest.rewardType === 'xp') {
      gainedXp += quest.rewardValue;
    } else {
      state.player.skillPoints += quest.rewardValue;
      gainedSp += quest.rewardValue;
    }
  }
  if (gainedXp > 0) addXp(state, gainedXp);
  return { gainedXp, gainedSp };
}

export function displayHabitStreak(state, habitId) {
  const today = dateKey();
  const todayLog = ensureDailyLog(state, today);
  const completedToday = !!todayLog.completedHabitIds[habitId];
  let cursorKey = completedToday ? today : dateKey(addDays(today, -1));
  let streak = 0;
  let skips = guardSkips(state);
  while (true) {
    const log = state.dailyLogs[cursorKey];
    const hit = !!log?.completedHabitIds?.[habitId];
    if (hit) {
      streak += 1;
    } else if (streak > 0 && skips > 0) {
      skips -= 1;
    } else {
      break;
    }
    cursorKey = dateKey(addDays(cursorKey, -1));
    if (cursorKey < state.app.startedAt) break;
  }
  if (!completedToday && streak === 0) {
    const yesterdayKey = dateKey(addDays(today, -1));
    cursorKey = yesterdayKey;
    skips = guardSkips(state);
    while (true) {
      const log = state.dailyLogs[cursorKey];
      const hit = !!log?.completedHabitIds?.[habitId];
      if (hit) streak += 1;
      else if (streak > 0 && skips > 0) skips -= 1;
      else break;
      cursorKey = dateKey(addDays(cursorKey, -1));
      if (cursorKey < state.app.startedAt) break;
    }
  }
  return streak;
}

export function displayGlobalStreak(state) {
  const today = dateKey();
  const todayLog = ensureDailyLog(state, today);
  const todayComplete = todayLog.maxXpSnapshot > 0 && todayLog.earnedXpSnapshot >= todayLog.maxXpSnapshot;
  let cursorKey = todayComplete ? today : dateKey(addDays(today, -1));
  let streak = 0;
  let skips = guardSkips(state);
  while (true) {
    const log = state.dailyLogs[cursorKey];
    const hit = !!log && log.maxXpSnapshot > 0 && log.earnedXpSnapshot >= log.maxXpSnapshot;
    if (hit) {
      streak += 1;
    } else if (streak > 0 && skips > 0) {
      skips -= 1;
    } else {
      break;
    }
    cursorKey = dateKey(addDays(cursorKey, -1));
    if (cursorKey < state.app.startedAt) break;
  }
  return streak;
}

export function heatmapEntries(state) {
  const entries = [];
  const start = state.app.startedAt;
  const today = dateKey();
  let key = start;
  while (key <= today) {
    const log = state.dailyLogs[key];
    const rate = log?.completionRate ?? 0;
    entries.push({ key, rate, label: `${key} / ${percent(log?.earnedXpSnapshot ?? 0, log?.maxXpSnapshot ?? 0)}%` });
    key = dateKey(addDays(key, 1));
  }
  return entries;
}
