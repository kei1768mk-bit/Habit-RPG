export const STORAGE_KEY = 'habit-rpg-v3';
export const INITIAL_HEATMAP_WEEKS = 3;
export const HEATMAP_STEPS = [3, 6, 12, Infinity];

export function progressFactor(level) {
  if (level <= 3) return 0.3;
  if (level <= 6) return 0.5;
  if (level <= 10) return 0.7;
  if (level <= 15) return 0.9;
  if (level <= 19) return 1.0;
  if (level <= 24) return 1.2;
  return 1.5;
}

export const DAILY_QUEST_TYPES = ['count', 'xp', 'streak'];
