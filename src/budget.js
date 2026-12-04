import { fmtMoney } from './money.js';

/*
 * Monthly budgets per space. A budget covers the space and everything inside it, so it's
 * compared with the rolled-up month total.
 */

/** { spent, budget, ratio (0..1 for the bar), over } or null when there's no budget. */
export function budgetStatus(category, monthTotals) {
  const budget = category?.budget_cents;
  if (!(budget > 0)) return null;
  const spent = (monthTotals instanceof Map ? monthTotals.get(category.id) : monthTotals?.[category.id]) ?? 0;
  return { spent, budget, ratio: Math.min(1, spent / budget), over: spent > budget };
}

/** Spaces with a budget that are over it this month, most over first. */
export function overBudget(categories, monthTotals) {
  return categories
    .map((c) => ({ category: c, status: budgetStatus(c, monthTotals) }))
    .filter((x) => x.status?.over)
    .sort((a, b) => b.status.spent - b.status.budget - (a.status.spent - a.status.budget));
}

/** "€120.00 of €100.00" */
export const budgetLabel = (s, currency) => `${fmtMoney(s.spent, currency)} of ${fmtMoney(s.budget, currency)}`;
