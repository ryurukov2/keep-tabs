import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { fileInboxItem } from './repo';
import { loadSettings } from './state';
import { clearInboxNotification } from './reminders';
import { normalizeResponse, parseAction } from './notificationPayload.js';

/*
 * Handles notification responses from both the background task and the open app.
 * The same press can arrive through both, so each one is handled only once.
 */
const HANDLED_KEY = 'lastHandledNotificationResponse';
const inFlight = new Set();

/** Returns { inboxId } when the app should open that payment, true when handled, false otherwise. */
export async function handleNotificationResponse(raw) {
  const r = normalizeResponse(raw);
  if (!r) {
    console.warn('[keep-tabs] notification response without action', JSON.stringify(raw)?.slice(0, 300));
    return false;
  }
  if (inFlight.has(r.key) || (await AsyncStorage.getItem(HANDLED_KEY)) === r.key) return false;
  inFlight.add(r.key);
  const act = parseAction(r.action, Notifications.DEFAULT_ACTION_IDENTIFIER);
  const inboxId = r.data.inboxId;
  if (__DEV__) console.warn('[keep-tabs] notification action', r.action, 'inbox', inboxId);
  try {
    let result;
    if (inboxId == null) {
      if (act.type !== 'open') result = false;
      else result = r.data.summary ? { summary: true } : { noteId: r.data.noteId };
    } else if (act.type === 'file') {
      const { knownMerchant } = await loadSettings();
      await fileInboxItem(inboxId, act.categoryId, { remember: true, mode: knownMerchant });
      await clearInboxNotification(inboxId);
      result = true;
    } else if (act.type === 'later') {
      await Notifications.dismissNotificationAsync(r.identifier ?? `inbox-${inboxId}`).catch(() => {});
      result = true;
    } else result = { inboxId }; // tapped the notification itself: open the app at this payment
    await AsyncStorage.setItem(HANDLED_KEY, r.key);
    return result;
  } catch (e) {
    console.warn('[keep-tabs] notification action failed', r.action, e?.message ?? String(e));
    return false;
  } finally {
    inFlight.delete(r.key);
  }
}
