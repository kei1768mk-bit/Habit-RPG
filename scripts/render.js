import { ELEMENTS, HEATMAP_STEPS, STREAK_TIERS } from '../data/config.js';
import { affinityCards, affinitySummary, bossCards, evolutionCards } from './collection.js';
import {
  activeHabits,
  battleActionMeta,
  currentBoss,
  currentPendingChoice,
  currentRequiredXp,
  displayGlobalStreak,
  displayHabitStreak,
  elementStateList,
  ensureBoss,
  getEvolutionForLevel,
  globalStreakBonus,
  heatmapEntries,
  mainQuest,
  nextBoss,
  nextEvolution,
  nextSkillChoiceLevel,
  skillByKey,
  skillCollectionByElement,
} from './progression.js';
import { formatDate, percent } from './utils.js';

function elementMeta(key) {
  return ELEMENTS.find(e => e.key === key) || { key, name: key, emoji: '◯', color: '#94a3b8' };
}
function elementIcon(key) { return elementMeta(key).emoji; }
function elementLabel(key) { const el = elementMeta(key); return `${el.emoji} ${el.name}`; }
function elementBadge(key, extra = '') {
  const el = elementMeta(key);
  return `<span class="element-inline ${extra}">${el.emoji}<span>${el.name}</span></span>`;
}
function heroImageForState(state) {
  const affinity = affinitySummary(state);
  if (state.player.level >= 25 && affinity.img) return affinity.img;
  return getEvolutionForLevel(state.player.level).img;
}
function heroStageClass(state) {
  const classes = ['hero-stage'];
  if (state.player.level >= 25) classes.push('legend');
  else if (state.player.level >= 20) classes.push('high');
  else if (state.player.level >= 10) classes.push('mid');
  else classes.push('low');
  const affinity = affinitySummary(state);
  if (['flame','storm','frost'].includes(affinity.key)) classes.push(affinity.key);
  return classes.join(' ');
}
function currentEnergyTotal(state) {
  return Object.values(state.player.energies || {}).reduce((a, b) => a + b, 0);
}
function battleDamageText(meta) {
  if (!meta) return '—';
  if (meta.type === 'guard') return '防御';
  if (meta.type === 'heal') return `回復 ${meta.power}`;
  return `⚔️ ${meta.power}`;
}
function heatColor(rate) {
  if (rate >= 1) return '#13b47a';
  if (rate >= 0.7) return '#63d5ab';
  if (rate >= 0.4) return '#9fe5c9';
  if (rate > 0) return '#d9f4e8';
  return '#eef3fb';
}
function streakRowsForCollection() {
  return STREAK_TIERS.filter(t => t.habitXpPct || t.habitEnergyPct || t.globalAtkPct || t.globalXpPct).map(t => {
    const parts = [];
    if (t.habitXpPct) parts.push(`習慣XP +${t.habitXpPct}%`);
    if (t.habitEnergyPct) parts.push(`属性EN +1相当`);
    if (t.globalAtkPct) parts.push(`攻撃 +${t.globalAtkPct}%`);
    if (t.globalXpPct) parts.push(`全体XP +${t.globalXpPct}%`);
    return `<div class="streak-row"><span>${t.days}日</span><span>${parts.join(' / ')}</span></div>`;
  }).join('');
}

export function render(state, dom, actions) {
  renderTabs(dom, actions.activeTab);
  renderToday(state, dom, actions);
  renderBattle(state, dom, actions);
  renderHabits(state, dom, actions);
  renderStats(state, dom, actions);
  renderCollection(state, dom, actions);
  renderSkillChoice(state, dom, actions);
}

export function renderToast(dom, message = '') {
  if (!dom.toast) return;
  dom.toast.textContent = message;
}

function renderTabs(dom, activeTab) {
  for (const page of dom.pages) page.classList.remove('active');
  for (const button of dom.tabButtons) button.classList.toggle('active', button.dataset.tab === activeTab);
  dom.pageMap[activeTab].classList.add('active');
}

