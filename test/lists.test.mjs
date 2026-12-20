import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareUpcoming, openTodos } from '../src/upcoming.js';
import { repeatLabel } from '../src/notes.js';
import { budgetLabel } from '../src/budget.js';
import { occurrence } from '../src/recurring.js';

test('upcoming sorts by due date, then title', () => {
  const notes = [
    { title: 'Vignette', due_date: '2027-01-31' },
    { title: 'Insurance', due_date: '2027-01-15' },
    { title: 'Oil change', due_date: '2027-01-31' },
  ];
  assert.deepEqual(notes.sort(compareUpcoming).map((n) => n.title), ['Insurance', 'Oil change', 'Vignette']);
});

test('openTodos keeps open to-dos, newest change first', () => {
  const notes = [
    { id: 1, type: 'todo', done: 0, updated_at: 10 },
    { id: 2, type: 'todo', done: 1, updated_at: 30 },
    { id: 3, type: 'plain', done: 0, updated_at: 40 },
    { id: 4, type: 'todo', done: 0, updated_at: 20 },
  ];
  assert.deepEqual(openTodos(notes).map((n) => n.id), [4, 1]);
});

test('repeatLabel', () => {
  assert.equal(repeatLabel(0), '');
  assert.equal(repeatLabel(1), 'monthly');
  assert.equal(repeatLabel(6), 'every 6 months');
  assert.equal(repeatLabel(12), 'yearly');
  assert.equal(repeatLabel(24), 'every 2 years');
});

test('budgetLabel', () => {
  assert.equal(budgetLabel({ spent: 12000, budget: 10000 }, 'EUR'), '€120.00 of €100.00');
});

test('occurrence counts from the start date', () => {
  const rule = { start_date: '2027-01-31', every_months: 1 };
  assert.deepEqual([0, 1, 2].map((n) => occurrence(rule, n)), ['2027-01-31', '2027-02-28', '2027-03-31']);
  assert.equal(occurrence({ start_date: '2028-02-29', every_months: 12 }, 1), '2029-02-28');
});
