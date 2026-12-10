import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeLabel, nextSummaryAt, summaryMonths, summaryText, topSpaces } from '../src/summary.js';

test('nextSummaryAt picks the next 1st at 9:00', () => {
  const a = nextSummaryAt(new Date(2026, 11, 8, 12));
  assert.deepEqual([a.getFullYear(), a.getMonth(), a.getDate(), a.getHours()], [2027, 0, 1, 9]);
  const b = nextSummaryAt(new Date(2027, 0, 1, 8, 30));
  assert.deepEqual([b.getMonth(), b.getDate()], [0, 1]);
  const c = nextSummaryAt(new Date(2027, 0, 1, 9, 0));
  assert.deepEqual([c.getMonth(), c.getDate()], [1, 1]);
});

test('summaryMonths', () => {
  assert.deepEqual(summaryMonths('2027-01-01'), { month: '2026-12-01', prev: '2026-11-01' });
});

test('topSpaces rolls to top level, top 3', () => {
  const cats = [
    { id: 1, parent_id: null, name: 'Car', emoji: '🚗' },
    { id: 2, parent_id: 1, name: 'Fuel' },
    { id: 3, parent_id: null, name: 'Home' },
    { id: 4, parent_id: null, name: 'Food' },
    { id: 5, parent_id: null, name: 'Tools' },
    { id: 6, parent_id: null, name: 'Empty' },
  ];
  const rolled = new Map([[1, 9000], [2, 8000], [3, 500], [4, 2000], [5, 100]]);
  assert.deepEqual(topSpaces(cats, rolled).map((s) => s.name), ['Car', 'Food', 'Home']);
});

test('summary text', () => {
  assert.equal(changeLabel(1200, 1000, 'Nov'), '+20% vs Nov');
  assert.equal(changeLabel(900, 1000, 'Nov'), '−10% vs Nov');
  assert.equal(changeLabel(1000, 1000, 'Nov'), 'same as Nov');
  assert.equal(changeLabel(1000, 0, 'Nov'), '');
  const t = summaryText({ month: '2026-12-01', total: 12000, prevTotal: 10000, spaces: [{ name: 'Car', emoji: '🚗', cents: 9000 }] });
  assert.match(t.title, /^Dec: .*120.* spent \(\+20% vs Nov\)$/);
  assert.match(t.body, /^Top: 🚗 Car .*90/);
  assert.equal(summaryText({ month: '2026-12-01', total: 0, prevTotal: 5, spaces: [] }).title, 'Dec: nothing spent');
});
