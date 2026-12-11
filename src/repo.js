import { getDb } from './db';
import { serializeChecklist } from './checklist.js';
import { monthEnd, monthStart, todayKey, yearStart } from './dates.js';
import { descendantIds, rollUp } from './tree.js';
import { merchantKey } from './capture/merchants.js';
import { BACKUP_COLUMNS, withKeptTables } from './backup.js';
import { dueOccurrences, occurrence } from './recurring.js';

/*
 * All database reads and writes. Screens call these and re-load after changes.
 */

const now = () => Date.now();

/*
 * Photo files are only ever deleted after the user removed them (note edited or deleted,
 * space deleted) in this session. A restore or anything else never marks files, so photos
 * a restored backup doesn't mention stay on the phone.
 */
const discarded = new Set();

async function discardPhotosOf(db, where, ...args) {
  const rows = await db.getAllAsync(`SELECT photos FROM notes WHERE ${where}`, ...args);
  for (const r of rows) for (const uri of parsePhotos(r.photos)) discarded.add(uri);
}

/** Photo URIs removed by the user since the last cleanup (cleared when taken). */
export function takeDiscardedPhotos() {
  const list = [...discarded];
  discarded.clear();
  return list;
}

// ---------- categories ----------

export async function listCategories() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM categories ORDER BY sort, name');
}

export async function addCategory({ parentId = null, name, emoji = '', color = '#3b82f6', budgetCents = null }) {
  const db = await getDb();
  const { n } = await db.getFirstAsync(
    'SELECT COUNT(*) AS n FROM categories WHERE parent_id IS ?',
    parentId,
  );
  const r = await db.runAsync(
    'INSERT INTO categories (parent_id, name, emoji, color, sort, created_at, budget_cents) VALUES (?, ?, ?, ?, ?, ?, ?)',
    parentId,
    name.trim(),
    emoji,
    color,
    n,
    now(),
    budgetCents,
  );
  return r.lastInsertRowId;
}

export async function updateCategory(id, { name, emoji, color, parentId, budgetCents = null }) {
  const db = await getDb();
  await db.runAsync(
    'UPDATE categories SET name = ?, emoji = ?, color = ?, parent_id = ?, budget_cents = ? WHERE id = ?',
    name.trim(),
    emoji,
    color,
    parentId ?? null,
    budgetCents,
    id,
  );
}

/** Archives or brings back a space; its expenses, notes and totals are untouched. */
export async function setCategoryArchived(id, archived) {
  const db = await getDb();
  await db.runAsync('UPDATE categories SET archived = ? WHERE id = ?', archived ? 1 : 0, id);
}

/**
 * Deletes a category with everything below it. Expenses are kept and moved to the
 * parent (or left uncategorised), so totals don't silently disappear.
 */
