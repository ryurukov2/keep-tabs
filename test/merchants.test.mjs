import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, merchantKey, suggestions } from '../src/capture/merchants.js';

test('merchantKey strips noise', () => {
  assert.equal(merchantKey('LIDL 1234 Sofia BG'), 'lidl sofia');
  assert.equal(merchantKey('Lidl Sofia'), 'lidl sofia');
  assert.equal(merchantKey('AMZN Mktp DE*2K4'), 'amzn mktp');
  assert.equal(merchantKey('Shell EOOD'), 'shell');
  assert.equal(merchantKey(''), '');
});

test('decide follows rule mode', () => {
  const rules = new Map([['shell', { category_id: 3, mode: 'auto' }], ['amazon', { category_id: 9, mode: 'ask' }], ['lidl', { category_id: 4, mode: 'suggest' }]]);
  assert.deepEqual(decide(rules, 'SHELL 0042'), { action: 'auto', categoryId: 3, key: 'shell' });
  assert.equal(decide(rules, 'Amazon').action, 'ask');
  assert.equal(decide(rules, 'Lidl').action, 'suggest');
  assert.equal(decide(rules, 'New Shop').action, 'ask');
});

test('suggestions put the rule first and skip duplicates', () => {
  const usage = [{ category_id: 5, n: 10 }, { category_id: 3, n: 8 }, { category_id: 7, n: 2 }, { category_id: 8, n: 1 }];
  assert.deepEqual(suggestions({ categoryId: 3 }, usage), [3, 5, 7, 8]);
  assert.deepEqual(suggestions({}, usage, 2), [5, 3]);
});

test('archived spaces are skipped', () => {
  const rules = new Map([['shell', { category_id: 3, mode: 'auto' }], ['lidl', { category_id: 4, mode: 'suggest' }]]);
  const archived = new Set([3, 4]);
  assert.deepEqual(decide(rules, 'Shell', archived), { action: 'ask', key: 'shell' });
  assert.equal(decide(rules, 'Lidl', archived).action, 'ask');
  assert.equal(rules.get('shell').category_id, 3);
  const usage = [{ category_id: 3, n: 9 }, { category_id: 5, n: 4 }, { category_id: 7, n: 2 }];
  assert.deepEqual(suggestions({ categoryId: 4 }, usage, 3, archived), [5, 7]);
});
