export function isDateKey(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function toLocalDayKey(value: string | Date) {
  if (value instanceof Date) return formatLocalDayKey(value);
  if (isDateKey(value)) return value;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "";
  return formatLocalDayKey(dt);
}

export function formatLocalDayKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayKey(now = new Date()) {
  return formatLocalDayKey(now);
}

export function parseDayKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(key: string, n: number) {
  const dt = parseDayKey(key);
  dt.setDate(dt.getDate() + n);
  return formatLocalDayKey(dt);
}

export function weekStartKey(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDay();
  const diff = day === 0 ? 6 : day - 1; // Monday start
  d.setDate(d.getDate() - diff);
  return formatLocalDayKey(d);
}

export function dayDiff(a: string, b: string) {
  return Math.round((parseDayKey(a).getTime() - parseDayKey(b).getTime()) / 86400000);
}