export async function deleteCategory(id) {
  const db = await getDb();
  const cats = await listCategories();
  const cat = cats.find((c) => c.id === id);
  const ids = [id, ...descendantIds(cats, id)];
  const marks = ids.map(() => '?').join(',');
  await discardPhotosOf(db, `category_id IN (${marks})`, ...ids);
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE expenses SET category_id = ? WHERE category_id IN (${marks})`,
      cat?.parent_id ?? null,
      ...ids,
    );
    await db.runAsync(`DELETE FROM categories WHERE id IN (${marks})`, ...ids);
  });
}

// ---------- expenses ----------

export async function addExpense({ categoryId, amountCents, currency = 'EUR', date = todayKey(), note = '', merchant = '', source = 'manual' }) {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO expenses (category_id, amount_cents, currency, date, note, merchant, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    categoryId ?? null,
    amountCents,
    currency,
    date,
    note.trim(),
    merchant.trim(),
    source,
    now(),
  );
  return r.lastInsertRowId;
}

export async function updateExpense(id, { categoryId, amountCents, date, note, merchant }) {
  const db = await getDb();
  await db.runAsync(
    'UPDATE expenses SET category_id = ?, amount_cents = ?, date = ?, note = ?, merchant = ? WHERE id = ?',
    categoryId ?? null,
    amountCents,
    date,
    (note ?? '').trim(),
    (merchant ?? '').trim(),
    id,
  );
}

export async function deleteExpense(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM expenses WHERE id = ?', id);
}

/** Expenses of a category and everything below it (or all, with categoryId undefined). */
export async function listExpenses({ categoryId, from, to, limit = 200 } = {}) {
  const db = await getDb();
  const where = [];
  const args = [];
  if (categoryId !== undefined) {
    if (categoryId === null) where.push('category_id IS NULL');
    else {
      const cats = await listCategories();
      const ids = [categoryId, ...descendantIds(cats, categoryId)];
      where.push(`category_id IN (${ids.map(() => '?').join(',')})`);
      args.push(...ids);
    }
  }
  if (from) {
    where.push('date >= ?');
    args.push(from);
  }
  if (to) {
    where.push('date <= ?');
    args.push(to);
  }
  const sql = `SELECT * FROM expenses ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY date DESC, id DESC LIMIT ?`;
  return db.getAllAsync(sql, ...args, limit);
}

/** Own (not rolled up) total per category for a date range: Map id -> cents. */
async function ownTotals(from, to) {
  const db = await getDb();
  const rows = await db.getAllAsync(
    `SELECT category_id, SUM(amount_cents) AS total FROM expenses
     WHERE (? IS NULL OR date >= ?) AND (? IS NULL OR date <= ?)
     GROUP BY category_id`,
    from ?? null,
    from ?? null,
    to ?? null,
    to ?? null,
  );
  return new Map(rows.map((r) => [r.category_id, r.total]));
}

/**
 * Rolled-up totals for every category over three ranges.
 * Returns { month, year, all } each a Map id -> cents, plus grand totals and uncategorised.
 */
export async function totals(today = todayKey()) {
  const cats = await listCategories();
  const ranges = {
    month: [monthStart(today), monthEnd(today)],
    year: [yearStart(today), `${today.slice(0, 4)}-12-31`],
    all: [null, null],
  };
  const out = {};
  for (const [name, [from, to]] of Object.entries(ranges)) {
    const own = await ownTotals(from, to);
    const rolled = rollUp(cats, own);
    let grand = 0;
    for (const v of own.values()) grand += v;
    out[name] = rolled;
    out[`${name}Total`] = grand;
    out[`${name}Uncategorised`] = own.get(null) ?? 0;
  }
  return out;
}

/** One range's totals: { categories, rolled: Map id -> cents (rolled up), total }. */
export async function rangeTotals(from, to) {
  const categories = await listCategories();
  const own = await ownTotals(from, to);
  let total = 0;
  for (const v of own.values()) total += v;
  return { categories, rolled: rollUp(categories, own), total };
}

/** Open notes per category, rolled up the tree (a category counts everything inside it). */
export async function noteCounts() {
  const db = await getDb();
  const cats = await listCategories();
  const rows = await db.getAllAsync('SELECT category_id, COUNT(*) AS n FROM notes WHERE done = 0 GROUP BY category_id');
  const own = new Map(rows.map((r) => [r.category_id, r.n]));
  return { rolled: rollUp(cats, own), general: own.get(null) ?? 0 };
}

/** Monthly totals for the last `months` months for a category subtree (or all). */
export async function monthlySeries(categoryId, months = 6, today = todayKey()) {
  const db = await getDb();
  let filter = '';
  let args = [];
  if (categoryId != null) {
    const cats = await listCategories();
    const ids = [categoryId, ...descendantIds(cats, categoryId)];
    filter = `AND category_id IN (${ids.map(() => '?').join(',')})`;
    args = ids;
  }
  const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - (months - 1), 1);
  const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  const rows = await db.getAllAsync(
    `SELECT substr(date, 1, 7) AS month, SUM(amount_cents) AS total FROM expenses
     WHERE date >= ? ${filter} GROUP BY month ORDER BY month`,
    from,
    ...args,
  );
  const byMonth = new Map(rows.map((r) => [r.month, r.total]));
  const series = [];
  for (let i = 0; i < months; i++) {
    const m = new Date(d.getFullYear(), d.getMonth() + i, 1);
    const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
    series.push({ month: key, total: byMonth.get(key) ?? 0 });
  }
  return series;
}

/** Categories used most often recently, for quick-pick buttons. */
export async function categoryUsage(limit = 8) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT category_id, COUNT(*) AS n FROM expenses
     WHERE category_id IS NOT NULL AND created_at > ?
     GROUP BY category_id ORDER BY n DESC LIMIT ?`,
    now() - 90 * 86_400_000,
    limit,
  );
}

