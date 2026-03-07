import {
  BATTLE_COSTS,
  ELEMENTS,
  ELEMENT_ADVANTAGE,
  ENEMY_ATTACK_INTERVAL,
  ENERGY_CAP_BASE,
  ENERGY_CAP_PER_5_LEVEL,
  ENERGY_GAIN_PER_WEIGHT,
  PLAYER_HP_BASE,
  PLAYER_HP_PER_LEVEL,
  STREAK_TIERS,
  XP_GAIN_PER_WEIGHT,
  progressFactor,
} from '../data/config.js';
import { BOSSES } from '../data/bosses.js';
import { EVOLUTIONS, PHOENIX_AFFINITIES } from '../data/evolutions.js';
import { ADVANCED_SKILLS, BASIC_SKILLS, SKILL_CHOICE_LEVELS } from '../data/skills.js';
import { addDays, clamp, dateKey, percent } from './utils.js';

export function activeHabits(state) {
  return state.habits.filter(h => !h.archived).sort((a, b) => a.order - b.order);
}

export function ensureDailyLog(state, key = dateKey()) {
  state.dailyLogs[key] ??= {
    completedHabitIds: {},
    earnedXpSnapshot: 0,
    completionRate: 0,
    totalWeightSnapshot: 0,
    elementEnergySnapshot: { fire: 0, water: 0, wood: 0, light: 0, dark: 0 },
    questClaimed: false,
  };
  return state.dailyLogs[key];
}

export function currentMaxXp(state) {
  return activeHabits(state).reduce((sum, h) => sum + h.weight * XP_GAIN_PER_WEIGHT, 0);
}

export function currentRequiredXp(state) {
  return Math.max(10, Math.ceil(currentMaxXp(state) * progressFactor(state.player.level)));
}

export function playerMaxHp(level) {
  return PLAYER_HP_BASE + level * PLAYER_HP_PER_LEVEL;
}

export function elementEnergyCap(state) {
  return ENERGY_CAP_BASE + Math.floor(state.player.level / 5) * ENERGY_CAP_PER_5_LEVEL;
}

export function ensureBoss(state) {
  const boss = BOSSES[state.player.currentBossIndex] || null;
  if (!boss) return null;
  if (state.player.currentBossHp == null) state.player.currentBossHp = boss.hp;
  return boss;
}

export function currentBoss(state) {
  return BOSSES[state.player.currentBossIndex] || null;
}

export function nextBoss(state) {
  return BOSSES[state.player.currentBossIndex + 1] || null;
}

export function getEvolutionForLevel(level) {
  let current = EVOLUTIONS[0];
  for (const evo of EVOLUTIONS) if (level >= evo.level) current = evo;
  return current;
}

export function nextEvolution(level) {
  return EVOLUTIONS.find(e => e.level > level) ?? null;
}

export function ensureEvolutionUnlocks(state) {
  for (const evo of EVOLUTIONS) {
    if (state.player.level >= evo.level && !state.player.unlockedEvolutionKeys.includes(evo.key)) {
      state.player.unlockedEvolutionKeys.push(evo.key);
    }
  }
}

export function affinitySummary(state) {
  return PHOENIX_AFFINITIES.find(a => a.key === state.player.affinity) || PHOENIX_AFFINITIES[0];
}

export function maybeUnlockAffinity(state) {
  if (state.player.level < 25) return;
  if (state.player.affinity !== 'unawakened') return;
  const learned = state.player.learnedSkills || [];
  if (learned.some(k => k.includes('flame') || k.includes('inferno') || k.includes('phoenix-ultima'))) state.player.affinity = 'flame';
  else if (learned.some(k => k.includes('storm') || k.includes('aqua') || k.includes('tidal'))) state.player.affinity = 'storm';
  else state.player.affinity = 'frost';
}

export function displayHabitStreak(state, habitId) {
  const today = dateKey();
  const todayLog = ensureDailyLog(state, today);
  const completedToday = !!todayLog.completedHabitIds[habitId];
  let cursor = completedToday ? today : dateKey(addDays(today, -1));
  let streak = 0;
  while (cursor >= state.app.startedAt) {
    const log = state.dailyLogs[cursor];
    if (log?.completedHabitIds?.[habitId]) streak += 1;
    else break;
    cursor = dateKey(addDays(cursor, -1));
  }
  return streak;
}

