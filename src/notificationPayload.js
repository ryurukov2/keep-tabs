/*
 * Notification responses arrive in two shapes. The open app gets them mapped by expo-notifications
 * (content.data is an object). The Android background task gets the raw native bundle, where a local
 * notification's data is only a JSON string in content.dataString. Both become { action, key, data }.
 */

/** Returns { action, identifier, key, data } or null when this isn't a notification response. */
export function normalizeResponse(raw) {
  const r = raw && typeof raw === 'object' && !('actionIdentifier' in raw) && raw.data?.actionIdentifier ? raw.data : raw;
  const action = r?.actionIdentifier ?? r?.actionId;
  if (typeof action !== 'string' || !action) return null;
  const n = r.notification ?? {};
  const content = n.request?.content ?? n.content ?? {};
  let data = content.data;
  if ((data == null || typeof data !== 'object') && typeof content.dataString === 'string') {
    try {
      data = JSON.parse(content.dataString);
    } catch {
      data = null;
    }
  }
  const identifier = n.request?.identifier ?? n.identifier ?? null;
  return { action, identifier, key: `${identifier}|${action}`, data: data && typeof data === 'object' ? data : {} };
}

export const ACTION_FILE = 'file:'; // + category id
export const ACTION_LATER = 'later';

/** "file:12" -> { type: 'file', categoryId: 12 }; "later" -> { type: 'later' }. */
export function parseAction(action, defaultAction = 'expo.modules.notifications.actions.DEFAULT') {
  if (action === defaultAction) return { type: 'open' };
  const m = new RegExp(`^${ACTION_FILE}(\\d+)$`).exec(action ?? '');
  if (m) return { type: 'file', categoryId: Number(m[1]) };
  if (action === ACTION_LATER) return { type: 'later' };
  return { type: 'unknown' };
}
