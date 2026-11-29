import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePayment } from '../src/capture/parse.js';

const cases = [
  [{ title: 'Paid €12.40 at Shell', text: '' }, { amountCents: 1240, currency: 'EUR', merchant: 'Shell' }],
  [{ title: 'Shell', text: '€12.40 paid with card ··1234' }, { amountCents: 1240, currency: 'EUR', merchant: 'Shell' }],
  [{ title: 'Revolut', text: 'You spent 8,50 € at Lidl Sofia' }, { amountCents: 850, currency: 'EUR', merchant: 'Lidl Sofia' }],
  [{ title: 'Payment', text: 'EUR 1,234.56 at IKEA.' }, { amountCents: 123456, currency: 'EUR', merchant: 'IKEA' }],
  [{ title: '🍔 McDonald\'s', text: '-€6.90' }, { amountCents: 690, currency: 'EUR', merchant: "McDonald's" }],
  [{ title: 'Amazon: £23.99', text: '' }, { amountCents: 2399, currency: 'GBP', merchant: 'Amazon' }],
  [{ title: 'Paid 45.00 BGN at OMV', text: '' }, { amountCents: 4500, currency: 'BGN', merchant: 'OMV' }],
  // real Revolut format: emoji, amount, merchant, card emoji, balance
  [{ title: '', text: '⛽ Paid €12.40 at Shell 💳 EUR Balance: 100.00' }, { amountCents: 1240, currency: 'EUR', merchant: 'Shell' }],
  [{ title: '🛒 Paid €3.99 at Amazon.de 💳 EUR Balance: 1,234.56', text: '' }, { amountCents: 399, currency: 'EUR', merchant: 'Amazon.de' }],
  [{ title: 'Revolut', text: 'Paid €1,250.00 at IKEA Sofia\nEUR Balance: 5.00' }, { amountCents: 125000, currency: 'EUR', merchant: 'IKEA Sofia' }],
];

for (const [input, expected] of cases) {
  test(`parses ${JSON.stringify(input)}`, () => assert.deepEqual(parsePayment(input), expected));
}

test('ignores money coming in and own transfers', () => {
  for (const title of ['Money added', '€50 received from John', 'Refund of €12.40 from Shell', 'Top-up of €100', '€20 moved to Savings', 'Payment declined at Shell']) {
    assert.equal(parsePayment({ title, text: '' }), null, title);
  }
});

test('no amount means no payment', () => {
  assert.equal(parsePayment({ title: 'Your card is ready', text: 'Track delivery in the app' }), null);
});
