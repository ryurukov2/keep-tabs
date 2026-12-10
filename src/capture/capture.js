import { addInboxItem, categoryUsage, fileInboxItem, listCategories, merchantRulesMap } from '../repo';
import { archivedIds } from '../tree.js';
import { decide, suggestions } from './merchants.js';
import { parsePayment, SOURCE_APPS } from './parse.js';
import { notifyFiled, notifyNeedsCategory } from '../reminders';

/*
 * Entry point for captured bank notifications. The source that delivers them (an Android
 * notification listener) is plugged in separately; anything that has { app, title, text }
 * can call handleNotification(), and "Settings → Test a notification" uses it directly.
 *
 * Flow: parse -> store in the inbox -> merchant rule?
 *   auto:    file it straight away and post a quiet "filed under X" notification
 *   suggest / ask: post "€12.40 at Shell: which category?" with quick-pick buttons
 */
export async function handleNotification({ app, title, text, bigText, postedAt }) {
  if (app && !SOURCE_APPS.includes(app)) return { status: 'ignored-app' };
  const payment = parsePayment({ title, text, bigText });
  if (!payment) return { status: 'not-a-payment' };

  const id = await addInboxItem({
    rawText: [title, bigText || text].filter(Boolean).join(' | '),
    amountCents: payment.amountCents,
    currency: payment.currency,
    merchant: payment.merchant,
    postedAt,
  });
  if (id == null) return { status: 'duplicate' };

  const archived = archivedIds(await listCategories());
  const decision = decide(await merchantRulesMap(), payment.merchant, archived);
  if (decision.action === 'auto') {
    await fileInboxItem(id, decision.categoryId, { remember: false });
    await notifyFiled(payment, decision.categoryId);
    return { status: 'filed', categoryId: decision.categoryId, payment };
  }

  const picks = suggestions(decision, await categoryUsage(), 3, archived);
  await notifyNeedsCategory(id, payment, picks);
  return { status: 'inbox', id, payment, picks };
}
