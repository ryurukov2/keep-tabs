import { serializeChecklist } from './checklist.js';
/*
 * Checking a JSON backup before it replaces the data (pure, so it's easy to test).
 * Only known columns are copied, so a backup from an older version restores with the
 * defaults for anything added since. Tables the file doesn't contain (an older backup has
 * no recurring expenses, say) are left as they are on the phone.
 */

export const BACKUP_COLUMNS = {
  categories: ['id', 'parent_id', 'name', 'emoji', 'color', 'sort', 'created_at', 'budget_cents', 'archived'],
  expenses: ['id', 'category_id', 'amount_cents', 'currency', 'date', 'note', 'merchant', 'source', 'created_at'],
  notes: ['id', 'category_id', 'type', 'title', 'body', 'due_date', 'repeat_months', 'remind_days', 'done', 'url', 'price_cents', 'priority', 'photos', 'created_at', 'updated_at', 'pinned', 'checklist'],
  inbox: ['id', 'raw_text', 'amount_cents', 'currency', 'merchant', 'posted_at', 'status', 'expense_id'],
  merchant_rules: ['merchant_key', 'category_id', 'mode'],
  recurring: ['id', 'category_id', 'amount_cents', 'currency', 'merchant', 'note', 'every_months', 'start_date', 'count', 'next_date', 'created_at'],
};

const isId = (v) => Number.isInteger(v) && v > 0;
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

// whole numbers only (ids, cents, flags, counts); anything else means the file is damaged
const INTEGER = new Set(['id', 'archived', 'parent_id', 'sort', 'created_at', 'budget_cents', 'category_id', 'amount_cents', 'repeat_months', 'done', 'price_cents', 'priority', 'updated_at', 'pinned', 'posted_at', 'expense_id', 'every_months', 'count']);

const TABLE_WORDS = { categories: 'space', expenses: 'expense', notes: 'note', inbox: 'captured payment', merchant_rules: 'shop rule', recurring: 'recurring expense' };

/** A JSON array of strings, or '[]' (photo lists). */
function cleanPhotos(v) {
  let list = v;
  if (typeof v === 'string') {
    try {
      list = JSON.parse(v);
    } catch {
      list = [];
    }
  }
  return JSON.stringify(Array.isArray(list) ? list.filter((u) => typeof u === 'string') : []);
}

// the fields a row can't do without; everything else falls back to the column default
const REQUIRED = {
  categories: (r) => isId(r.id) && typeof r.name === 'string' && (r.parent_id == null || isId(r.parent_id)),
  expenses: (r) => isId(r.id) && Number.isInteger(r.amount_cents) && isDay(r.date),
  notes: (r) => isId(r.id) && typeof r.type === 'string' && typeof r.title === 'string',
  inbox: (r) => isId(r.id) && Number.isInteger(r.amount_cents) && typeof r.merchant === 'string',
  merchant_rules: (r) => typeof r.merchant_key === 'string' && isId(r.category_id),
  recurring: (r) => isId(r.id) && Number.isInteger(r.amount_cents) && Number.isInteger(r.every_months) && r.every_months >= 1 && Number.isInteger(r.count ?? 1) && (r.count ?? 1) >= 0 && isDay(r.start_date) && isDay(r.next_date),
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
 * Returns { ok: true, data: { table: rows } } with only known columns kept and only the
 * tables the file contains, or { ok: false, error } explaining why it can't be restored.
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
  const keep = (r, c) => r[c] !== undefined && (r[c] !== null || NULLABLE.has(c));
  const wholeNumbers = (r) => Object.keys(r).every((c) => !INTEGER.has(c) || r[c] == null || Number.isInteger(r[c]));
  for (const [table, cols] of Object.entries(BACKUP_COLUMNS)) {
    const rows = json[table];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) return { ok: false, error: `"${table}" in the backup is not a list.` };
    const bad = rows.findIndex((r) => !r || typeof r !== 'object' || !REQUIRED[table](r) || !wholeNumbers(r));
    if (bad > -1) return { ok: false, error: `Entry ${bad + 1} in "${table}" is damaged.` };
    data[table] = rows.map((r) => ({ ...defaults[table], ...Object.fromEntries(cols.filter((c) => keep(r, c)).map((c) => [c, r[c]])) }));
  }
  for (const n of data.notes) {
    if ('photos' in n) n.photos = cleanPhotos(n.photos);
    if ('checklist' in n) n.checklist = serializeChecklist(n.checklist);
  }
  const catIds = new Set(data.categories.map((c) => c.id));
  if (data.categories.some((c) => c.parent_id != null && !catIds.has(c.parent_id))) {
    return { ok: false, error: 'A category in the backup points to a parent that is missing.' };
  }
  return { ok: true, data: fixLinks(data) };
}

/**
 * Links to things that don't exist are cleared rather than refused: expenses, notes and
 * recurring expenses become uncategorised, shop rules are dropped, payments lose their expense.
 */
function fixLinks(data) {
  const catIds = new Set(data.categories.map((c) => c.id));
  const known = (id) => (id != null && catIds.has(id) ? id : null);
  const out = { ...data };
  for (const table of ['expenses', 'notes', 'recurring']) {
    if (out[table]) out[table] = out[table].map((r) => ({ ...r, category_id: known(r.category_id) }));
  }
  if (out.merchant_rules) out.merchant_rules = out.merchant_rules.filter((r) => catIds.has(r.category_id));
  if (out.inbox) {
    const expenseIds = new Set(out.expenses.map((e) => e.id));
    out.inbox = out.inbox.map((r) => ({ ...r, expense_id: r.expense_id != null && expenseIds.has(r.expense_id) ? r.expense_id : null }));
  }
  return out;
}

/**
 * Every table to write: the backup's, plus the phone's own rows for tables the file lacks,
 * with their links checked against the restored categories and expenses.
 */
export function withKeptTables(data, current) {
  const full = { ...data };
  for (const table of Object.keys(BACKUP_COLUMNS)) if (!full[table]) full[table] = current[table] ?? [];
  return fixLinks(full);
}

/** "3 spaces, 120 expenses, 14 notes, 0 shop rules": every table the file replaces. */
export function backupSummary(data) {
  const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
  return Object.keys(BACKUP_COLUMNS)
    .filter((t) => data[t])
    .map((t) => n(data[t].length, TABLE_WORDS[t]))
    .join(', ');
}