export function displayGlobalStreak(state) {
  const today = dateKey();
  const todayLog = ensureDailyLog(state, today);
  const todayClear = (todayLog.totalWeightSnapshot || 0) > 0 && todayLog.completionRate >= 1;
  let cursor = todayClear ? today : dateKey(addDays(today, -1));
  let streak = 0;
  while (cursor >= state.app.startedAt) {
    const log = state.dailyLogs[cursor];
    if (log && log.totalWeightSnapshot > 0 && log.completionRate >= 1) streak += 1;
    else break;
    cursor = dateKey(addDays(cursor, -1));
  }
  return streak;
}

function streakTier(days) {
  let current = STREAK_TIERS[0];
  for (const tier of STREAK_TIERS) if (days >= tier.days) current = tier;
  return current.days <= days ? current : { days:0, habitXpPct:0, habitEnergyPct:0, globalAtkPct:0, globalXpPct:0, label:'None' };
}

export function habitStreakBonus(state, habitId) {
  const streak = displayHabitStreak(state, habitId);
  return { streak, ...streakTier(streak) };
}

export function globalStreakBonus(state) {
  const streak = displayGlobalStreak(state);
  return { streak, ...streakTier(streak) };
}

export function currentEarnedXp(state, key = dateKey()) {
  return ensureDailyLog(state, key).earnedXpSnapshot || 0;
}

export function currentEnergySummary(state, key = dateKey()) {
  return ensureDailyLog(state, key).elementEnergySnapshot || { fire: 0, water: 0, wood: 0, light: 0, dark: 0 };
}

export function totalCurrentEnergy(state) {
  return Object.values(state.player.energies || {}).reduce((sum, v) => sum + v, 0);
}

export function syncTodaySnapshot(state, key = dateKey()) {
  const log = ensureDailyLog(state, key);
  const habits = activeHabits(state);
  const totalWeight = habits.reduce((sum, h) => sum + h.weight, 0);
  const earnedWeight = habits.reduce((sum, h) => sum + (log.completedHabitIds[h.id] ? h.weight : 0), 0);
  log.totalWeightSnapshot = totalWeight;
  log.completionRate = totalWeight ? earnedWeight / totalWeight : 0;
  log.updatedAt = Date.now();
  return log;
}

export function addXp(state, amount) {
  if (amount <= 0) return { levelsGained: 0, queuedChoices: 0 };
  state.player.totalXp += amount;
  state.player.xpInLevel += amount;
  let levelsGained = 0;
  let queuedChoices = 0;
  while (state.player.xpInLevel >= currentRequiredXp(state)) {
    state.player.xpInLevel -= currentRequiredXp(state);
    state.player.level += 1;
    state.player.maxHp = playerMaxHp(state.player.level);
    state.player.hp = state.player.maxHp;
    levelsGained += 1;
    ensureEvolutionUnlocks(state);
    maybeUnlockAffinity(state);
    if (SKILL_CHOICE_LEVELS.includes(state.player.level)) {
      queuedChoices += queueSkillChoice(state, state.player.level);
    }
    pushBattleLog(state, `Lv ${state.player.level} に上がった！`);
  }
  return { levelsGained, queuedChoices };
}

export function mainQuest(state) {
  const habits = activeHabits(state);
  const target = Math.max(1, Math.ceil(habits.length * 0.6));
  const achieved = Object.keys(ensureDailyLog(state).completedHabitIds).length >= target;
  return {
    key: 'main',
    title: `今日のメインクエスト：習慣を${target}個達成`,
    description: '達成で XP +20 / 任意属性EN +2',
    done: achieved,
    rewardXp: 20,
    rewardEnergy: 2,
  };
}

export function claimQuestReward(state) {
  const quest = mainQuest(state);
  const log = ensureDailyLog(state);
  if (!quest.done || log.questClaimed) return { xp: 0, element: null, energy: 0 };
  log.questClaimed = true;
  const element = state.player.selectedBattleElement || 'fire';
  const cap = elementEnergyCap(state);
  state.player.energies[element] = clamp((state.player.energies[element] || 0) + quest.rewardEnergy, 0, cap);
  addXp(state, quest.rewardXp);
  pushBattleLog(state, `クエスト達成！ XP +${quest.rewardXp} / ${element.toUpperCase()} EN +${quest.rewardEnergy}`);
  return { xp: quest.rewardXp, element, energy: quest.rewardEnergy };
}

export function queueSkillChoice(state, level) {
  const learned = new Set(state.player.learnedSkills || []);
  const pool = ADVANCED_SKILLS.filter(skill => skill.unlockLevel <= level && !learned.has(skill.key));
  if (!pool.length) return 0;
  const choices = pool.slice(0, 3);
  state.player.pendingChoices.push({ level, options: choices.map(s => s.key) });
  return 1;
}

