/*
 * Turns a bank notification's text into a payment: { amountCents, currency, merchant }.
 * Pure function, no app state, so it can be tested and tuned with real notification texts.
 *
 * Revolut's wording varies by version and language setting, so instead of one exact template
 * this looks for an amount (symbol or ISO code, before or after the number) plus a merchant
 * ("at X", "to X", or the title when the amount is in the text), and skips money coming in
 * or moving between own accounts.
 */

const SYMBOL_TO_CODE = { '€': 'EUR', $: 'USD', '£': 'GBP', 'лв': 'BGN', '¥': 'JPY', '₺': 'TRY', 'zł': 'PLN' };
const CODES = ['EUR', 'USD', 'GBP', 'BGN', 'RON', 'PLN', 'CHF', 'CZK', 'HUF', 'SEK', 'NOK', 'DKK', 'TRY', 'JPY'];

const NUM = String.raw`\d{1,3}(?:[ ,. ]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const SYM = String.raw`€|\$|£|лв\.?|¥|₺|zł`;
const CODE = CODES.join('|');

// "€12.40", "-€12.40", "12,40 €", "EUR 12.40", "12.40 EUR", "12.40 лв."
const AMOUNT_RE = new RegExp(
  String.raw`(?:(${SYM})\s?(${NUM}))|(?:(${NUM})\s?(${SYM}))|(?:\b(${CODE})\s?(${NUM}))|(?:(${NUM})\s?(${CODE})\b)`,
  'i',
);

/** Money in / between own accounts / not a spend. Checked against title + text. */
const IGNORE_RE =
  /\b(top[- ]?up|topped up|money added|added to|received|refund(ed)?|cashback|exchanged|converted|moved to|transferred to your|from your|savings|vault|pocket|interest|salary|declined|failed|reverted|reversed|insufficient|request(ed)?)\b/i;

/** Words that often wrap the merchant and aren't part of its name. */
const MERCHANT_STOP = /\s*(?:\bwith\b.*|\bon\b \w+ \d.*|\busing\b.*|\bvia\b.*|[·•|].*|\.$)/i;

function toCents(num) {
  let s = num.replace(/[\s ]/g, '');
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  const decIdx = Math.max(lastComma, lastDot);
  // a separator followed by exactly 1-2 digits at the end is the decimal point
  if (decIdx > -1 && s.length - decIdx - 1 <= 2) {
    s = s.slice(0, decIdx).replace(/[.,]/g, '') + '.' + s.slice(decIdx + 1);
  } else {
    s = s.replace(/[.,]/g, '');
  }
  const value = Math.round(parseFloat(s) * 100);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function findAmount(text) {
  const m = AMOUNT_RE.exec(text);
  if (!m) return null;
  const [, s1, n1, n2, s2, c1, n3, n4, c2] = m;
  const num = n1 ?? n2 ?? n3 ?? n4;
  const sym = (s1 ?? s2)?.replace(/\.$/, '');
  const currency = sym ? SYMBOL_TO_CODE[sym] : (c1 ?? c2).toUpperCase();
  const amountCents = toCents(num);
  if (!amountCents) return null;
  return { amountCents, currency, index: m.index, length: m[0].length };
}

function cleanMerchant(name) {
  if (!name) return '';
  const cleaned = name
    .replace(MERCHANT_STOP, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '') // emoji
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'“]|["'”]$/g, '');
  return cleaned.length > 60 ? cleaned.slice(0, 60) : cleaned;
}

/** Merchant from "... at Shell", "... to Shell", "Shell: €12.40" or "Shell" as the title. */
function findMerchant(title, text, amount) {
  for (const s of [text, title]) {
    const m = /\b(?:at|to|in|from)\s+(.+?)(?:\s+(?:for|with|on|using|via)\b|[.!·•|,](?=\s|$)|$)/i.exec(s);
    if (m && !AMOUNT_RE.test(m[1])) return cleanMerchant(m[1]);
  }
  // "Shell: €12.40" / "Shell - €12.40"
  const before = text.slice(0, amount.index).replace(/(paid|spent|payment|purchase)\s*$/i, '');
  const m = /^\s*(.+?)\s*[:\-–]\s*$/.exec(before);
  if (m) return cleanMerchant(m[1]);
  // amount is in the text and the title is just the merchant
  if (title && !AMOUNT_RE.test(title) && !/revolut/i.test(title)) return cleanMerchant(title);
  return '';
}

/**
 * @param {{ title?: string, text?: string, bigText?: string }} n
 * @returns {{ amountCents: number, currency: string, merchant: string } | null}
 */
export function parsePayment(n) {
  // Revolut appends the balance after the merchant: "Paid €12.40 at Shell 💳 EUR Balance: 88.10"
  const noBalance = (s) => (s ?? '').replace(/\s*(?:[A-Z]{3}\s+)?balance\b.*$/is, '').trim();
  const title = noBalance(n?.title);
  const text = noBalance(n?.bigText || n?.text);
  const all = `${title} ${text}`;
  if (IGNORE_RE.test(all)) return null;

  const amount = findAmount(text) ?? findAmount(title);
  if (!amount) return null;
  const source = findAmount(text) ? text : title;
  const merchant = findMerchant(title, source, amount) || 'Unknown merchant';
  return { amountCents: amount.amountCents, currency: amount.currency, merchant };
}

/** Package names of apps whose notifications are read. */
export const SOURCE_APPS = ['com.revolut.revolut'];
