import { addDays, addMonths, daysBetween, todayKey } from './dates.js';

/*
 * Note kinds and the date logic for dated notes (insurance expiry, inspection, oil change...).
 */

export const NOTE_TYPES = {
  dated: { label: 'Date', icon: '📅', hint: 'Expiry or due date with reminders' },
  todo: { label: 'To-do', icon: '☑️', hint: 'Something to do' },
  wish: { label: 'Wishlist', icon: '🛒', hint: 'Upgrade or item to buy, with a link' },
  plain: { label: 'Note', icon: '📝', hint: 'Sizes, part numbers, contacts...' },
};

/** "14,2" -> [14, 2] (days before the due date to remind). */
export function parseRemindDays(text) {
  return [...new Set(String(text ?? '')
    .split(/[,\s]+/)
    .filter(Boolean) // '' would read as 0 (on the day)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 365))]
    .sort((a, b) => b - a);
}

/** Lead times offered in the editor (days before the due date). */
export const REMIND_PRESETS = [0, 1, 3, 7, 14, 30];

/** 0 -> 'On the day', 1 -> '1 day before', 7 -> '7 days before'. */
export function remindLabel(days) {
  if (days === 0) return 'On the day';
  return `${days} day${days === 1 ? '' : 's'} before`;
}

/** Turns one lead time on or off in a remind_days string: ('14,2', 7) -> '14,7,2'. */
export function toggleRemindDay(text, days) {
  const list = parseRemindDays(text);
  const next = list.includes(days) ? list.filter((d) => d !== days) : [...list, days];
  return parseRemindDays(next.join(',')).join(',');
}

/**
 * Chips to show: the presets plus any custom value the note has now or had when the editor
 * opened (`original`), so an unticked legacy value like 2 stays visible to tick again.
 */
export function remindOptions(text, original = '') {
  return [...new Set([...REMIND_PRESETS, ...parseRemindDays(original), ...parseRemindDays(text)])].sort((a, b) => a - b);
}

/**
 * The date a dated note is due. Repeating notes don't roll forward on their own: an expired
 * insurance should stay "overdue" until you mark it renewed (see renewedDue).
 */
export function nextDue(note) {
  return note.due_date || null;
}

/** Due date after renewing a repeating note: the next one after today (at least one period on). */
export function renewedDue(note, today = todayKey()) {
  if (!note.due_date || !(note.repeat_months > 0)) return null;
  // always count from the original date, so Jan 31 monthly gives Feb 28, Mar 31 (not Mar 28)
  let k = 1;
  let due = addMonths(note.due_date, note.repeat_months);
  while (due <= today && k < 1000) due = addMonths(note.due_date, note.repeat_months * ++k);
  return due;
}

export function repeatLabel(months) {
  if (!months) return '';
  if (months === 12) return 'yearly';
  if (months === 24) return 'every 2 years';
  if (months === 1) return 'monthly';
  return `every ${months} months`;
}

/** 'overdue' | 'soon' (within the first reminder window) | 'later' */
export function urgency(note, today = todayKey()) {
  const due = nextDue(note);
  if (!due) return 'later';
  const days = daysBetween(today, due);
  if (days < 0) return 'overdue';
  const window = Math.max(7, ...parseRemindDays(note.remind_days));
  return days <= window ? 'soon' : 'later';
}

/**
 * Reminder moments for a dated note: [{ date: 'YYYY-MM-DD', daysBefore, due }], today or later.
 * Only for the current due date; renewing a repeating note plans the next round.
 */
export function reminderDates(note, today = todayKey()) {
  if (note.type !== 'dated' || note.done || !note.due_date) return [];
  return parseRemindDays(note.remind_days)
    .map((d) => ({ date: addDays(note.due_date, -d), daysBefore: d, due: note.due_date }))
    .filter((r) => r.date >= today);
}

/** Open pinned notes, newest change first (Home's Pinned strip). */
export function pinnedNotes(notes) {
  return notes.filter((n) => n.pinned && !n.done).sort((a, b) => b.updated_at - a.updated_at);
}

/** Sort for a category's notes list: open before done, pinned first, dated by due date, then newest. */
export function compareNotes(a, b, today = todayKey()) {
  if (a.done !== b.done) return a.done - b.done;
  if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
  const da = a.type === 'dated' ? nextDue(a) : null;
  const db = b.type === 'dated' ? nextDue(b) : null;
  if (da && db && da !== db) return da < db ? -1 : 1;
  if (da && !db) return -1;
  if (!da && db) return 1;
  if (a.type === 'wish' && b.type === 'wish' && a.priority !== b.priority) return b.priority - a.priority;
  return b.updated_at - a.updated_at;
}
