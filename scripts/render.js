import { HEATMAP_STEPS, progressFactor } from '../data/config.js';
import { SKILLS } from '../data/skills.js';
import { bossCards, evolutionCards, attributeEvolutionCards, attributeSummary } from './collection.js';
import {
  activeBoss,
  activeHabits,
  bossRewardXp,
  currentEarnedXp,
  currentMaxXp,
  currentRequiredXp,
  displayGlobalStreak,
  displayHabitStreak,
  getEvolutionForLevel,
  heatmapEntries,
  nextBoss,
  nextEvolution,
  questDefinitions,
} from './progression.js';
import { formatDate, percent } from './utils.js';

function attributeClass(key) {
  return ['flame', 'storm', 'frost'].includes(key) ? key : 'unawakened';
}

/* =========================
   Phoenix image mapping
========================= */
const phoenixImages = {
  egg: 'assets/characters/phoenix/sacred_egg.png',
  ember: 'assets/characters/phoenix/ember_bird.png',
  hawk: 'assets/characters/phoenix/fire_hawk.png',
  blazing: 'assets/characters/phoenix/blazing_phoenix.png',
  solar: 'assets/characters/phoenix/solar_phoenix.png',
  eternal: 'assets/characters/phoenix/eternal_phoenix.png',
  flame: 'assets/characters/phoenix/flame_phoenix.png',
  storm: 'assets/characters/phoenix/storm_phoenix.png',
  frost: 'assets/characters/phoenix/frost_phoenix.png',
};

function getPhoenixStage(level, attribute) {
  if (level < 3) return phoenixImages.egg;
  if (level < 6) return phoenixImages.ember;
  if (level < 10) return phoenixImages.hawk;
  if (level < 15) return phoenixImages.blazing;
  if (level < 20) return phoenixImages.solar;
  if (level < 25) return phoenixImages.eternal;

  if (attribute === 'flame') return phoenixImages.flame;
  if (attribute === 'storm') return phoenixImages.storm;
  if (attribute === 'frost') return phoenixImages.frost;

  return phoenixImages.eternal;
}

function renderHeroCharacter(state, dom) {
  const target = dom.currentCharacterVisual;
  if (!target) return;

  const attribute = attributeSummary(state);
  const imagePath = getPhoenixStage(state.player.level, attribute.key);

  let auraClass = '';
  if (attribute.key === 'flame') auraClass = 'flame';
  if (attribute.key === 'storm') auraClass = 'storm';
  if (attribute.key === 'frost') auraClass = 'frost';

  target.innerHTML = `
    <img
      src="${imagePath}"
      class="phoenix-character ${auraClass}"
      alt="Phoenix Character"
      onerror="this.style.display='none'; this.parentElement.textContent='画像が見つかりません';"
    >
  `;
}

function heatColor(rate) {
  if (rate >= 1) return '#13b47a';
  if (rate >= 0.7) return '#63d5ab';
  if (rate >= 0.4) return '#9fe5c9';
  if (rate > 0) return '#d9f4e8';
  return '#eef3fb';
}

export function render(state, dom, actions) {
  renderTabs(dom, actions.activeTab);
  renderToday(state, dom, actions);
  renderHabits(state, dom, actions);
  renderStats(state, dom, actions);
  renderCollection(state, dom, actions);
}

export function renderToast(dom, message = '') {
  dom.toast.textContent = message;
}

function renderTabs(dom, activeTab) {
  for (const page of dom.pages) page.classList.remove('active');
  for (const button of dom.tabButtons) {
    button.classList.toggle('active', button.dataset.tab === activeTab);
  }
  dom.pageMap[activeTab].classList.add('active');
}

