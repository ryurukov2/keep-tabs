import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupSummary, parseBackup, withKeptTables } from '../src/backup.js';

const good = {
  app: 'keep-tabs',
  version: 1,
  categories: [
    { id: 2, parent_id: 1, name: 'Golf 6', emoji: '', color: '#fff', sort: 0, created_at: 1 },
    { id: 1, parent_id: null, name: 'Car', emoji: null, color: '#fff', sort: 0, created_at: 1 },
  ],
  expenses: [{ id: 5, category_id: 9, amount_cents: 1240, currency: 'EUR', date: '2026-11-01', created_at: 1, extra: 'x' }],
  notes: [{ id: 3, category_id: 2, type: 'plain', title: 'Tyres', photos: '["file:///gone.jpg"]', due_date: null }],
};

test('backup is checked and cleaned', () => {
  const r = parseBackup(JSON.stringify(good), 42);
  assert.equal(r.ok, true);
  assert.equal(r.data.expenses[0].category_id, null); // unknown category dropped
  assert.equal(r.data.expenses[0].extra, undefined);
  assert.equal('emoji' in r.data.categories[1], false); // null falls back to the default
  assert.equal(r.data.notes[0].due_date, null);
  assert.equal(r.data.notes[0].updated_at, 42);
  assert.equal(r.data.notes[0].photos, '["file:///gone.jpg"]');
  assert.equal(r.data.inbox, undefined); // not in the file: left alone
  assert.equal(backupSummary(r.data), '2 spaces, 1 expense, 1 note');
});

test('tables missing from the backup keep the phone rows, with links checked', () => {
  const { data } = parseBackup(good);
  const current = {
    merchant_rules: [{ merchant_key: 'lidl', category_id: 1, mode: 'auto' }, { merchant_key: 'shell', category_id: 7, mode: 'auto' }],
    recurring: [{ id: 1, category_id: 7, amount_cents: 500, every_months: 1, start_date: '2026-01-01', next_date: '2026-02-01' }],
    inbox: [{ id: 1, amount_cents: 100, merchant: 'x', expense_id: 99 }],
  };
  const full = withKeptTables(data, current);
  assert.deepEqual(full.merchant_rules.map((r) => r.merchant_key), ['lidl']);
  assert.equal(full.recurring[0].category_id, null);
  assert.equal(full.inbox[0].expense_id, null);
  assert.equal(full.categories.length, 2);
});

test('photos and whole numbers are checked', () => {
  const notes = [{ id: 1, type: 'plain', title: 'a', photos: '{"x":1}' }, { id: 2, type: 'plain', title: 'b', photos: 'nope' }, { id: 3, type: 'plain', title: 'c', photos: '["a", 3]' }];
  assert.deepEqual(parseBackup({ ...good, notes }).data.notes.map((n) => n.photos), ['[]', '[]', '["a"]']);
  assert.equal(parseBackup({ ...good, notes: [{ id: 1, type: 'plain', title: 'a', done: 0.5 }] }).ok, false);
  assert.equal(parseBackup({ ...good, recurring: [{ id: 1, amount_cents: 1, every_months: 0, start_date: '2026-01-01', next_date: '2026-01-01' }] }).ok, false);
  assert.equal(backupSummary(parseBackup({ ...good, merchant_rules: [] }).data), '2 spaces, 1 expense, 1 note, 0 shop rules');
});

test('bad backups are refused', () => {
  assert.equal(parseBackup('{oops').ok, false);
  assert.equal(parseBackup({ ...good, app: 'other' }).ok, false);
  assert.equal(parseBackup({ ...good, notes: undefined }).ok, false);
  assert.equal(parseBackup({ ...good, expenses: [{ id: 1, amount_cents: 1.5, date: '2026-01-01' }] }).ok, false);
  assert.equal(parseBackup({ ...good, categories: [{ id: 2, parent_id: 7, name: 'x' }] }).ok, false);
});
