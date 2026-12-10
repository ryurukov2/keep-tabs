import { fmtMoney } from './money.js';
import { addMonths, fmtMonth, monthStart } from './dates.js';

/*
 * The monthly summary notification (on the 1st at 9:00): last month's total, the top
 * spaces and the change against the month before. Pure, so the text is easy to test.
 */

export const SUMMARY_HOUR = 9;

/** The next 1st of a month at 9:00 strictly after `now` (a Date). */
export function nextSummaryAt(now = new Date()) {
  const first = new Date(now.getFullYear(), now.getMonth(), 1, SUMMARY_HOUR);
  return first.getTime() > now.getTime() ? first : new Date(now.getFullYear(), now.getMonth() + 1, 1, SUMMARY_HOUR);
}

/** For a summary sent on `sendKey` (a 1st): { month, prev } as 'YYYY-MM-01' keys. */
export function summaryMonths(sendKey) {
  const start = monthStart(sendKey);
  return { month: addMonths(start, -1), prev: addMonths(start, -2) };
}

/** Top-level spaces with the most spending: [{ name, emoji, cents }], biggest first, only > 0. */
export function topSpaces(categories, rolled, n = 3) {
  return categories
    .filter((c) => c.parent_id == null)
    .map((c) => ({ name: c.name, emoji: c.emoji ?? '', cents: rolled.get(c.id) ?? 0 }))
    .filter((s) => s.cents > 0)
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name))
    .slice(0, n);
}

/** "+12% vs Oct", "−5% vs Oct", "same as Oct", or '' when there's nothing to compare. */
export function changeLabel(total, prevTotal, prevName) {
  if (!prevTotal) return '';
  const pct = Math.round(((total - prevTotal) / prevTotal) * 100);
  if (pct === 0) return `same as ${prevName}`;
  return `${pct > 0 ? '+' : '−'}${Math.abs(pct)}% vs ${prevName}`;
}

/** { title, body } for the notification. */
export function summaryText({ month, total, prevTotal, spaces, currency = 'EUR' }) {
  const name = fmtMonth(month).split(' ')[0];
  const prevName = fmtMonth(addMonths(month, -1)).split(' ')[0];
  if (!total) return { title: `${name}: nothing spent`, body: 'No expenses recorded last month.' };
  const change = changeLabel(total, prevTotal, prevName);
  const top = spaces.map((s) => `${s.emoji ? `${s.emoji} ` : ''}${s.name} ${fmtMoney(s.cents, currency)}`).join(', ');
  return {
    title: `${name}: ${fmtMoney(total, currency)} spent${change ? ` (${change})` : ''}`,
    body: top ? `Top: ${top}` : 'All of it uncategorised.',
  };
}