// ---------- recurring expenses ----------

/** A rule whose first occurrence (on `startDate`) was just added as a normal expense. Returns its id. */
export async function addRecurring({ categoryId, amountCents, currency = 'EUR', merchant = '', note = '', everyMonths, startDate }) {
  const db = await getDb();
  const rule = { start_date: startDate, every_months: everyMonths };
  const r = await db.runAsync(
    `INSERT INTO recurring (category_id, amount_cents, currency, merchant, note, every_months, start_date, count, next_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    categoryId ?? null,
    amountCents,
    currency,
    merchant.trim(),
    note.trim(),
    everyMonths,
    startDate,
    occurrence(rule, 1),
    now(),
  );
  return r.lastInsertRowId;
}

export async function listRecurring() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM recurring ORDER BY next_date, id');
}

/** Stops a rule; the expenses it already added stay. */
export async function deleteRecurring(id) {
  const db = await getDb();
  await db.runAsync('DELETE FROM recurring WHERE id = ?', id);
}

/**
 * Adds every due occurrence as a normal expense and moves the rules on (only rule `id`,
 * when given). Returns how many. Safe to run twice at once (launch reload and a new rule):
 * a rule is claimed by moving its count on only if nobody else did first.
 */
export async function applyRecurring(today = todayKey(), id) {
  const db = await getDb();
  const rules = id == null
    ? await db.getAllAsync('SELECT * FROM recurring WHERE next_date <= ?', today)
    : await db.getAllAsync('SELECT * FROM recurring WHERE next_date <= ? AND id = ?', today, id);
  let added = 0;
  for (const rule of rules) {
    const due = dueOccurrences(rule, today);
    if (!due.dates.length) continue;
    await db.withTransactionAsync(async () => {
      const claim = await db.runAsync(
        'UPDATE recurring SET count = ?, next_date = ? WHERE id = ? AND count = ?',
        due.count,
        due.next_date,
        rule.id,
        rule.count,
      );
      if (!claim.changes) return; // already added by an overlapping run
      for (const date of due.dates) {
        await addExpense({ categoryId: rule.category_id, amountCents: rule.amount_cents, currency: rule.currency, date, merchant: rule.merchant, note: rule.note, source: 'recurring' });
      }
      added += due.dates.length;
    });
  }
  return added;
}

// ---------- notes ----------

/** All notes, or a category's notes (with `deep`, also those of everything inside it). */
export async function listNotes({ categoryId, deep = false } = {}) {
  const db = await getDb();
  if (categoryId === undefined) return db.getAllAsync('SELECT * FROM notes');
  if (!deep || categoryId === null) return db.getAllAsync('SELECT * FROM notes WHERE category_id IS ?', categoryId);
  const ids = [categoryId, ...descendantIds(await listCategories(), categoryId)];
  return db.getAllAsync(`SELECT * FROM notes WHERE category_id IN (${ids.map(() => '?').join(',')})`, ...ids);
}

export async function saveNote(note) {
  const db = await getDb();
  const fields = {
    category_id: note.category_id ?? null,
    type: note.type,
    title: note.title.trim(),
    body: (note.body ?? '').trim(),
    due_date: note.due_date || null,
    repeat_months: note.repeat_months ?? 0,
    remind_days: note.remind_days ?? '14,2',
    done: note.done ? 1 : 0,
    url: (note.url ?? '').trim(),
    price_cents: note.price_cents ?? null,
    priority: note.priority ?? 0,
    photos: JSON.stringify(note.photos ?? []),
    pinned: note.pinned ? 1 : 0,
    checklist: serializeChecklist(note.checklist),
    updated_at: now(),
  };
  const cols = Object.keys(fields);
  if (note.id) {
    const before = await db.getFirstAsync('SELECT photos FROM notes WHERE id = ?', note.id);
    const kept = new Set(note.photos ?? []);
    for (const uri of parsePhotos(before?.photos)) if (!kept.has(uri)) discarded.add(uri);
    await db.runAsync(
      `UPDATE notes SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      ...Object.values(fields),
      note.id,
    );
    return note.id;
  }
  const r = await db.runAsync(
    `INSERT INTO notes (${cols.join(', ')}, created_at) VALUES (${cols.map(() => '?').join(', ')}, ?)`,
    ...Object.values(fields),
    now(),
  );
  return r.lastInsertRowId;
}

