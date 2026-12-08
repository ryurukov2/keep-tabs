/*
 * Checklist items inside a note, stored as a JSON array of { text, done } in notes.checklist.
 * Pure helpers: every change returns a new list.
 */

/** JSON text (or an array) -> clean list of { text, done }. Anything damaged becomes []. */
export function parseChecklist(json) {
  let list = json;
  if (typeof json === 'string') {
    try {
      list = JSON.parse(json || '[]');
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((i) => i && typeof i === 'object' && typeof i.text === 'string' && i.text.trim())
    .map((i) => ({ text: i.text.trim(), done: !!i.done }));
}

export function serializeChecklist(list) {
  return JSON.stringify(parseChecklist(list));
}

export function addItem(list, text) {
  const t = String(text ?? '').trim();
  return t ? [...list, { text: t, done: false }] : list;
}

export function toggleItem(list, index) {
  return list.map((i, k) => (k === index ? { ...i, done: !i.done } : i));
}

export function removeItem(list, index) {
  return list.filter((_, k) => k !== index);
}

/** Moves item `index` up (-1) or down (+1); out of range does nothing. */
export function moveItem(list, index, delta) {
  const to = index + delta;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** { done, total } for a list or its JSON. */
export function checklistProgress(listOrJson) {
  const list = parseChecklist(listOrJson);
  return { done: list.filter((i) => i.done).length, total: list.length };
}

/** "3/7", or '' when the note has no checklist. */
export function progressLabel(listOrJson) {
  const { done, total } = checklistProgress(listOrJson);
  return total ? `${done}/${total}` : '';
}
