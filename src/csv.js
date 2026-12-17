import { pathLabel } from './tree.js';

/*
 * Expense CSV for spreadsheets. Pure, so it can be tested without Expo.
 */

export const csvCell = (v) => {
  let s = v == null ? '' : String(v);
  // merchant and note text comes from bank notifications: keep spreadsheets from running it as a formula
  // (also behind leading spaces, and the full-width ＝＋－＠ that spreadsheets treat the same)
  if (/^\s*[=+\-@＝＋－＠]|^[\t\r]/.test(s) && typeof v !== 'number') s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function buildExpensesCsv({ categories, expenses }) {
  const header = ['date', 'amount', 'currency', 'category', 'merchant', 'note', 'source'];
  const rows = expenses.map((e) => [
    e.date,
    (e.amount_cents / 100).toFixed(2),
    e.currency,
    e.category_id ? pathLabel(categories, e.category_id) : '',
    e.merchant,
    e.note,
    e.source,
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}