/** Saves just a note's checklist (ticking an item without opening the full editor flow). */
export async function setNoteChecklist(id, list) {
  const db = await getDb();
  await db.runAsync('UPDATE notes SET checklist = ?, updated_at = ? WHERE id = ?', serializeChecklist(list), now(), id);
}

export async function setNoteDone(id, done) {
  const db = await getDb();
  await db.runAsync('UPDATE notes SET done = ?, updated_at = ? WHERE id = ?', done ? 1 : 0, now(), id);
}

export async function deleteNote(id) {
  const db = await getDb();
  await discardPhotosOf(db, 'id = ?', id);
  await db.runAsync('DELETE FROM notes WHERE id = ?', id);
}

/** Every photo URI any note still uses (a removed photo may be shared by another note). */
export async function usedPhotos() {
  const db = await getDb();
  const rows = await db.getAllAsync("SELECT photos FROM notes WHERE photos != '[]'");
  return new Set(rows.flatMap((r) => parsePhotos(r.photos)));
}

export function parsePhotos(json) {
  if (Array.isArray(json)) return json;
  try {
    const list = JSON.parse(json || '[]');
    return Array.isArray(list) ? list.filter((u) => typeof u === 'string') : [];
  } catch {
    return [];
  }
}

// ---------- search ----------

export async function search(text) {
  const q = `%${text.trim().replace(/[%_]/g, '')}%`;
  if (q === '%%') return { expenses: [], notes: [] };
  const db = await getDb();
  const [expenses, notes] = await Promise.all([
    db.getAllAsync(
      `SELECT * FROM expenses WHERE note LIKE ? OR merchant LIKE ? ORDER BY date DESC LIMIT 50`,
      q,
      q,
    ),
    db.getAllAsync(
      `SELECT * FROM notes WHERE title LIKE ? OR body LIKE ? OR url LIKE ? ORDER BY updated_at DESC LIMIT 50`,
      q,
      q,
      q,
    ),
  ]);
  return { expenses, notes };
}

// ---------- captured payments (inbox) and merchant rules ----------

export async function listInbox(status = 'pending') {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM inbox WHERE status = ? ORDER BY posted_at DESC', status);
}

export async function inboxCount() {
  const db = await getDb();
  const { n } = await db.getFirstAsync("SELECT COUNT(*) AS n FROM inbox WHERE status = 'pending'");
  return n;
}

export async function getInboxItem(id) {
  const db = await getDb();
  return db.getFirstAsync('SELECT * FROM inbox WHERE id = ?', id);
}

/**
 * Stores a captured payment unless the same one was already captured (banks sometimes
 * post a notification twice). Returns the new id, or null for a duplicate.
 */
export async function addInboxItem({ rawText, amountCents, currency, merchant, postedAt = now() }) {
  const db = await getDb();
  const dup = await db.getFirstAsync(
    'SELECT id FROM inbox WHERE amount_cents = ? AND merchant = ? AND ABS(posted_at - ?) < 120000',
    amountCents,
    merchant,
    postedAt,
  );
  if (dup) return null;
  const r = await db.runAsync(
    'INSERT INTO inbox (raw_text, amount_cents, currency, merchant, posted_at) VALUES (?, ?, ?, ?, ?)',
    rawText,
    amountCents,
    currency,
    merchant,
    postedAt,
  );
  return r.lastInsertRowId;
}

/**
 * Files an inbox payment as an expense in a category, optionally remembering the merchant.
 * Atomic: the payment is claimed (pending -> done) and the expense added in one transaction,
 * so a button press arriving twice (background task and open app) files it only once.
 */
