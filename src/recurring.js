import { addMonths, todayKey } from './dates.js';

/*
 * Recurring expenses (rent, subscriptions, insurance). A rule remembers its first date and
 * how many occurrences were already added, so every date is computed from the first one:
 * Jan 31 monthly gives Feb 28, Mar 31 (not Mar 28), like renewedDue for notes.
 */

export const EXPENSE_REPEATS = [
  { value: 0, label: 'Once' },
  { value: 1, label: 'Monthly' },
  { value: 12, label: 'Yearly' },
];

/** Date of the n-th occurrence (0 = the first). */
export const occurrence = (rule, n) => addMonths(rule.start_date, rule.every_months * n);

/**
 * Occurrences that are due by `today` and not added yet, catching up missed periods.
 * Returns { dates, count, next_date } with the rule's new count and next date.
 */
export function dueOccurrences(rule, today = todayKey(), max = 240) {
  const dates = [];
  let count = rule.count;
  if (rule.every_months > 0) {
    while (occurrence(rule, count) <= today && dates.length < max) dates.push(occurrence(rule, count++));
  }
  return { dates, count, next_date: occurrence(rule, count) };
}
