export const DAY_MS = 24 * 60 * 60 * 1000;

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function startOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function dateKey(date = new Date()) {
  const d = startOfDay(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(dateLike) {
  const d = dateLike instanceof Date ? dateLike : parseDateKey(dateLike);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

export function addDays(dateLike, amount) {
  const d = dateLike instanceof Date ? startOfDay(dateLike) : parseDateKey(dateLike);
  return new Date(d.getTime() + amount * DAY_MS);
}

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
}

export function sum(arr) {
  return arr.reduce((acc, v) => acc + v, 0);
}

export function percent(value, total) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}


export function formatXp(value) {
  return Number(value || 0).toFixed(2);
}