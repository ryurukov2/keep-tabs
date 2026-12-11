/*
 * Pure helpers for the category tree (no database access, so they're easy to test).
 * A category row is { id, parent_id, name, emoji, color, sort }.
 */

/** Ids of archived categories and everything inside them (hidden from Home and pickers). */
export function archivedIds(categories) {
  const out = new Set();
  for (const c of categories) {
    if (!c.archived) continue;
    out.add(c.id);
    for (const d of descendantIds(categories, c.id)) out.add(d);
  }
  return out;
}

/** Map of parent id (null for top level) -> sorted children. */
export function childrenMap(categories) {
  const map = new Map();
  for (const c of categories) {
    const key = c.parent_id ?? null;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(c);
  }
  for (const list of map.values()) list.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  return map;
}

/** All ids below `id` (not including it). */
export function descendantIds(categories, id) {
  const kids = childrenMap(categories);
  const out = [];
  const stack = [...(kids.get(id) ?? [])];
  while (stack.length) {
    const c = stack.pop();
    out.push(c.id);
    stack.push(...(kids.get(c.id) ?? []));
  }
  return out;
}

/** Root-to-node list of categories, e.g. [Car, Golf 6, Fuel]. */
export function pathOf(categories, id) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const path = [];
  let cur = byId.get(id);
  const seen = new Set();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    path.unshift(cur);
    cur = cur.parent_id == null ? null : byId.get(cur.parent_id);
  }
  return path;
}

/** "Car › Golf 6 › Fuel" */
export function pathLabel(categories, id, sep = ' › ') {
  const path = pathOf(categories, id);
  return path.length ? path.map((c) => c.name).join(sep) : 'Uncategorised';
}

/**
 * Whether `id` can be moved under `newParentId` (null = top level).
 * Not allowed under itself or one of its own descendants.
 */
export function canMove(categories, id, newParentId) {
  if (newParentId == null) return true;
  if (newParentId === id) return false;
  return !descendantIds(categories, id).includes(newParentId);
}

/**
 * Rolls own totals up the tree: result[id] = own[id] + sum of all descendants.
 * `own` is a map/object of category id -> cents.
 */
export function rollUp(categories, own) {
  const get = (id) => (own instanceof Map ? own.get(id) : own[id]) ?? 0;
  const kids = childrenMap(categories);
  const total = new Map();
  const visit = (id, seen) => {
    if (total.has(id)) return total.get(id);
    if (seen.has(id)) return 0; // guards against a corrupt cycle
    seen.add(id);
    let sum = get(id);
    for (const c of kids.get(id) ?? []) sum += visit(c.id, seen);
    total.set(id, sum);
    return sum;
  };
  for (const c of categories) visit(c.id, new Set());
  return total;
}

/**
 * Flattens the tree depth-first for pickers: [{ category, depth, label }].
 * `label` is the full path so search can match "golf fuel".
 */
export function flatten(categories) {
  const kids = childrenMap(categories);
  const out = [];
  const walk = (parentId, depth, prefix) => {
    for (const c of kids.get(parentId) ?? []) {
      const label = prefix ? `${prefix} › ${c.name}` : c.name;
      out.push({ category: c, depth, label });
      walk(c.id, depth + 1, label);
    }
  };
  walk(null, 0, '');
  return out;
}
