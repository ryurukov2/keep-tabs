import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canMove, descendantIds, flatten, pathLabel, rollUp } from '../src/tree.js';
import { fmtMoney, parseAmount } from '../src/money.js';
import { addMonths, daysBetween } from '../src/dates.js';
import { splitLater, upcomingNotes } from '../src/upcoming.js';
import { nextDue, parseRemindDays, reminderDates, renewedDue, urgency } from '../src/notes.js';

const cats = [
  { id: 1, parent_id: null, name: 'Car', sort: 0 },
  { id: 2, parent_id: 1, name: 'Golf 6', sort: 0 },
  { id: 3, parent_id: 2, name: 'Fuel', sort: 0 },
  { id: 4, parent_id: 1, name: 'Octavia', sort: 1 },
  { id: 5, parent_id: null, name: 'Tools', sort: 1 },
];

test('tree helpers', () => {
  assert.deepEqual(descendantIds(cats, 1).sort(), [2, 3, 4]);
  assert.equal(pathLabel(cats, 3), 'Car › Golf 6 › Fuel');
  assert.equal(canMove(cats, 1, 3), false);
  assert.equal(canMove(cats, 3, 4), true);
  assert.equal(canMove(cats, 2, null), true);
  assert.deepEqual(flatten(cats).map((f) => [f.label, f.depth]), [
    ['Car', 0], ['Car › Golf 6', 1], ['Car › Golf 6 › Fuel', 2], ['Car › Octavia', 1], ['Tools', 0],
  ]);
});

test('rollUp adds descendants', () => {
  const t = rollUp(cats, { 1: 500, 3: 2000, 4: 100, 5: 7 });
  assert.equal(t.get(1), 2600);
  assert.equal(t.get(2), 2000);
  assert.equal(t.get(5), 7);
});

test('money', () => {
  assert.equal(fmtMoney(123456), '€1,234.56');
  assert.equal(fmtMoney(-50), '-€0.50');
  assert.equal(fmtMoney(4500, 'BGN'), '45.00 лв');
  for (const [t, c] of [['12', 1200], ['12.5', 1250], ['12,50', 1250], ['1,234', 123400], ['1 234,56', 123456], ['1,234.56', 123456], ['€9.99', 999], ['0', null], ['abc', null], ['1.234.567', 123456700]]) {
    assert.equal(parseAmount(t), c, t);
  }
});

test('dates', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-11-15', 12), '2027-11-15');
  assert.equal(daysBetween('2026-11-23', '2026-12-05'), 12);
});

test('dated notes', () => {
  const ins = { type: 'dated', due_date: '2026-12-01', repeat_months: 12, remind_days: '14, 2', done: 0 };
  assert.equal(nextDue(ins), '2026-12-01');
  assert.equal(urgency(ins, '2026-11-23'), 'soon');
  assert.equal(urgency(ins, '2026-12-02'), 'overdue'); // stays overdue until renewed
  assert.deepEqual(parseRemindDays('2,14,x,14'), [14, 2]);
  assert.deepEqual(reminderDates(ins, '2026-11-23').map((r) => r.date), ['2026-11-29']);
  assert.deepEqual(reminderDates(ins, '2026-11-10').map((r) => r.date), ['2026-11-17', '2026-11-29']);
  assert.equal(renewedDue(ins, '2026-12-03'), '2027-12-01');
  assert.equal(renewedDue(ins, '2029-01-05'), '2029-12-01');
  assert.equal(renewedDue({ ...ins, repeat_months: 0 }), null);
  const monthEnd = { due_date: '2027-01-31', repeat_months: 1 };
  assert.equal(renewedDue(monthEnd, '2027-02-01'), '2027-02-28');
  assert.equal(renewedDue(monthEnd, '2027-03-01'), '2027-03-31');
  assert.equal(renewedDue({ due_date: '2028-02-29', repeat_months: 12 }, '2028-03-01'), '2029-02-28');
  assert.equal(renewedDue({ due_date: '2028-02-29', repeat_months: 12 }, '2029-03-01'), '2030-02-28');
});

test('upcoming has no horizon; far dates go to Later', () => {
  const notes = [
    { id: 1, type: 'dated', due_date: '2026-12-10', title: 'a' },
    { id: 2, type: 'dated', due_date: '2028-11-01', title: 'b' },
    { id: 3, type: 'dated', due_date: '2026-12-01', title: 'c', done: 1 },
  ];
  const all = upcomingNotes(notes);
  assert.deepEqual(all.map((n) => n.id), [1, 2]);
  const [soon, later] = splitLater(all, '2026-11-24');
  assert.deepEqual([soon.map((n) => n.id), later.map((n) => n.id)], [[1], [2]]);
});

