export const BASIC_SKILLS = [
  { key: 'fire-basic', type: 'basic', element: 'fire', name: 'Flame Shot', cost: 2, power: 12, description: '火EN2を使う基本攻撃。' },
  { key: 'water-basic', type: 'basic', element: 'water', name: 'Water Shot', cost: 2, power: 12, description: '水EN2を使う基本攻撃。' },
  { key: 'wood-basic', type: 'basic', element: 'wood', name: 'Leaf Shot', cost: 2, power: 12, description: '木EN2を使う基本攻撃。' },
  { key: 'light-basic', type: 'basic', element: 'light', name: 'Holy Ray', cost: 2, power: 12, description: '光EN2を使う基本攻撃。' },
  { key: 'dark-basic', type: 'basic', element: 'dark', name: 'Shadow Spike', cost: 2, power: 12, description: '闇EN2を使う基本攻撃。' },
];

export const ADVANCED_SKILLS = [
  { key: 'flame-burst', unlockLevel: 5, type: 'skill', element: 'fire', name: 'Flame Burst', cost: 5, power: 28, description: '火EN5。高火力の炎爆発。' },
  { key: 'aqua-shield', unlockLevel: 5, type: 'guard', element: 'water', name: 'Aqua Shield', cost: 4, power: 0, description: '水EN4。次の敵攻撃を軽減。' },
  { key: 'holy-surge', unlockLevel: 5, type: 'skill', element: 'light', name: 'Holy Surge', cost: 5, power: 24, description: '光EN5。命中時にXPボーナス。' },

  { key: 'storm-edge', unlockLevel: 10, type: 'skill', element: 'water', name: 'Storm Edge', cost: 5, power: 30, description: '水EN5。連撃系スキル。' },
  { key: 'thorn-prison', unlockLevel: 10, type: 'skill', element: 'wood', name: 'Thorn Prison', cost: 5, power: 26, description: '木EN5。木属性の拘束攻撃。' },
  { key: 'shadow-veil', unlockLevel: 10, type: 'guard', element: 'dark', name: 'Shadow Veil', cost: 4, power: 0, description: '闇EN4。被ダメを大きく軽減。' },

  { key: 'inferno-drive', unlockLevel: 15, type: 'skill', element: 'fire', name: 'Inferno Drive', cost: 6, power: 36, description: '火EN6。炎の突進。' },
  { key: 'tidal-heal', unlockLevel: 15, type: 'heal', element: 'water', name: 'Tidal Heal', cost: 5, power: 26, description: '水EN5。HPを回復。' },
  { key: 'radiant-spear', unlockLevel: 15, type: 'skill', element: 'light', name: 'Radiant Spear', cost: 6, power: 34, description: '光EN6。弱点時にさらに強い。' },

  { key: 'world-tree', unlockLevel: 20, type: 'skill', element: 'wood', name: 'World Tree', cost: 7, power: 40, description: '木EN7。安定した大技。' },
  { key: 'abyss-break', unlockLevel: 20, type: 'skill', element: 'dark', name: 'Abyss Break', cost: 7, power: 42, description: '闇EN7。防御を崩す。' },
  { key: 'blaze-guard', unlockLevel: 20, type: 'guard', element: 'fire', name: 'Blaze Guard', cost: 5, power: 0, description: '火EN5。反撃を伴う防御。' },

  { key: 'phoenix-ultima', unlockLevel: 25, type: 'ultimate', element: 'fire', name: 'Phoenix Ultima', cost: 10, power: 70, description: '火EN10。究極奥義。' },
  { key: 'heaven-judgment', unlockLevel: 25, type: 'ultimate', element: 'light', name: 'Heaven Judgment', cost: 10, power: 68, description: '光EN10。聖なる裁き。' },
  { key: 'zero-eclipse', unlockLevel: 25, type: 'ultimate', element: 'dark', name: 'Zero Eclipse', cost: 10, power: 72, description: '闇EN10。終末の一撃。' },
];

export const SKILL_CHOICE_LEVELS = [5, 10, 15, 20, 25];