export function currentPendingChoice(state) {
  return state.player.pendingChoices?.[0] || null;
}

export function resolveSkillChoice(state, skillKey) {
  const choice = currentPendingChoice(state);
  if (!choice) return false;
  if (!choice.options.includes(skillKey)) return false;
  if (!state.player.learnedSkills.includes(skillKey)) state.player.learnedSkills.push(skillKey);
  state.player.pendingChoices.shift();
  pushBattleLog(state, `新スキル習得：${skillByKey(skillKey)?.name || skillKey}`);
  return true;
}

export function skillByKey(skillKey) {
  return [...BASIC_SKILLS, ...ADVANCED_SKILLS].find(skill => skill.key === skillKey) || null;
}

export function learnedSkillObjects(state) {
  const learned = new Set(state.player.learnedSkills || []);
  return [...BASIC_SKILLS, ...ADVANCED_SKILLS].filter(skill => learned.has(skill.key));
}

export function bestAdvancedSkillForElement(state, element) {
  return learnedSkillObjects(state)
    .filter(skill => skill.element === element && skill.type !== 'basic')
    .sort((a, b) => b.power - a.power)[0] || null;
}

export function getElementModifier(attackElement, bossElement) {
  if (!attackElement || !bossElement) return 1;
  if (ELEMENT_ADVANTAGE[attackElement]?.includes(bossElement)) return 1.5;
  if (ELEMENT_ADVANTAGE[bossElement]?.includes(attackElement)) return 0.7;
  return 1;
}

export function elementStateList(state) {
  const cap = elementEnergyCap(state);
  return ELEMENTS.map(el => ({ ...el, value: state.player.energies?.[el.key] || 0, cap }));
}

export function battleActionMeta(state, actionType, element) {
  const basic = BASIC_SKILLS.find(skill => skill.element === element);
  const advanced = bestAdvancedSkillForElement(state, element);
  const ultimate = bestUltimateSkillForElement(state, element);
  if (actionType === 'basic') return basic;
  if (actionType === 'skill') return advanced || { ...basic, name: `${basic?.name || '強技'}未解放`, locked: true, description: 'Lvアップで強技を解放' };
  if (actionType === 'guard') return { key: 'guard', type: 'guard', element, name: 'Guard', cost: BATTLE_COSTS.guard, power: 0, description: '次の敵攻撃を軽減。' };
  if (actionType === 'ultimate') return ultimate || { key: `ultimate-${element}`, type: 'ultimate', element, name: '必殺技未解放', cost: BATTLE_COSTS.ultimate, power: 0, locked: true, description: 'Lvアップで必殺技を解放。' };
  return basic;
}

function spendElementEnergy(state, element, cost) {
  const current = state.player.energies[element] || 0;
  if (current < cost) return false;
  state.player.energies[element] = current - cost;
  return true;
}

function globalAttackBonusPct(state) {
  return globalStreakBonus(state).globalAtkPct || 0;
}

function enemyAttack(state, boss) {
  const raw = boss.attack;
  let damage = raw;
  if (state.player.guardStacks > 0) {
    damage = Math.round(damage * 0.5);
    state.player.guardStacks -= 1;
  }
  state.player.hp = clamp(state.player.hp - damage, 0, state.player.maxHp);
  pushBattleLog(state, `${boss.name} のこうげき！`);
  pushBattleLog(state, `あなたは ${damage} ダメージ受けた！`);
  let defeated = false;
  if (state.player.hp <= 0) {
    defeated = true;
    state.player.hp = state.player.maxHp;
    for (const key of Object.keys(state.player.energies)) state.player.energies[key] = Math.max(0, state.player.energies[key] - 2);
    pushBattleLog(state, 'フェニックスは倒れた… 属性エナジーが少し失われた。');
  }
  return { damage, defeated };
}