function renderToday(state, dom, actions) {
  const evo = getEvolutionForLevel(state.player.level);
  const nextEvo = nextEvolution(state.player.level);
  const requiredXp = currentRequiredXp(state);
  const globalBonus = globalStreakBonus(state);
  const energies = elementStateList(state);
  const habits = activeHabits(state);
  const todayLog = state.dailyLogs[actions.todayKey] || { completedHabitIds: {}, completionRate: 0 };
  const completionCount = Object.keys(todayLog.completedHabitIds || {}).length;
  const completionRate = habits.length ? Math.round((completionCount / habits.length) * 100) : 0;
  const nextSkillLevel = nextSkillChoiceLevel(state.player.level);

  dom.heroStage.className = heroStageClass(state);
  dom.currentCharacterVisual.innerHTML = `<img src="${heroImageForState(state)}" class="phoenix-character" alt="${evo.name}">`;
  dom.currentLevel.textContent = `Lv.${state.player.level}`;
  dom.currentFormName.textContent = evo.name;
  dom.currentFormDesc.textContent = '';
  dom.currentAttribute.textContent = '';
  dom.heroToNext.textContent = nextEvo ? `次の進化まで Lv.${nextEvo.level}` : '最終進化済み';
  dom.heroToNextXp.textContent = `次Lvまで ${Math.max(0, requiredXp - state.player.xpInLevel)} XP`;
  dom.heroStreak.textContent = `全体ストリーク ${displayGlobalStreak(state)}日`;
  dom.levelFill.style.width = `${Math.min(100, percent(state.player.xpInLevel, requiredXp))}%`;

  dom.todayHabitList.innerHTML = '';
  habits.forEach(habit => {
    const reward = actions.predictHabitReward(habit.id);
    const done = !!todayLog.completedHabitIds?.[habit.id];
    const streak = displayHabitStreak(state, habit.id);
    const bonusXp = Math.max(0, reward.xp - habit.weight * 10);
    const hasBonus = bonusXp > 0 || streak >= 7;
    const card = document.createElement('button');
    card.className = `habit-card compact v31 ${done ? 'done' : ''}`;
    card.dataset.habitId = habit.id;
    card.innerHTML = `
      <div class="habit-top">
        <div class="habit-left-inline"><span class="habit-attribute-dot" style="background:${habit.color}"></span><span class="habit-name">${habit.name}</span></div>
        <span class="soft-pill tiny">${elementLabel(habit.attribute)}</span>
      </div>
      <div class="habit-reward-line"><span>XP +${habit.weight * 10}</span>${bonusXp ? `<span class="bonus-mini">+${bonusXp}</span>` : ''}</div>
      <div class="habit-reward-line energy-line"><span>${elementIcon(habit.attribute)} EN +${reward.energy}</span></div>
      <div class="habit-bottom">
        <span class="habit-streak">Streak ${streak}日</span>
        <span class="habit-check">${done ? '達成済み ✓' : '達成'}</span>
      </div>
      ${hasBonus ? `<div class="habit-bonus-note">ボーナス発動中</div>` : ''}
    `;
    card.addEventListener('click', () => actions.onToggleHabit(habit.id, card));
    dom.todayHabitList.appendChild(card);
  });

  const bonusText = globalBonus.globalXpPct ? `ストリークXPボーナス発動中（全体XP+${globalBonus.globalXpPct}%）` : 'ストリークを続けると全体XPボーナスが発動';
  dom.progressSummary.innerHTML = `
    <div class="progress-headline">達成率 ${completionRate}%（${completionCount}/${habits.length || 0}）</div>
    <div class="progress-subline">${bonusText}</div>
  `;
  dom.energySummary.innerHTML = `
    <div class="energy-summary-title">属性エナジー <span class="energy-total">合計EN ${currentEnergyTotal(state)}</span></div>
    <div class="energy-summary-grid">${energies.map(el => `<div class="energy-pill ${el.key}">${el.emoji} ${el.value}/${el.cap}</div>`).join('')}</div>
  `;

  const quest = mainQuest(state);
  dom.mainQuest.innerHTML = `
    <div class="quest-item ${quest.done ? 'done' : ''}">
      <div class="quest-title">${quest.title}</div>
      <div class="quest-desc">${quest.description}</div>
      <div class="quest-reward">${quest.done ? '達成済み' : '進行中'}</div>
    </div>
  `;

  const unlocks = [];
  if (nextEvo) unlocks.push(`次の進化：${nextEvo.name}（Lv.${nextEvo.level}）`);
  if (nextSkillLevel) unlocks.push(`次のスキル習得：Lv.${nextSkillLevel}`);
  const upcomingBoss = nextBoss(state);
  if (upcomingBoss) unlocks.push(`次のボス：${upcomingBoss.name}`);
  dom.nextUnlockList.innerHTML = unlocks.map(text => `<div class="unlock-item">${text}</div>`).join('') || '<div class="unlock-item">次の解放はありません</div>';
}

