import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { fmtMoney } from './money.js';
import { fmtDay, monthEnd, toKey, todayKey } from './dates.js';
import { reminderDates } from './notes.js';
import { archivedIds, pathLabel } from './tree.js';
import { listCategories, listNotes, rangeTotals } from './repo';
import { nextSummaryAt, summaryMonths, summaryText, topSpaces } from './summary.js';

/*
 * Two kinds of notifications:
 *  - dated-note reminders ("Octavia insurance expires in 14 days"), planned as single alarms
 *  - captured payments asking for a category, with up to 3 quick-pick buttons
 *
 * Button presses are handled without opening the app by src/backgroundTask.js.
 */

const REMINDER_CHANNEL = 'reminders';
const CAPTURE_CHANNEL = 'payments-v2'; // v2: HIGH importance (a channel's importance can't change once created)
const REMIND_HOUR = 9;
const MAX_REMINDERS = 60; // Android limits pending alarms per app; plenty for notes

export const ACTION_FILE = 'file:'; // + category id
export const ACTION_LATER = 'later';

export async function setupNotifications() {
  if (Platform.OS === 'web') return;
  await Notifications.requestPermissionsAsync();
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.setNotificationChannelAsync(CAPTURE_CHANNEL, {
      name: 'Payments to sort',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** Cancels and re-plans all dated-note reminders. Called after any note change and on start. */
export async function rescheduleNoteReminders() {
  if (Platform.OS === 'web') return;
  const pending = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(
    pending
      .filter((n) => n.identifier.startsWith('note-'))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {})),
  );

  const [notes, cats] = await Promise.all([listNotes(), listCategories()]);
  const today = todayKey();
  const nowMs = Date.now();
  const plans = [];
  for (const note of notes) {
    for (const r of reminderDates(note, today)) {
      const [y, m, d] = r.date.split('-').map(Number);
      const at = new Date(y, m - 1, d, REMIND_HOUR).getTime();
      if (at > nowMs + 5_000) plans.push({ note, ...r, at });
    }
  }
  plans.sort((a, b) => a.at - b.at);

  for (const p of plans.slice(0, MAX_REMINDERS)) {
    const where = p.note.category_id ? pathLabel(cats, p.note.category_id) : '';
    const when = p.daysBefore === 0 ? 'today' : p.daysBefore === 1 ? 'tomorrow' : `in ${p.daysBefore} days`;
    await Notifications.scheduleNotificationAsync({
      identifier: `note-${p.note.id}-${p.date}`,
      content: {
        title: `${p.note.title}: ${when}`,
        body: [where, `Due ${fmtDay(p.due)}`].filter(Boolean).join(' · '),
        data: { noteId: p.note.id, categoryId: p.note.category_id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: REMINDER_CHANNEL },
    });
  }
}

const SUMMARY_ID = 'monthly-summary';

/**
 * Plans the next monthly summary (1st of the month, 9:00) with last month's numbers as they
 * are now. Re-planned on app open and after changes, so the text stays current; expenses
 * added after the app was last used aren't in it.
 */
export async function rescheduleMonthlySummary(getSettings) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(SUMMARY_ID).catch(() => {});
  if ((await getSettings()).monthlySummary === false) return;
  const at = nextSummaryAt(new Date());
  const { month, prev } = summaryMonths(toKey(at));
  const [cur, before] = await Promise.all([rangeTotals(month, monthEnd(month)), rangeTotals(prev, monthEnd(prev))]);
  const { title, body } = summaryText({
    month,
    total: cur.total,
    prevTotal: before.total,
    spaces: topSpaces(cur.categories, cur.rolled, 3),
    currency: (await getSettings()).currency,
  });
  // read again right before scheduling, so switching it off meanwhile always wins
  if ((await getSettings()).monthlySummary === false) return;
  await Notifications.scheduleNotificationAsync({
    identifier: SUMMARY_ID,
    content: { title, body, data: { summary: true } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at.getTime(), channelId: REMINDER_CHANNEL },
  });
}

/**
 * "€12.40 at Shell: which category?" with quick-pick buttons. Each payment gets its own
 * button set (a notification category), since the suggested categories differ per merchant.
 */
export async function notifyNeedsCategory(inboxId, payment, categoryIds) {
  if (Platform.OS === 'web') return;
  const cats = await listCategories();
  const byId = new Map(cats.map((c) => [c.id, c]));
  const archived = archivedIds(cats);
  // Android shows at most 3 buttons: two categories + "Later"
  const buttons = categoryIds
    .filter((id) => !archived.has(id)) // backstop: archived spaces are never offered
    .slice(0, 2)
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((c) => ({
      identifier: `${ACTION_FILE}${c.id}`,
      // sub-categories show their parent so "BMW" reads as "BMW · Car"
      buttonTitle: [`${c.emoji} ${c.name}`.trim(), byId.get(c.parent_id)?.name].filter(Boolean).join(' · '),
      options: { opensAppToForeground: false },
    }));
  buttons.push({ identifier: ACTION_LATER, buttonTitle: 'Later', options: { opensAppToForeground: false } });
  const categoryIdentifier = `pick-${inboxId}`;
  await Notifications.setNotificationCategoryAsync(categoryIdentifier, buttons);
  await Notifications.scheduleNotificationAsync({
    identifier: `inbox-${inboxId}`,
    content: {
      title: `${fmtMoney(payment.amountCents, payment.currency)} at ${payment.merchant}`,
      body: buttons.length > 1 ? 'Which category? Tap to pick another.' : 'Tap to pick a category.',
      categoryIdentifier,
      data: { inboxId },
    },
    trigger: Platform.OS === 'android' ? { channelId: CAPTURE_CHANNEL } : null,
  });
}

/** Quiet confirmation for payments filed automatically by a merchant rule. */
export async function notifyFiled(payment, categoryId) {
  if (Platform.OS === 'web') return;
  const cats = await listCategories();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${fmtMoney(payment.amountCents, payment.currency)} at ${payment.merchant}`,
      body: `Filed under ${pathLabel(cats, categoryId)}`,
    },
    trigger: Platform.OS === 'android' ? { channelId: CAPTURE_CHANNEL } : null,
  });
}

/** Removes a payment's notification and its button set once it's been sorted. */
export async function clearInboxNotification(inboxId) {
  if (Platform.OS === 'web') return;
  await Notifications.dismissNotificationAsync(`inbox-${inboxId}`).catch(() => {});
  await Notifications.deleteNotificationCategoryAsync(`pick-${inboxId}`).catch(() => {});
}