export function executeBattleAction(state, actionType, attackElement, repeat = 1) {
  const boss = ensureBoss(state);
  if (!boss) return { ok: false, message: '戦うボスがいません。' };
  const skill = battleActionMeta(state, actionType, attackElement);
  if (!skill) return { ok: false, message: 'その行動は使えません。' };
  if (skill.locked) return { ok: false, message: 'まだ解放されていません。' };
  repeat = Math.max(1, Number(repeat) || 1);
  const totalCost = skill.cost * repeat;
  if (!spendElementEnergy(state, attackElement, totalCost)) {
    return { ok: false, message: `${ELEMENTS.find(e => e.key === attackElement)?.name || attackElement}EN が足りません。` };
  }

  let message = '';
  let damage = 0;
  let rewardXp = 0;
  let bossDefeated = false;
  let enemyResult = null;

  if (skill.type === 'guard') {
    state.player.guardStacks += 1;
    pushBattleLog(state, 'あなたはガードの構えを取った！');
    message = 'ガードを展開した';
  } else if (skill.type === 'heal') {
    const healAmount = 26 * repeat;
    state.player.hp = clamp(state.player.hp + healAmount, 0, state.player.maxHp);
    pushBattleLog(state, `あなたの${skill.name}！`);
    pushBattleLog(state, `${healAmount} 回復した！`);
    message = `${healAmount} 回復`;
  } else {
    const mod = getElementModifier(attackElement, boss.weakness);
    const globalAtk = 1 + globalAttackBonusPct(state) / 100;
    damage = Math.max(1, Math.round(skill.power * repeat * mod * globalAtk));
    state.player.currentBossHp = clamp(state.player.currentBossHp - damage, 0, boss.hp);
    pushBattleLog(state, `あなたの${skill.name}！`);
    if (mod > 1) pushBattleLog(state, '弱点を突いた！');
    else if (mod < 1) pushBattleLog(state, 'いまひとつのようだ…');
    pushBattleLog(state, `${boss.name} に ${damage} ダメージ！`);
    if (skill.key === 'holy-surge') {
      addXp(state, 5);
      pushBattleLog(state, '聖なる力で XP +5！');
    }
    message = `${skill.name} で ${damage} ダメージ`;

    if (state.player.currentBossHp <= 0) {
      bossDefeated = true;
      rewardXp = boss.rewardXp;
      if (!state.player.defeatedBossKeys.includes(boss.key)) state.player.defeatedBossKeys.push(boss.key);
      state.player.currentBossIndex += 1;
      state.player.currentBossHp = null;
      addXp(state, rewardXp);
      pushBattleLog(state, `${boss.name} をたおした！`);
      pushBattleLog(state, `報酬 XP +${rewardXp}`);
      message = `${boss.name} を討伐！ +${rewardXp} XP`;
    }
  }

  state.player.battleActionCount += 1;
  if (!bossDefeated && state.player.battleActionCount % ENEMY_ATTACK_INTERVAL === 0) {
    enemyResult = enemyAttack(state, boss);
    if (state.player.guardStacks < 0) state.player.guardStacks = 0;
  }

  ensureBoss(state);
  return { ok: true, damage, bossDefeated, rewardXp, enemyResult, message, skill, totalCost, repeat };
}



export function nextSkillChoiceLevel(level) {
  return SKILL_CHOICE_LEVELS.find(v => v > level) || null;
}

export function bestUltimateSkillForElement(state, element) {
  return learnedSkillObjects(state)
    .filter(skill => skill.element === element && skill.type === 'ultimate')
    .sort((a, b) => b.power - a.power)[0] || null;
}

export function skillCollectionByElement(state) {
  const learned = new Set(state.player.learnedSkills || []);
  return ELEMENTS.map(el => {
    const basic = BASIC_SKILLS.find(skill => skill.element === el.key);
    const advanced = ADVANCED_SKILLS.filter(skill => skill.element === el.key && skill.type !== 'ultimate')
      .sort((a, b) => a.unlockLevel - b.unlockLevel)[0] || null;
    const ultimate = ADVANCED_SKILLS.filter(skill => skill.element === el.key && skill.type === 'ultimate')
      .sort((a, b) => a.unlockLevel - b.unlockLevel)[0] || null;
    return {
      element: el.key,
      rows: [
        basic ? { label: '弱技', unlocked: learned.has(basic.key), name: basic.name, description: basic.description, unlockText: '初期解放' } : null,
        advanced ? { label: '強技', unlocked: learned.has(advanced.key), name: advanced.name, description: advanced.description, unlockText: `Lv.${advanced.unlockLevel}で解放` } : null,
        ultimate ? { label: '必殺技', unlocked: learned.has(ultimate.key), name: ultimate.name, description: ultimate.description, unlockText: `Lv.${ultimate.unlockLevel}で解放` } : null,
      ].filter(Boolean),
    };
  });
}

export function heatmapEntries(state) {
  const entries = [];
  let key = state.app.startedAt;
  const today = dateKey();
  while (key <= today) {
    const log = state.dailyLogs[key];
    entries.push({ key, rate: log?.completionRate ?? 0, label: `${key} / ${percent(log?.completionRate ?? 0, 1)}%` });
    key = dateKey(addDays(key, 1));
  }
  return entries;
}

export function streakBonusTable() {
  return STREAK_TIERS;
}
