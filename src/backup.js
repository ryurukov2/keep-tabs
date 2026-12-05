/*
 * Checking a JSON backup before it replaces everything (pure, so it's easy to test).
 * Only known columns are copied, so a backup from an older version restores with the
 * defaults for anything added since.
 */

export const BACKUP_COLUMNS = {
  categories: ['id', 'parent_id', 'name', 'emoji', 'color', 'sort', 'created_at', 'budget_cents'],
  expenses: ['id', 'category_id', 'amount_cents', 'currency', 'date', 'note', 'merchant', 'source', 'created_at'],
  notes: ['id', 'category_id', 'type', 'title', 'body', 'due_date', 'repeat_months', 'remind_days', 'done', 'url', 'price_cents', 'priority', 'photos', 'created_at', 'updated_at', 'pinned'],
  inbox: ['id', 'raw_text', 'amount_cents', 'currency', 'merchant', 'posted_at', 'status', 'expense_id'],
  merchant_rules: ['merchant_key', 'category_id', 'mode'],
  recurring: ['id', 'category_id', 'amount_cents', 'currency', 'merchant', 'note', 'every_months', 'start_date', 'count', 'next_date', 'created_at'],
};

const isId = (v) => Number.isInteger(v) && v > 0;
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

// the fields a row can't do without; everything else falls back to the column default
const REQUIRED = {
  categories: (r) => isId(r.id) && typeof r.name === 'string' && (r.parent_id == null || isId(r.parent_id)),
  expenses: (r) => isId(r.id) && Number.isInteger(r.amount_cents) && isDay(r.date),
  notes: (r) => isId(r.id) && typeof r.type === 'string' && typeof r.title === 'string',
  inbox: (r) => isId(r.id) && Number.isInteger(r.amount_cents) && typeof r.merchant === 'string',
  merchant_rules: (r) => typeof r.merchant_key === 'string' && isId(r.category_id),
  recurring: (r) => isId(r.id) && Number.isInteger(r.amount_cents) && r.every_months > 0 && isDay(r.start_date) && isDay(r.next_date),
};

// the only columns that may hold null; a null anywhere else falls back to the default
const NULLABLE = new Set(['parent_id', 'category_id', 'due_date', 'price_cents', 'expense_id', 'budget_cents']);

// NOT NULL columns without a database default
const fill = (now) => ({
  categories: { created_at: now },
  expenses: { created_at: now },
  notes: { created_at: now, updated_at: now },
  inbox: { raw_text: '', currency: 'EUR', posted_at: now },
  merchant_rules: {},
  recurring: { created_at: now },
});

/**
 * Returns { ok: true, data: { table: rows } } with only known columns kept, or
 * { ok: false, error } explaining why the file can't be restored.
 */
export function parseBackup(text, now = Date.now()) {
  let json;
  try {
    json = typeof text === 'string' ? JSON.parse(text) : text;
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' };
  }
  if (!json || json.app !== 'keep-tabs') return { ok: false, error: 'This is not a Keep Tabs backup.' };
  if (!Array.isArray(json.categories) || !Array.isArray(json.expenses) || !Array.isArray(json.notes)) {
    return { ok: false, error: 'The backup is missing categories, expenses or notes.' };
  }
  const data = {};
  const defaults = fill(now);
  for (const [table, cols] of Object.entries(BACKUP_COLUMNS)) {
    const rows = json[table] ?? [];
    if (!Array.isArray(rows)) return { ok: false, error: `"${table}" in the backup is not a list.` };
    const bad = rows.findIndex((r) => !r || typeof r !== 'object' || !REQUIRED[table](r));
    if (bad > -1) return { ok: false, error: `Entry ${bad + 1} in "${table}" is damaged.` };
    const keep = (r, c) => r[c] !== undefined && (r[c] !== null || NULLABLE.has(c));
    data[table] = rows.map((r) => ({ ...defaults[table], ...Object.fromEntries(cols.filter((c) => keep(r, c)).map((c) => [c, r[c]])) }));
  }
  const catIds = new Set(data.categories.map((c) => c.id));
  if (data.categories.some((c) => c.parent_id != null && !catIds.has(c.parent_id))) {
    return { ok: false, error: 'A category in the backup points to a parent that is missing.' };
  }
  // links to things that aren't in the file are dropped rather than refused
  const known = (id) => (id != null && catIds.has(id) ? id : null);
  for (const r of [...data.expenses, ...data.notes, ...data.recurring]) if ('category_id' in r) r.category_id = known(r.category_id);
  data.merchant_rules = data.merchant_rules.filter((r) => catIds.has(r.category_id));
  const expenseIds = new Set(data.expenses.map((e) => e.id));
  for (const r of data.inbox) if (r.expense_id != null && !expenseIds.has(r.expense_id)) r.expense_id = null;
  return { ok: true, data };
}

/** "3 spaces, 120 expenses, 14 notes" for the confirmation. */
export function backupSummary(data) {
  const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
  return [n(data.categories.length, 'space'), n(data.expenses.length, 'expense'), n(data.notes.length, 'note')].join(', ');
}
