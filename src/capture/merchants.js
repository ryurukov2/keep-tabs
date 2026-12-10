/*
 * Merchant memory: the same shop shows up with small variations ("LIDL 1234 SOFIA",
 * "Lidl Sofia"), so names are reduced to a stable key before looking up a rule.
 */

const NOISE = new Set([
  'ltd', 'llc', 'inc', 'gmbh', 'eood', 'ood', 'ad', 'sa', 'srl', 'bv', 'plc', 'co', 'store', 'shop',
  'www', 'com', 'bg', 'eu', 'payment', 'pos', 'card',
]);

/** "LIDL 1234 Sofia BG" -> "lidl sofia", "AMZN Mktp DE*2K4" -> "amzn mktp". */
export function merchantKey(name) {
  const words = String(name ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\*.*$/, '') // "AMZN Mktp DE*2K4" reference codes
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !NOISE.has(w) && !/\d/.test(w) && w.length > 1);
  return words.slice(0, 2).join(' ');
}

/**
 * What to do with a captured payment given the saved rules.
 * rules: Map/object merchant_key -> { category_id, mode: 'auto' | 'suggest' | 'ask' }
 * Returns { action: 'auto', categoryId } | { action: 'suggest', categoryId } | { action: 'ask' }.
 * A rule pointing at an archived space (`archived`: Set of ids) asks instead; the rule is kept,
 * so unarchiving the space brings it back.
 */
export function decide(rules, merchant, archived = new Set()) {
  const key = merchantKey(merchant);
  const rule = key ? (rules instanceof Map ? rules.get(key) : rules[key]) : null;
  if (!rule || rule.mode === 'ask' || archived.has(rule.category_id)) return { action: 'ask', key };
  return { action: rule.mode === 'auto' ? 'auto' : 'suggest', categoryId: rule.category_id, key };
}

/**
 * Ranks categories to offer as quick buttons for a payment: the merchant's own rule first,
 * then the most used categories. `usage` is [{ category_id, n }] sorted by n desc.
 * Archived spaces (`archived`: Set of ids) are never offered.
 */
export function suggestions(decision, usage, limit = 4, archived = new Set()) {
  const ids = [];
  if (decision.categoryId != null && !archived.has(decision.categoryId)) ids.push(decision.categoryId);
  for (const u of usage) {
    if (ids.length >= limit) break;
    if (u.category_id != null && !archived.has(u.category_id) && !ids.includes(u.category_id)) ids.push(u.category_id);
  }
  return ids;
}
