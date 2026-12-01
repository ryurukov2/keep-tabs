import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { fileInboxItem } from './repo';
import { loadSettings } from './state';
import { ACTION_FILE, ACTION_LATER, clearInboxNotification } from './reminders';

/*
 * Handles notification responses from both the background task and the open app.
 * The same press can arrive through both, so each one is handled only once.
 */
const HANDLED_KEY = 'lastHandledNotificationResponse';
const inFlight = new Set();

/** Returns { inboxId } when the app should open that payment, true when handled, false otherwise. */
export async function handleNotificationResponse(response) {
  const action = response?.actionIdentifier;
  const n = response?.notification;
  const inboxId = n?.request?.content?.data?.inboxId;
  const id = `${n?.request?.identifier}|${n?.date}|${action}`;
  if (inFlight.has(id) || (await AsyncStorage.getItem(HANDLED_KEY)) === id) return false;
  inFlight.add(id);
  await AsyncStorage.setItem(HANDLED_KEY, id);

  if (inboxId == null) return action === Notifications.DEFAULT_ACTION_IDENTIFIER ? { noteId: n?.request?.content?.data?.noteId } : false;
  if (action?.startsWith(ACTION_FILE)) {
    const categoryId = Number(action.slice(ACTION_FILE.length));
    const { knownMerchant } = await loadSettings();
    await fileInboxItem(inboxId, categoryId, { remember: true, mode: knownMerchant });
    await clearInboxNotification(inboxId);
    return true;
  }
  if (action === ACTION_LATER) {
    await Notifications.dismissNotificationAsync(`inbox-${inboxId}`).catch(() => {});
    return true;
  }
  return { inboxId }; // tapped the notification itself: open the app at this payment
}