function renderToday(state, dom, actions) {
  renderHeroCharacter(state, dom);

  const evo = getEvolutionForLevel(state.player.level);
  const nextEvo = nextEvolution(state.player.level);
  const maxXp = currentMaxXp(state);
  const earnedXp = currentEarnedXp(state);
  const requiredXp = currentRequiredXp(state);
  const completion = percent(earnedXp, Math.max(1, maxXp));

  dom.currentLevel.textContent = state.player.level;
  dom.currentFormName.textContent = evo.name;
  dom.currentFormDesc.textContent = evo.description;

  const attribute = attributeSummary(state);
  dom.currentAttribute.textContent = attribute.name;
  dom.currentAttribute.className = `attribute-badge ${attributeClass(attribute.key)}`;

  dom.nextEvolutionText.textContent = nextEvo
    ? `次の進化まで あと${nextEvo.level - state.player.level}Lv`
    : '最終進化済み';

  dom.todayDateLabel.textContent = formatDate(new Date());
  dom.todayXpText.textContent = `XP ${earnedXp} / ${maxXp}`;
  dom.todayCompletionText.textContent = `達成率 ${completion}%`;
  dom.todayProgressFill.style.width = `${Math.min(100, completion)}%`;
  dom.toNextLevel.textContent = Math.max(0, requiredXp - state.player.xpInLevel);
  dom.globalStreakText.textContent = `${displayGlobalStreak(state)}日`;
  dom.levelFactorText.textContent = `×${progressFactor(state.player.level).toFixed(1)}`;
  dom.skillPointText.textContent = state.player.skillPoints;
  dom.skillPointTextCollection.textContent = `SP ${state.player.skillPoints}`;
  dom.habitCountText.textContent = `${activeHabits(state).length} habits / Max XP ${maxXp}`;

  /* Daily Quests */
  const quests = questDefinitions(state);
  dom.dailyQuestList.innerHTML = '';
  for (const quest of quests) {
    const claimed = !!state.dailyLogs[actions.todayKey]?.questClaims?.[quest.key];
    const item = document.createElement('div');
    item.className = 'quest-item';
    item.innerHTML = `
      <div class="quest-left">
        <div class="quest-check ${quest.done || claimed ? 'done' : ''}">
          ${quest.done || claimed ? '✓' : ''}
        </div>
        <div class="quest-meta">
          <div class="quest-title">${quest.title}</div>
          <div class="quest-desc">${quest.description}</div>
        </div>
      </div>
      <div class="quest-reward">
        ${
          claimed
            ? 'CLAIMED'
            : quest.rewardType === 'xp'
              ? `+${quest.rewardValue} XP`
              : `+${quest.rewardValue} SP`
        }
      </div>
    `;
    dom.dailyQuestList.appendChild(item);
  }

  /* Today habits */
  dom.todayHabitList.innerHTML = '';
  const habits = activeHabits(state);
  if (!habits.length) {
    dom.todayHabitList.innerHTML = '<div class="helper-text">Habitsタブで習慣を追加してください。</div>';
  }

  for (const habit of habits) {
    const done = !!state.dailyLogs[actions.todayKey]?.completedHabitIds?.[habit.id];
    const card = document.createElement('button');
    card.className = `habit-card ${done ? 'done' : ''}`;
    card.innerHTML = `
      <div class="habit-left">
        <div class="habit-color-dot" style="background:${habit.color}"></div>
        <div class="habit-info">
          <div class="habit-name">${habit.name}</div>
          <div class="habit-sub">XP ${habit.weight} / streak ${displayHabitStreak(state, habit.id)}日</div>
        </div>
      </div>
      <div class="habit-right">
        <div class="habit-xp">+${habit.weight}</div>
        <div class="habit-check">${done ? '✓' : ''}</div>
      </div>
    `;
    card.addEventListener('click', () => actions.onToggleHabit(habit.id));
    dom.todayHabitList.appendChild(card);
  }

  /* Boss */
  const boss = activeBoss(state);
  const upcomingBoss = nextBoss(state);

  if (boss) {
    dom.bossStatusPill.textContent = 'BOSS FIGHT';
    dom.bossVisual.dataset.label = boss.name;
    dom.bossVisual.textContent = '影絵';
    dom.bossNameText.textContent = boss.name;
    dom.bossDescText.textContent = '習慣達成でダメージ';
    dom.bossRewardText.textContent = `討伐報酬：+${bossRewardXp(state)} XP`;
    dom.bossFightArea.classList.remove('hidden');
    dom.bossHpText.textContent = `HP ${state.player.activeBossHp} / ${boss.hp}`;
    dom.bossFightState.textContent = state.player.activeBossHp > 0 ? 'FIGHT!' : 'DOWN';
    dom.bossHpFill.style.width = `${percent(boss.hp - state.player.activeBossHp, boss.hp)}%`;
  } else if (upcomingBoss) {
    dom.bossStatusPill.textContent = 'NEXT';
    dom.bossVisual.dataset.label = '???';
    dom.bossVisual.textContent = '?';
    dom.bossNameText.textContent = '???';
    dom.bossDescText.textContent = `次のボスまで：あと ${Math.max(0, upcomingBoss.level - state.player.level)} Lv`;
    dom.bossRewardText.textContent = `討伐報酬：+${upcomingBoss.rewardXp} XP`;
    dom.bossFightArea.classList.add('hidden');
  } else {
    dom.bossStatusPill.textContent = 'CLEARED';
    dom.bossVisual.dataset.label = 'ALL CLEARED';
    dom.bossVisual.textContent = '伝説';
    dom.bossNameText.textContent = 'All Bosses Cleared';
    dom.bossDescText.textContent = 'すべてのボスを討伐済みです。';
    dom.bossRewardText.textContent = '次はさらなる拡張を待とう';
    dom.bossFightArea.classList.add('hidden');
  }

  /* Next unlock */
  const unlocks = [];
  if (nextEvo) unlocks.push(`次の進化：${nextEvo.name}（Lv${nextEvo.level}）`);
  if (upcomingBoss) unlocks.push(`次のボス：${upcomingBoss.name}（Lv${upcomingBoss.level}）`);
  unlocks.push(`次のスキル強化：Skill Point ${state.player.skillPoints > 0 ? '使用可能' : '不足'}`);

  dom.nextUnlockList.innerHTML = unlocks
    .map(text => `<div class="unlock-item">${text}</div>`)
    .join('');
}

