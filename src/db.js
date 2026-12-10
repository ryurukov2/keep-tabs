import * as SQLite from 'expo-sqlite';

/*
 * One local SQLite database holds everything. Money is stored as integer cents.
 * Dates are local calendar days as 'YYYY-MM-DD' strings.
 *
 * Migrations run in order; the applied version is kept in PRAGMA user_version.
 */
const MIGRATIONS = [
  `
  CREATE TABLE categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parent_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    emoji TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#3b82f6',
    sort INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_categories_parent ON categories(parent_id);

  CREATE TABLE expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'EUR',
    date TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    merchant TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'manual',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_expenses_category ON expenses(category_id);
  CREATE INDEX idx_expenses_date ON expenses(date);

  CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    due_date TEXT,
    repeat_months INTEGER NOT NULL DEFAULT 0,
    remind_days TEXT NOT NULL DEFAULT '14,2',
    done INTEGER NOT NULL DEFAULT 0,
    url TEXT NOT NULL DEFAULT '',
    price_cents INTEGER,
    priority INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX idx_notes_category ON notes(category_id);
  CREATE INDEX idx_notes_due ON notes(due_date);

  CREATE TABLE inbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    raw_text TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL,
    merchant TEXT NOT NULL,
    posted_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    expense_id INTEGER REFERENCES expenses(id) ON DELETE SET NULL
  );

  CREATE TABLE merchant_rules (
    merchant_key TEXT PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    mode TEXT NOT NULL DEFAULT 'auto'
  );
  `,
  // v2: photos on notes (JSON array of file URIs in the app's documents folder)
  `ALTER TABLE notes ADD COLUMN photos TEXT NOT NULL DEFAULT '[]';`,
  // v3: recurring expenses; `count` occurrences were added, the next one is due on next_date
  `
  CREATE TABLE recurring (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'EUR',
    merchant TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    every_months INTEGER NOT NULL,
    start_date TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 1,
    next_date TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  `,
  // v4: optional monthly budget per space (covers everything inside it)
  `ALTER TABLE categories ADD COLUMN budget_cents INTEGER;`,
  // v5: pinned notes come first in their space and on Home
  `ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;`,
  // v6: checklist items inside a note (JSON array of { text, done })
  `ALTER TABLE notes ADD COLUMN checklist TEXT NOT NULL DEFAULT '[]';`,
  // v7: archived spaces are hidden from Home and pickers but keep their data and totals
  `ALTER TABLE categories ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;`,
];

let dbPromise = null;

/** Opens the database once and brings the schema up to date. */
export function getDb() {
  if (!dbPromise) dbPromise = open();
  return dbPromise;
}

async function open() {
  const db = await SQLite.openDatabaseAsync('keep-tabs.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const { user_version: version } = await db.getFirstAsync('PRAGMA user_version');
  for (let v = version; v < MIGRATIONS.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[v]);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
  if (version === 0) await seed(db);
  return db;
}

/** A few starter categories on first launch; all of them can be renamed or deleted. */
async function seed(db) {
  const now = Date.now();
  const starters = [
    ['Car', '🚗', '#3b82f6'],
    ['Home', '🏠', '#22c55e'],
    ['Tools', '🔧', '#f59e0b'],
    ['Food', '🍽️', '#ef4444'],
    ['Hobbies', '🎮', '#a855f7'],
  ];
  for (const [i, [name, emoji, color]] of starters.entries()) {
    await db.runAsync(
      'INSERT INTO categories (parent_id, name, emoji, color, sort, created_at) VALUES (NULL, ?, ?, ?, ?, ?)',
      name,
      emoji,
      color,
      i,
      now,
    );
  }
}
