/*
 * Calendar helpers. Days are local 'YYYY-MM-DD' strings, which sort and compare as text.
 */

const pad = (n) => String(n).padStart(2, '0');

export function toKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayKey = () => toKey(new Date());

export function addDays(key, days) {
  const d = parseKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

/** Adds months, clamping to the month's last day (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(key, months) {
  const d = parseKey(key);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toKey(d);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from, to) {
  return Math.round((parseKey(to) - parseKey(from)) / 86_400_000);
}

export function monthStart(key = todayKey()) {
  return `${key.slice(0, 7)}-01`;
}

export function monthEnd(key = todayKey()) {
  const d = parseKey(monthStart(key));
  return toKey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

export function yearStart(key = todayKey()) {
  return `${key.slice(0, 4)}-01-01`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Mon 23 Nov" (current year) or "23 Nov 2025". */
export function fmtDay(key, today = todayKey()) {
  const d = parseKey(key);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return key.slice(0, 4) === today.slice(0, 4) ? `${WEEKDAYS[d.getDay()]} ${base}` : `${base} ${d.getFullYear()}`;
}

export function fmtMonth(key) {
  const d = parseKey(key);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "today", "tomorrow", "in 12 days", "3 days ago". */
export function fmtRelative(key, today = todayKey()) {
  const n = daysBetween(today, key);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  if (n > 0) return n < 60 ? `in ${n} days` : `in ${Math.round(n / 30)} months`;
  return -n < 60 ? `${-n} days ago` : `${Math.round(-n / 30)} months ago`;
}
