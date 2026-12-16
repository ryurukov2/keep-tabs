import { test } from 'node:test';
import assert from 'node:assert/strict';
import { centsToInput, fmtMoney, fmtMoneyShort } from '../src/money.js';
import { addMonths, fmtDay, fmtMonth, fmtRelative, monthEnd, monthStart, yearStart } from '../src/dates.js';

test('fmtMoney currencies and grouping', () => {
  assert.equal(fmtMoney(123456789), '€1,234,567.89');
  assert.equal(fmtMoney(-50), '-€0.50');
  assert.equal(fmtMoney(1999, 'BGN'), '19.99 лв');
  assert.equal(fmtMoney(500, 'CHF'), '5.00 CHF');
});

test('fmtMoneyShort', () => {
  assert.equal(fmtMoneyShort(1250), '€12.50');
  assert.equal(fmtMoneyShort(34049), '€340');
  assert.equal(fmtMoneyShort(123456), '€1.2k');
  assert.equal(fmtMoneyShort(2549900), '€25k');
});

test('centsToInput', () => {
  assert.equal(centsToInput(null), '');
  assert.equal(centsToInput(1250), '12.50');
});

test('month and year bounds', () => {
  assert.equal(monthStart('2028-02-17'), '2028-02-01');
  assert.equal(monthEnd('2028-02-17'), '2028-02-29');
  assert.equal(monthEnd('2027-12-05'), '2027-12-31');
  assert.equal(yearStart('2027-06-30'), '2027-01-01');
});

test('addMonths clamps and crosses years', () => {
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2027-11-30', 3), '2028-02-29');
  assert.equal(addMonths('2027-03-31', -1), '2027-02-28');
});

test('fmtDay, fmtMonth and fmtRelative', () => {
  assert.equal(fmtDay('2026-12-16', '2026-01-01'), 'Wed 16 Dec');
  assert.equal(fmtDay('2025-12-16', '2026-01-01'), '16 Dec 2025');
  assert.equal(fmtMonth('2027-03-01'), 'Mar 2027');
  const today = '2026-12-16';
  assert.equal(fmtRelative('2026-12-16', today), 'today');
  assert.equal(fmtRelative('2026-12-17', today), 'tomorrow');
  assert.equal(fmtRelative('2026-12-15', today), 'yesterday');
  assert.equal(fmtRelative('2026-12-26', today), 'in 10 days');
  assert.equal(fmtRelative('2026-12-06', today), '10 days ago');
  assert.equal(fmtRelative('2027-03-16', today), 'in 3 months');
});
