import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { handleNotificationResponse } from './actions';

/*
 * Notification button presses ("Fuel", "Later") while the app is closed or in the
 * background run this task without opening the app. Must be imported from index.js.
 */
const TASK = 'keep-tabs-notification-action';

TaskManager.defineTask(TASK, async ({ data, error }) => {
  if (error || !data || !('actionIdentifier' in data)) return;
  await handleNotificationResponse(data);
});

Notifications.registerTaskAsync(TASK).catch(() => {});
