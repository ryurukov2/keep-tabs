import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { handleNotificationResponse } from './actions';

/*
 * Notification button presses ("Fuel", "Later") while the app is closed or in the
 * background run this task without opening the app. Must be imported from index.js.
 */
const TASK = 'keep-tabs-notification-action';

TaskManager.defineTask(TASK, async ({ data, error }) => {
  if (error) console.warn('[keep-tabs] notification task error', error?.message ?? String(error));
  if (!data) return;
  // Android passes the raw response here: content.dataString instead of content.data (see notificationPayload.js)
  await handleNotificationResponse(data);
});

Notifications.registerTaskAsync(TASK).catch((e) => console.warn('[keep-tabs] registerTaskAsync failed', e?.message ?? String(e)));