function renderBattle(state, dom, actions) {
  const boss = ensureBoss(state);
  const bossPanel = dom.battleBossVisual.closest('.boss-visual-wrapper');
  if (bossPanel) {
    bossPanel.classList.toggle('taking-hit', !!state.app.battleFx?.bossHit);
    bossPanel.classList.toggle('boss-defeated-flash', !!state.app.battleFx?.bossDefeated);
    bossPanel.classList.toggle('effect-fire', state.app.battleFx?.element === 'fire');
    bossPanel.classList.toggle('effect-water', state.app.battleFx?.element === 'water');
    bossPanel.classList.toggle('effect-wood', state.app.battleFx?.element === 'wood');
    bossPanel.classList.toggle('effect-light', state.app.battleFx?.element === 'light');
    bossPanel.classList.toggle('effect-dark', state.app.battleFx?.element === 'dark');
  }

  if (!boss) {
    dom.battleBossVisual.innerHTML = '<div class="boss-cleared">ALL BOSSES CLEARED</div>';
    dom.battleBossName.textContent = 'All Bosses Cleared';
    dom.battleBossDesc.textContent = 'すべてのボスを討伐済みです。';
    dom.battleBossHpText.textContent = '-';
    dom.battleBossHpFill.style.width = '0%';
  } else {
    dom.battleBossVisual.innerHTML = `<img src="${boss.img}" alt="${boss.name}" class="boss-image">${state.app.battleFx?.damage ? `<div class="boss-damage-pop">-${state.app.battleFx.damage}</div>` : ''}${state.app.battleFx?.bossDefeated ? '<div class="boss-finish-banner">討伐！</div>' : ''}`;
    dom.battleBossName.textContent = boss.name;
    dom.battleBossDesc.innerHTML = `${boss.summary}<br>弱点：${elementBadge(boss.weakness)} ${boss.resist ? ` / 耐性：${elementBadge(boss.resist)}` : ''}`;
    dom.battleBossHpText.textContent = `❤️ ${state.player.currentBossHp} / ${boss.hp}`;
    dom.battleBossHpFill.style.width = `${Math.max(0, percent(state.player.currentBossHp, boss.hp))}%`;
    dom.battleBossHpFill.classList.toggle('hp-hit', !!state.app.battleFx?.bossHit);
  }

  dom.battlePlayerVisual.innerHTML = `<img src="${heroImageForState(state)}" class="battle-player-image" alt="Hero">`;
  const selected = state.player.selectedBattleElement;
  const basicMeta = battleActionMeta(state, 'basic', selected);
  const skillMeta = battleActionMeta(state, 'skill', selected);
  const guardMeta = battleActionMeta(state, 'guard', selected);
  const ultimateMeta = battleActionMeta(state, 'ultimate', selected);
  dom.battlePlayerInfo.innerHTML = `
    <div class="soft-pill">❤️ ${state.player.hp}/${state.player.maxHp}</div>
    <div class="soft-pill">⚔️ ${Math.round((basicMeta?.power || 0) * (1 + (globalStreakBonus(state).globalAtkPct || 0) / 100))}</div>
    <div class="soft-pill">${affinitySummary(state).name}</div>
  `;

  const energies = elementStateList(state);
  dom.battleEnergyOrbit.innerHTML = energies.map(el => `
    <button class="energy-orb ${el.key} ${state.player.selectedBattleElement === el.key ? 'active' : ''}" data-element="${el.key}">
      <span class="orb-emoji">${el.emoji}</span>
      <span class="orb-value">${el.value}</span>
    </button>
  `).join('');
  dom.battleEnergyOrbit.querySelectorAll('[data-element]').forEach(btn => btn.addEventListener('click', () => actions.onSelectBattleElement(btn.dataset.element)));

  const labels = {
    basic: basicMeta?.locked ? `${elementIcon(selected)} 弱技` : `${elementIcon(selected)} ${basicMeta.name}`,
    skill: skillMeta?.locked ? `${elementIcon(selected)} 強技 🔒` : `${elementIcon(selected)} ${skillMeta.name}`,
    guard: `🛡️ ${guardMeta.name}`,
    ultimate: ultimateMeta?.locked ? `${elementIcon(selected)} 必殺技 🔒` : `${elementIcon(selected)} ${ultimateMeta.name}`,
  };
  dom.attackButtons.basic.textContent = labels.basic;
  dom.attackButtons.skill.textContent = labels.skill;
  dom.attackButtons.guard.textContent = labels.guard;
  dom.attackButtons.ultimate.textContent = labels.ultimate;
  dom.attackButtons.basic.disabled = !!basicMeta?.locked;
  dom.attackButtons.skill.disabled = !!skillMeta?.locked;
  dom.attackButtons.guard.disabled = false;
  dom.attackButtons.ultimate.disabled = !!ultimateMeta?.locked;

  const pending = state.app.pendingBattleAction || null;
  if (!pending) {
    dom.battleActionInfo.innerHTML = `
      <div class="action-mini-card wide">
        <div class="eyebrow">行動選択</div>
        <div class="battle-help-line">属性を選んでから、弱技 / 強技 / ガード / 必殺技 を選択します。</div>
        <div class="battle-help-line">選択後に「これでいいですか？」で最終確認できます。</div>
      </div>
    `;
  } else {
    const meta = battleActionMeta(state, pending.actionType, selected);
    const count = pending.count || 1;
    const cost = (meta?.cost || 0) * count;
    const owned = state.player.energies[selected] || 0;
    const insufficient = meta?.type !== 'guard' && owned < cost;
    const totalPower = meta?.type === 'guard' ? '次の敵攻撃を半減' : meta?.type === 'heal' ? `回復 ${meta.power * count}` : `⚔️ ${meta.power * count}`;
    dom.battleActionInfo.innerHTML = `
      <div class="action-mini-card wide confirming ${insufficient ? 'insufficient' : ''}">
        <div class="battle-confirm-head">
          <div>
            <div class="eyebrow">これでいいですか？</div>
            <div class="battle-confirm-name">${elementIcon(selected)} ${meta.name}${meta.locked ? ' 🔒' : ''}</div>
          </div>
          <div class="battle-confirm-power">${totalPower}</div>
        </div>
        <div class="battle-confirm-meta">
          <span>消費 ${elementIcon(selected)} ${cost}</span>
          <span>所持 ${elementIcon(selected)} ${owned}</span>
          <span>${battleDamageText(meta)}</span>
        </div>
        ${meta.type !== 'guard' ? `<div class="battle-count-stepper"><button class="icon-button" data-battle-step="-1">−</button><span class="battle-count-value">${count}</span><button class="icon-button" data-battle-step="1">＋</button></div>` : ''}
        ${insufficient ? `<div class="battle-error">必要エナジーが足りません</div>` : ''}
        <div class="battle-confirm-actions">
          <button class="primary-button" data-battle-confirm="1" ${insufficient || meta.locked ? 'disabled' : ''}>確定</button>
          <button class="ghost-button" data-battle-cancel="1">キャンセル</button>
        </div>
      </div>
    `;
  }

  const logs = (state.player.battleLog || []).slice(-10);
  dom.battleLog.innerHTML = logs.map(line => `<div class="battle-log-item">${line}</div>`).join('');
  dom.battleLog.scrollTop = dom.battleLog.scrollHeight;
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
        <div>
          <div class="habit-name">${habit.name}</div>
          <div class="habit-weight">${elementLabel(habit.attribute)} / 重み ${habit.weight} / 開始 ${formatDate(habit.createdAt)}</div>
        </div>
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
  const totalDoneDays = Object.values(state.dailyLogs).filter(log => log.completionRate > 0).length;
  dom.statsSummaryGrid.innerHTML = `
    <div class="stat-card"><div class="label">開始日</div><div class="value small-date">${formatDate(state.app.startedAt)}</div><button class="ghost-button small" data-edit-start="app">編集</button></div>
    <div class="stat-card"><div class="label">達成日数</div><div class="value">${totalDoneDays}日</div></div>
    <div class="stat-card"><div class="label">全体ストリーク</div><div class="value">${displayGlobalStreak(state)}日</div></div>
    <div class="stat-card"><div class="label">討伐数</div><div class="value">${state.player.defeatedBossKeys.length}</div></div>
  `;
  dom.statsSummaryGrid.querySelector('[data-edit-start="app"]')?.addEventListener('click', () => actions.onEditStartedAt());

  const entries = heatmapEntries(state);
  const visibleWeeks = state.app.heatmapWeeksVisible;
  const visibleCount = visibleWeeks === Infinity ? entries.length : Math.min(entries.length, visibleWeeks * 7);
  dom.heatmapGrid.innerHTML = '';
  entries.slice(0, visibleCount).forEach(entry => {
    const cell = document.createElement('div');
    cell.className = 'heatmap-cell';
    cell.title = entry.label;
    cell.style.background = heatColor(entry.rate);
    dom.heatmapGrid.appendChild(cell);
  });
  const nextStep = HEATMAP_STEPS.find(step => step > visibleWeeks);
  dom.heatmapMoreButton.textContent = nextStep ? 'もっと見る' : '全期間表示中';
  dom.heatmapMoreButton.disabled = !nextStep;

  dom.habitStatList.innerHTML = '';
  habits.forEach(habit => {
    let total = 0;
    const miniLog = [];
    Object.entries(state.dailyLogs).sort((a, b) => a[0].localeCompare(b[0])).slice(-7).forEach(([day, log]) => {
      if (log.completedHabitIds?.[habit.id]) total += 1;
      miniLog.push(`${formatDate(day).slice(5)} ${log.completedHabitIds?.[habit.id] ? '✔' : '✘'}`);
    });
    for (const log of Object.values(state.dailyLogs)) if (log.completedHabitIds?.[habit.id]) total += 0;
    const open = !!actions.openNotes[habit.id];
    const item = document.createElement('div');
    item.className = 'note-item';
    item.innerHTML = `
      <div class="habit-stat-head">
        <div class="habit-stat-left">
          <div class="habit-color-dot" style="background:${habit.color}"></div>
          <div>
            <div class="habit-name">${habit.name}</div>
            <div class="helper-text">開始日: ${formatDate(habit.createdAt)} / 達成回数: ${Object.values(state.dailyLogs).filter(log => log.completedHabitIds?.[habit.id]).length}</div>
            <div class="mini-log-row">${miniLog.join(' / ') || 'ログなし'}</div>
          </div>
        </div>
        <div class="habit-stat-right">
          <div class="reward-pill">Streak ${displayHabitStreak(state, habit.id)}日</div>
          <button class="ghost-button small note-toggle">${open ? '閉じる' : 'メモを見る'}</button>
          <button class="ghost-button small" data-edit-start="${habit.id}">開始日編集</button>
        </div>
      </div>
      ${open ? `
        <div class="habit-note-panel">
          <textarea class="habit-note-textarea">${habit.note || ''}</textarea>
          <div class="note-actions"><button class="primary-button small note-save">保存</button></div>
        </div>
      ` : ''}
    `;
    item.querySelector('.note-toggle').addEventListener('click', () => actions.onToggleNote(habit.id));
    item.querySelector('[data-edit-start]')?.addEventListener('click', () => actions.onEditHabitStartedAt(habit.id));
    if (open) {
      item.querySelector('.note-save').addEventListener('click', () => {
        const note = item.querySelector('.habit-note-textarea').value;
        actions.onSaveHabitNote(habit.id, note);
      });
    }
    dom.habitStatList.appendChild(item);
  });
}

