/*
 * Money helpers. Amounts are integer cents everywhere; only the UI deals with text.
 */

const SYMBOLS = { EUR: '€', USD: '$', GBP: '£', BGN: 'лв' };

/** 1234 -> "€12.34", -50 -> "-€0.50". Unknown currencies show their code. */
export function fmtMoney(cents, currency = 'EUR') {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const text = `${whole}.${String(abs % 100).padStart(2, '0')}`;
  const symbol = SYMBOLS[currency];
  if (!symbol) return `${sign}${text} ${currency}`;
  return currency === 'BGN' ? `${sign}${text} ${symbol}` : `${sign}${symbol}${text}`;
}

/** Short form for tight spaces: €1.2k, €340, €12.50. */
export function fmtMoneyShort(cents, currency = 'EUR') {
  const abs = Math.abs(cents) / 100;
  if (abs >= 10000) return fmtMoney(0, currency).replace('0.00', `${Math.round(abs / 1000)}k`);
  if (abs >= 1000) return fmtMoney(0, currency).replace('0.00', `${(abs / 1000).toFixed(1)}k`);
  if (abs >= 100) return fmtMoney(Math.round(cents / 100) * 100, currency).replace('.00', '');
  return fmtMoney(cents, currency);
}

/**
 * Parses what a person types: "12", "12.5", "12,50", "1 234,56", "1,234.56".
 * Returns cents, or null when it isn't a positive amount.
 */
export function parseAmount(text) {
  if (text == null) return null;
  let s = String(text).trim().replace(/[\s€$£]/g, '').replace(/лв\.?$/i, '');
  if (!s) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    // the later one is the decimal separator, the other groups thousands
    const dec = lastComma > lastDot ? ',' : '.';
    s = s.replace(dec === ',' ? /\./g : /,/g, '').replace(dec, '.');
  } else if (lastComma > -1) {
    // "1,234" (three digits after) is thousands; "12,5" / "12,50" is decimal
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3}){2,}$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(parseFloat(s) * 100);
  return cents > 0 ? cents : null;
}

/** Cents -> text for an input field: 1250 -> "12.50". */
export function centsToInput(cents) {
  if (cents == null) return '';
  return (cents / 100).toFixed(2);
}