test('recurring expenses catch up without drifting', async () => {
  const { dueOccurrences } = await import('../src/recurring.js');
  const rent = { start_date: '2026-01-31', every_months: 1, count: 1 };
  assert.deepEqual(dueOccurrences(rent, '2026-01-31'), { dates: [], count: 1, next_date: '2026-02-28' });
  const r = dueOccurrences(rent, '2026-04-15');
  assert.deepEqual(r.dates, ['2026-02-28', '2026-03-31']);
  assert.equal(r.next_date, '2026-04-30');
  assert.deepEqual(dueOccurrences({ ...rent, count: r.count }, '2026-04-30').dates, ['2026-04-30']);
  const yearly = { start_date: '2024-02-29', every_months: 12, count: 1 };
  assert.deepEqual(dueOccurrences(yearly, '2028-03-01').dates, ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
  assert.deepEqual(dueOccurrences({ ...rent, every_months: 0 }, '2030-01-01').dates, []);
});

test('budgets use the rolled-up month total', async () => {
  const { budgetStatus, overBudget } = await import('../src/budget.js');
  const list = [{ ...cats[0], budget_cents: 10000 }, { ...cats[1], budget_cents: 5000 }, { ...cats[4], budget_cents: null }];
  const month = rollUp(cats, { 1: 2000, 3: 9000, 5: 99999 });
  assert.deepEqual(budgetStatus(list[0], month), { spent: 11000, budget: 10000, ratio: 1, over: true });
  assert.equal(budgetStatus(list[2], month), null);
  assert.equal(budgetStatus({ id: 9, budget_cents: 100 }, month).spent, 0);
  assert.deepEqual(overBudget(list, month).map((x) => x.category.id), [2, 1]);
});

test('pinned notes come first', async () => {
  const { compareNotes, pinnedNotes } = await import('../src/notes.js');
  const notes = [
    { id: 1, type: 'plain', done: 0, pinned: 0, updated_at: 3 },
    { id: 2, type: 'plain', done: 0, pinned: 1, updated_at: 1 },
    { id: 3, type: 'plain', done: 1, pinned: 1, updated_at: 2 },
    { id: 4, type: 'dated', due_date: '2026-12-01', done: 0, pinned: 0, updated_at: 0 },
  ];
  assert.deepEqual([...notes].sort((a, b) => compareNotes(a, b)).map((n) => n.id), [2, 4, 1, 3]);
  assert.deepEqual(pinnedNotes(notes).map((n) => n.id), [2]);
});

test('space templates match whole words', async () => {
  const { templateFor } = await import('../src/templates.js');
  assert.equal(templateFor('My BMW 320d')?.kind, 'car');
  assert.equal(templateFor('Apartment Sofia')?.kind, 'home');
  assert.equal(templateFor('Cartoons'), null);
  assert.equal(templateFor('Fuel'), null);
  assert.equal(templateFor(''), null);
});

test('intro only on a fresh install', async () => {
  const { isFreshInstall } = await import('../src/intro.js');
  const seed = ['Car', 'Home', 'Tools', 'Food', 'Hobbies'].map((name, i) => ({ id: i + 1, parent_id: null, name }));
  assert.equal(isFreshInstall({ categories: seed, expenses: 0, notes: 0, inbox: 0 }), true);
  assert.equal(isFreshInstall({ categories: seed.slice(1), expenses: 0, notes: 0, inbox: 0 }), true);
  assert.equal(isFreshInstall({ categories: [...seed, { id: 9, parent_id: 1, name: 'BMW' }], expenses: 0, notes: 0, inbox: 0 }), false);
  assert.equal(isFreshInstall({ categories: seed, expenses: 1, notes: 0, inbox: 0 }), false);
});

test('reminder lead times', async () => {
  const { toggleRemindDay, remindOptions, remindLabel } = await import('../src/notes.js');
  assert.equal(toggleRemindDay('14,2', 7), '14,7,2');
  assert.equal(toggleRemindDay('14,2', 2), '14');
  assert.equal(toggleRemindDay('', 0), '0');
  assert.deepEqual(remindOptions('14,2'), [0, 1, 2, 3, 7, 14, 30]);
  assert.deepEqual(remindOptions(toggleRemindDay('14,2', 2), '14,2'), [0, 1, 2, 3, 7, 14, 30]);
  assert.equal(remindLabel(0), 'On the day');
  assert.equal(remindLabel(1), '1 day before');
  const note = { type: 'dated', done: 0, due_date: '2027-01-31', remind_days: toggleRemindDay('30', 0) };
  assert.deepEqual(reminderDates(note, '2026-12-01').map((r) => r.date), ['2027-01-01', '2027-01-31']);
  assert.deepEqual(reminderDates(note, '2027-01-02').map((r) => r.date), ['2027-01-31']);
  assert.deepEqual(reminderDates({ ...note, remind_days: '' }, '2026-12-01'), []);
});

test('archivedIds covers the subtree', async () => {
  const { archivedIds } = await import('../src/tree.js');
  const withFlag = cats.map((c) => (c.id === 2 ? { ...c, archived: 1 } : c));
  assert.deepEqual([...archivedIds(withFlag)].sort(), [2, 3]);
  assert.equal(archivedIds(cats).size, 0);
});