export async function fileInboxItem(id, categoryId, { remember = true, mode = 'auto' } = {}) {
  const db = await getDb();
  let item = null;
  let expenseId = null;
  await db.withTransactionAsync(async () => {
    const claimed = await db.runAsync("UPDATE inbox SET status = 'done' WHERE id = ? AND status = 'pending'", id);
    if (!claimed.changes) return;
    item = await db.getFirstAsync('SELECT * FROM inbox WHERE id = ?', id);
    const d = new Date(item.posted_at);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const r = await db.runAsync(
      "INSERT INTO expenses (category_id, amount_cents, currency, date, note, merchant, source, created_at) VALUES (?, ?, ?, ?, '', ?, 'revolut', ?)",
      categoryId ?? null,
      item.amount_cents,
      item.currency,
      date,
      item.merchant.trim(),
      now(),
    );
    expenseId = r.lastInsertRowId;
    await db.runAsync('UPDATE inbox SET expense_id = ? WHERE id = ?', expenseId, id);
  });
  if (!item) return null;
  if (remember) await setMerchantRule(item.merchant, categoryId, mode);
  return expenseId;
}

export async function ignoreInboxItem(id) {
  const db = await getDb();
  await db.runAsync("UPDATE inbox SET status = 'ignored' WHERE id = ?", id);
}

export async function listMerchantRules() {
  const db = await getDb();
  return db.getAllAsync('SELECT * FROM merchant_rules ORDER BY merchant_key');
}

export async function merchantRulesMap() {
  return new Map((await listMerchantRules()).map((r) => [r.merchant_key, r]));
}

export async function setMerchantRule(merchant, categoryId, mode = 'auto') {
  const key = merchantKey(merchant);
  if (!key) return;
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO merchant_rules (merchant_key, category_id, mode) VALUES (?, ?, ?)
     ON CONFLICT(merchant_key) DO UPDATE SET category_id = excluded.category_id, mode = excluded.mode`,
    key,
    categoryId,
    mode,
  );
}

export async function deleteMerchantRule(key) {
  const db = await getDb();
  await db.runAsync('DELETE FROM merchant_rules WHERE merchant_key = ?', key);
}

/** How many expenses, notes and captured payments exist (for the first-launch check). */
export async function dataCounts() {
  const db = await getDb();
  return db.getFirstAsync(
    'SELECT (SELECT COUNT(*) FROM expenses) AS expenses, (SELECT COUNT(*) FROM notes) AS notes, (SELECT COUNT(*) FROM inbox) AS inbox',
  );
}

// ---------- export ----------

export async function allForExport() {
  const db = await getDb();
  const [categories, expenses, notes, inbox, merchant_rules, recurring] = await Promise.all([
    listCategories(),
    db.getAllAsync('SELECT * FROM expenses ORDER BY date'),
    db.getAllAsync('SELECT * FROM notes ORDER BY id'),
    db.getAllAsync('SELECT * FROM inbox ORDER BY id'),
    listMerchantRules(),
    listRecurring(),
  ]);
  return { categories, expenses, notes, inbox, merchant_rules, recurring };
}

/**
 * Restores a checked backup (see parseBackup) in one transaction. Ids are kept so categories,
 * notes and expenses still point at each other. Tables the file lacks keep the phone's rows,
 * re-inserted because clearing categories cascades into them.
 */
export async function restoreAll(backup) {
  const db = await getDb();
  const tables = Object.keys(BACKUP_COLUMNS);
  await db.withTransactionAsync(async () => {
    const data = withKeptTables(backup, await allForExport());
    // parents may come after their children in the file; checked again at commit
    await db.execAsync('PRAGMA defer_foreign_keys = ON');
    for (const table of [...tables].reverse()) await db.runAsync(`DELETE FROM ${table}`);
    for (const table of tables) {
      for (const row of data[table]) {
        const cols = Object.keys(row);
        await db.runAsync(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          ...cols.map((c) => (row[c] !== null && typeof row[c] === 'object' ? JSON.stringify(row[c]) : row[c])),
        );
      }
    }
  });
}
