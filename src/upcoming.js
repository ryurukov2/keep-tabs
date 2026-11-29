import { daysBetween, todayKey } from './dates.js';
import { nextDue } from './notes.js';

/*
 * What belongs on the "Upcoming" list: open dated notes (overdue first, then by date)
 * and open to-dos.
 */

/** All open dated notes; no horizon, a 2-year inspection shows from the day it's added. */
export function upcomingNotes(notes) {
  return notes.filter((n) => !n.done && n.type === 'dated' && nextDue(n));
}

/** Split sorted dated notes into the next `horizonDays` and everything later. */
export function splitLater(sorted, today = todayKey(), horizonDays = 90) {
  const i = sorted.findIndex((n) => daysBetween(today, nextDue(n)) > horizonDays);
  return i < 0 ? [sorted, []] : [sorted.slice(0, i), sorted.slice(i)];
}

export function compareUpcoming(a, b) {
  const da = nextDue(a);
  const db = nextDue(b);
  return da < db ? -1 : da > db ? 1 : a.title.localeCompare(b.title);
}

export function openTodos(notes) {
  return notes.filter((n) => n.type === 'todo' && !n.done).sort((a, b) => b.updated_at - a.updated_at);
}
