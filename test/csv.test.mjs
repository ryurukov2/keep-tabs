import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExpensesCsv, csvCell } from '../src/csv.js';

test('csvCell quotes and escapes', () => {
  assert.equal(csvCell(null), '');
  assert.equal(csvCell('Lidl'), 'Lidl');
  assert.equal(csvCell('a, b'), '"a, b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('two\r\nlines'), '"two\r\nlines"');
});

test('csvCell keeps formulas from running', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('+359 shop'), "'+359 shop");
  assert.equal(csvCell('@sum'), "'@sum");
  assert.equal(csvCell('-refund'), "'-refund");
  assert.equal(csvCell(-5), '-5');
  for (const evil of ['  =1+1', '\n=cmd', '＝SUM(A1)', '＋1', '－1', '＠x', '\t=1']) {
    assert.ok(csvCell(evil).replace(/^"/, '').startsWith("'"), evil);
  }
  assert.equal(csvCell(' Lidl'), ' Lidl');
});

test('buildExpensesCsv rows', () => {
  const categories = [
    { id: 1, parent_id: null, name: 'Car' },
    { id: 2, parent_id: 1, name: 'Fuel' },
  ];
  const expenses = [
    { date: '2026-12-01', amount_cents: 4550, currency: 'EUR', category_id: 2, merchant: 'OMV', note: null, source: 'revolut' },
    { date: '2026-12-02', amount_cents: 100, currency: 'EUR', category_id: null, merchant: '=cmd', note: 'a,b', source: 'manual' },
  ];
  assert.deepEqual(buildExpensesCsv({ categories, expenses }).split('\n'), [
    'date,amount,currency,category,merchant,note,source',
    '2026-12-01,45.50,EUR,Car › Fuel,OMV,,revolut',
    "2026-12-02,1.00,EUR,,'=cmd,\"a,b\",manual",
  ]);
});
