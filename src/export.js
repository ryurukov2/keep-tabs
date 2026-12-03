import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { todayKey } from './dates.js';
import { pathLabel } from './tree.js';
import { parseBackup } from './backup.js';
import { allForExport } from './repo';

/*
 * Exports for spreadsheets (CSV of expenses) and a full JSON backup of everything.
 * Files are written to the cache folder and handed to the Android share sheet.
 * A backup can be picked again to restore it.
 */

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function buildExpensesCsv({ categories, expenses }) {
  const header = ['date', 'amount', 'currency', 'category', 'merchant', 'note', 'source'];
  const rows = expenses.map((e) => [
    e.date,
    (e.amount_cents / 100).toFixed(2),
    e.currency,
    e.category_id ? pathLabel(categories, e.category_id) : '',
    e.merchant,
    e.note,
    e.source,
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

async function share(name, content, mimeType) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

export async function exportCsv() {
  const data = await allForExport();
  await share(`keep-tabs-expenses-${todayKey()}.csv`, buildExpensesCsv(data), 'text/csv');
}

export async function exportBackup() {
  const data = await allForExport();
  const backup = { app: 'keep-tabs', version: 1, exportedAt: new Date().toISOString(), ...data };
  await share(`keep-tabs-backup-${todayKey()}.json`, JSON.stringify(backup, null, 1), 'application/json');
}

/**
 * Lets the user pick a backup file and checks it. Returns null if cancelled, otherwise
 * parseBackup's result ({ ok, data } or { ok: false, error }). Nothing is changed yet.
 */
export async function pickBackup() {
  // any type: file managers often label .json as plain text or a generic file
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  return parseBackup(await new File(res.assets[0].uri).text());
}