function renderHabits(state, dom, actions) {
  dom.habitManageList.innerHTML = '';
  const habits = activeHabits(state);
  if (!habits.length) {
    dom.habitManageList.innerHTML = '<div class="helper-text">習慣がありません。</div>';
    return;
  }

  habits.forEach((habit, index) => {
    const item = document.createElement('div');
    item.className = 'habit-manage-item';
    item.innerHTML = `
      <div class="habit-manage-left">
        <div class="habit-color-dot" style="background:${habit.color}"></div>
        <div class="habit-name">${habit.name}</div>
        <div class="habit-weight">XP ${habit.weight}</div>
      </div>
      <div class="habit-manage-actions">
        <button class="icon-button" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button class="icon-button" ${index === habits.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="icon-button">編集</button>
        <button class="icon-button">アーカイブ</button>
      </div>
    `;
    const buttons = item.querySelectorAll('button');
    buttons[0].addEventListener('click', () => actions.onMoveHabit(habit.id, -1));
    buttons[1].addEventListener('click', () => actions.onMoveHabit(habit.id, 1));
    buttons[2].addEventListener('click', () => actions.onEditHabit(habit));
    buttons[3].addEventListener('click', () => actions.onArchiveHabit(habit.id));
    dom.habitManageList.appendChild(item);
  });
}

function renderStats(state, dom, actions) {
  const habits = activeHabits(state);
  const totalDone = Object.values(state.dailyLogs).filter(log => log.earnedXpSnapshot > 0).length;

  dom.statsSummaryGrid.innerHTML = [
    ['総Lv', state.player.level],
    ['達成日数', `${totalDone}日`],
    ['討伐数', `${state.player.defeatedBossKeys.length}`],
    ['最長表示ストリーク', `${displayGlobalStreak(state)}日`],
  ]
    .map(
      ([k, v]) => `
        <div class="stat-card">
          <div class="label">${k}</div>
          <div class="value">${v}</div>
        </div>
      `
    )
    .join('');

  const entries = heatmapEntries(state);
  const visibleWeeks = state.app.heatmapWeeksVisible;
  const visibleCount =
    visibleWeeks === Infinity ? entries.length : Math.min(entries.length, visibleWeeks * 7);
  const visibleEntries = entries.slice(0, visibleCount);

  dom.heatmapGrid.innerHTML = '';
  visibleEntries.forEach(entry => {
    const cell = document.createElement('div');
    cell.className = 'heatmap-cell';
    cell.title = `${entry.key} / ${Math.round(entry.rate * 100)}%`;
    cell.style.background = heatColor(entry.rate);
    dom.heatmapGrid.appendChild(cell);
  });

  const nextStep = HEATMAP_STEPS.find(step => step > visibleWeeks);
  dom.heatmapMoreButton.textContent = nextStep ? 'もっと見る' : '全期間表示中';
  dom.heatmapMoreButton.disabled = !nextStep;

  dom.habitStatList.innerHTML = '';
  habits.forEach(habit => {
    let total = 0;
    for (const log of Object.values(state.dailyLogs)) {
      if (log.completedHabitIds?.[habit.id]) total += 1;
    }

    const item = document.createElement('div');
    item.className = 'habit-stat-item';
    item.innerHTML = `
      <div class="habit-stat-left">
        <div class="habit-color-dot" style="background:${habit.color}"></div>
        <div class="habit-name">${habit.name}</div>
      </div>
      <div class="habit-stat-right">
        <div class="reward-pill">streak ${displayHabitStreak(state, habit.id)}日</div>
        <div class="reward-pill">total ${total}日</div>
      </div>
    `;
    dom.habitStatList.appendChild(item);
  });
}

