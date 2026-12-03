import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupSummary, parseBackup } from '../src/backup.js';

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
  assert.deepEqual(r.data.inbox, []);
  assert.equal(backupSummary(r.data), '2 spaces, 1 expense, 1 note');
});

test('bad backups are refused', () => {
  assert.equal(parseBackup('{oops').ok, false);
  assert.equal(parseBackup({ ...good, app: 'other' }).ok, false);
  assert.equal(parseBackup({ ...good, notes: undefined }).ok, false);
  assert.equal(parseBackup({ ...good, expenses: [{ id: 1, amount_cents: 1.5, date: '2026-01-01' }] }).ok, false);
  assert.equal(parseBackup({ ...good, categories: [{ id: 2, parent_id: 7, name: 'x' }] }).ok, false);
});