function renderCollection(state) {
  // Evolution
  const evoItems = [];
  evolutionCards(state).forEach(card => {
    evoItems.push(`<div class="collection-item ${card.unlocked ? '' : 'locked'}"><div class="collection-left"><div class="collection-thumb"><img src="${card.img}" class="collection-image ${card.unlocked ? '' : 'silhouette'}"></div><div><div class="collection-name">Lv.${card.level} ${card.unlocked ? card.name : '🔒 ???'}</div><div class="collection-desc">${card.unlocked ? card.description : `Lv.${card.level}で解放`}</div></div></div><div class="reward-pill">${card.unlocked ? '解放済み' : '未開放'}</div></div>`);
  });
  affinityCards(state).forEach(card => {
    evoItems.push(`<div class="collection-item ${card.unlocked ? '' : 'locked'}"><div class="collection-left"><div class="collection-thumb"><img src="${card.img || ''}" class="collection-image ${card.unlocked ? '' : 'silhouette'}"></div><div><div class="collection-name">${card.unlocked ? card.name : '🔒 ???'}</div><div class="collection-desc">${card.unlocked ? card.summary : 'Lv.25で覚醒'}</div></div></div><div class="reward-pill">${card.active ? 'ACTIVE' : card.unlocked ? 'AWAKENED' : 'LOCKED'}</div></div>`);
  });
  document.getElementById('evolutionCollectionGrid').innerHTML = evoItems.join('');

  // Bosses
  document.getElementById('bossCollectionGrid').innerHTML = bossCards(state).map(card => `<div class="collection-item ${card.unlocked ? '' : 'locked'}"><div class="collection-left"><div class="collection-thumb"><img src="${card.img}" class="collection-image ${card.unlocked ? '' : 'silhouette'}"></div><div><div class="collection-name">${card.unlocked ? card.name : '🔒 ???'}</div><div class="collection-desc">${card.unlocked ? `${card.summary} / 弱点:${elementLabel(card.weakness)}` : '未到達'}</div></div></div><div class="reward-pill">${card.current ? 'CURRENT' : card.unlocked ? 'DEFEATED' : 'LOCKED'}</div></div>`).join('');

  const grouped = skillCollectionByElement(state);
  document.getElementById('skillList').innerHTML = `
    <div class="section-mini">Learned Skills</div>
    <div class="collection-skill-groups">
      ${grouped.map(group => `
        <div class="element-skill-group">
          <div class="element-group-title">${elementLabel(group.element)}</div>
          ${group.rows.map(row => `
            <div class="skill-lane ${row.unlocked ? '' : 'locked'}">
              <div class="skill-lane-label">${row.label}</div>
              <div class="skill-lane-body">
                <div class="skill-name">${row.unlocked ? row.name : '🔒 ???'}</div>
                <div class="skill-desc">${row.unlocked ? row.description : row.unlockText}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `).join('')}
    </div>
    <div class="section-mini">Streak Bonus</div>
    <div class="streak-table">${streakRowsForCollection()}</div>
  `;
}

function renderSkillChoice(state, dom, actions) {
  const pending = currentPendingChoice(state);
  if (!pending) {
    dom.skillChoiceModal.classList.add('hidden');
    return;
  }
  dom.skillChoiceModal.classList.remove('hidden');
  dom.skillChoiceTitle.textContent = `Lv${pending.level} Skill Choice`;
  const options = pending.options.map(key => skillByKey(key)).filter(Boolean);
  const selectedKey = actions.selectedSkillChoiceKey;
  dom.skillChoiceList.innerHTML = options.map(skill => `
    <button type="button" class="skill-choice-card ${selectedKey === skill.key ? 'selected' : ''}" data-skill="${skill.key}" aria-label="${skill.name}を選択">
      <div class="skill-name">${elementIcon(skill.element)} ${skill.name}</div>
      <div class="skill-desc">${skill.description.replace(/(火|水|木|光|闇)EN/g, (_, p1) => ({火:'🔥',水:'💧',木:'🌿',光:'✨',闇:'🌑'}[p1] + 'EN'))}</div>
      <div class="reward-pill">${elementLabel(skill.element)} / Cost ${skill.cost}</div>
    </button>
  `).join('');
  if (selectedKey) {
    const selected = options.find(skill => skill.key === selectedKey);
    if (selected) {
      dom.skillChoiceList.insertAdjacentHTML('beforeend', `
        <div class="skill-confirm-box">
          <div class="skill-confirm-title">${elementIcon(selected.element)} ${selected.name} を習得しますか？</div>
          <div class="skill-confirm-desc">これでいいですか？</div>
          <div class="skill-confirm-actions">
            <button type="button" class="primary-button" data-skill-confirm="1">はい</button>
            <button type="button" class="ghost-button" data-skill-cancel="1">キャンセル</button>
          </div>
        </div>
      `);
    }
  }
}