function renderCollection(state, dom, actions) {
  // Evolution collection
  dom.evolutionCollectionGrid.innerHTML = '';

  // 通常進化
  evolutionCards(state).forEach(card => {
    const item = document.createElement('div');
    item.className = `collection-item ${card.unlocked ? '' : 'locked'}`;

    item.innerHTML = `
      <div class="collection-left">
        <div class="collection-thumb">
          <img
            src="${card.img}"
            alt="${card.name}"
            class="collection-image ${card.unlocked ? '' : 'silhouette'}"
            onerror="this.style.display='none'; this.parentElement.innerHTML += '<span class=&quot;fallback-text&quot;>画像なし</span>';"
          >
          ${card.unlocked ? '' : '<span class="collection-question">?</span>'}
        </div>
        <div>
          <div class="collection-name">${card.unlocked ? card.name : '???'}</div>
          <div class="collection-desc">
            ${card.unlocked ? card.description : `Lv${card.level}で解放`}
          </div>
        </div>
      </div>
      <div class="reward-pill">${card.unlocked ? 'UNLOCKED' : 'LOCKED'}</div>
    `;

    dom.evolutionCollectionGrid.appendChild(item);
  });

  // Lv25以降だけ属性進化を追加表示
  if (state.player.level >= 25) {
    attributeEvolutionCards(state).forEach(card => {
      const item = document.createElement('div');
      item.className = `collection-item ${card.unlocked ? '' : 'locked'}`;

      item.innerHTML = `
        <div class="collection-left">
          <div class="collection-thumb">
            <img
              src="${card.img}"
              alt="${card.name}"
              class="collection-image ${card.unlocked ? '' : 'silhouette'}"
              onerror="this.style.display='none'; this.parentElement.innerHTML += '<span class=&quot;fallback-text&quot;>画像なし</span>';"
            >
            ${card.unlocked ? '' : '<span class="collection-question">?</span>'}
          </div>
          <div>
            <div class="collection-name">${card.unlocked ? card.name : '???'}</div>
            <div class="collection-desc">
              ${card.unlocked ? card.description : `Lv25で解放`}
            </div>
          </div>
        </div>
        <div class="reward-pill">${card.unlocked ? 'ATTRIBUTE' : 'LOCKED'}</div>
      `;

      dom.evolutionCollectionGrid.appendChild(item);
    });
  }

  // Boss collection
  dom.bossCollectionGrid.innerHTML = '';
  bossCards(state).forEach(card => {
    const item = document.createElement('div');
    item.className = `collection-item ${card.unlocked ? '' : 'locked'}`;

    item.innerHTML = `
      <div class="collection-left">
        <div class="collection-thumb">
          <img
            src="${card.img}"
            alt="${card.name}"
            class="collection-image ${card.unlocked ? '' : 'silhouette'}"
            onerror="this.style.display='none'; this.parentElement.innerHTML += '<span class=&quot;fallback-text&quot;>画像なし</span>';"
          >
          ${card.unlocked ? '' : '<span class="collection-question">?</span>'}
        </div>
        <div>
          <div class="collection-name">${card.unlocked ? card.name : '???'}</div>
          <div class="collection-desc">
            ${card.unlocked ? card.summary : `Lv${card.level}で出現`}
          </div>
        </div>
      </div>
      <div class="reward-pill">${card.unlocked ? 'DEFEATED' : 'LOCKED'}</div>
    `;

    dom.bossCollectionGrid.appendChild(item);
  });

  // Skills
  dom.skillList.innerHTML = '';
  SKILLS.forEach(skill => {
    const current = state.player.skills[skill.key] || 0;
    const item = document.createElement('div');
    item.className = 'skill-item';
    item.innerHTML = `
      <div>
        <div class="skill-name">${skill.name}</div>
        <div class="skill-desc">${skill.description}</div>
      </div>
      <div class="skill-right">
        <div class="skill-level-pill">Lv ${current}/${skill.max}</div>
        <button class="skill-up-button" ${
          state.player.skillPoints <= 0 || current >= skill.max ? 'disabled' : ''
        }>+</button>
      </div>
    `;
    item.querySelector('button').addEventListener('click', () => actions.onUpgradeSkill(skill.key));
    dom.skillList.appendChild(item);
  });
}