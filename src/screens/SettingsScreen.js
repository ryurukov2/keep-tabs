import { useEffect, useState } from 'react';
import { Alert, AppState, ScrollView, Text, View } from 'react-native';
import { hasAccess, listenerAvailable, openAccessSettings } from '../../modules/payment-listener';
import { fmtMoney } from '../money.js';
import { pathLabel } from '../tree.js';
import { handleNotification } from '../capture/capture';
import { backupSummary } from '../backup.js';
import { restoreAll } from '../repo';
import { exportBackup, exportCsv, pickBackup } from '../export';
import { useData } from '../state';
import { useNav } from '../nav';
import { Btn, Card, COLORS, Field, Pills, Row, Section, styles } from '../ui';

const RESULT_TEXT = {
  'not-a-payment': 'Not recognised as a payment (or it was money coming in / between your accounts).',
  duplicate: 'Already captured (same amount and shop within 2 minutes).',
  'ignored-app': 'Ignored: not from Revolut.',
};

export function SettingsScreen() {
  const { categories, settings, updateSettings, changed } = useData();
  const nav = useNav();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  const [access, setAccess] = useState(hasAccess());

  // re-check when coming back from the system settings screen
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setAccess(hasAccess()));
    return () => sub.remove();
  }, []);

  const test = async () => {
    const r = await handleNotification({ title, text, postedAt: Date.now() });
    changed();
    if (r.status === 'filed') {
      setResult(`Filed automatically: ${fmtMoney(r.payment.amountCents, r.payment.currency)} at ${r.payment.merchant} → ${pathLabel(categories, r.categoryId)}`);
    } else if (r.status === 'inbox') {
      setResult(`Captured ${fmtMoney(r.payment.amountCents, r.payment.currency)} at ${r.payment.merchant}. It's in the Inbox, and a notification asks for its category.`);
    } else setResult(RESULT_TEXT[r.status] ?? r.status);
  };

  const run = (fn) => () => fn().catch((e) => Alert.alert('Export failed', String(e?.message ?? e)));

  const restore = async () => {
    let backup;
    try {
      backup = await pickBackup();
    } catch (e) {
      return Alert.alert('Could not read the file', String(e?.message ?? e));
    }
    if (!backup) return;
    if (!backup.ok) return Alert.alert('Can’t restore this file', backup.error);
    Alert.alert('Replace all data?', `Everything on this phone is replaced by the backup (${backupSummary(backup.data)}). This can’t be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Replace',
        style: 'destructive',
        onPress: async () => {
          try {
            await restoreAll(backup.data);
            changed({ notes: true });
            Alert.alert('Restored', 'Photos from another phone may be missing; their notes are kept. Photo files on this phone are never deleted by a restore.');
          } catch (e) {
            Alert.alert('Restore failed', `Nothing was changed. ${String(e?.message ?? e)}`);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Settings</Text>

      <Section title="Currency" />
      <Pills
        value={settings.currency}
        onChange={(currency) => updateSettings({ currency })}
        options={['EUR', 'BGN', 'USD', 'GBP'].map((c) => ({ value: c, label: c }))}
      />
      <Text style={[styles.muted, { marginTop: 6 }]}>Used for new expenses. Captured payments keep their own currency.</Text>

      <Section title="Known shops" />
      <Pills
        value={settings.knownMerchant}
        onChange={(knownMerchant) => updateSettings({ knownMerchant })}
        options={[
          { value: 'auto', label: 'File automatically' },
          { value: 'suggest', label: 'Suggest, but ask' },
        ]}
      />
      <Text style={[styles.muted, { marginTop: 6 }]}>
        What happens when you've already picked a category for a shop before. Applies to shops you sort from now on.
      </Text>
      <Row left="🏪" title="Merchant rules" subtitle="Which shop goes where" right="›" onPress={() => nav.push({ name: 'rules' })} />
      <Row left="🔁" title="Recurring expenses" subtitle="Rent, subscriptions, insurance" right="›" onPress={() => nav.push({ name: 'recurring' })} />

      <Section title="Monthly summary" />
      <Pills
        value={settings.monthlySummary !== false}
        onChange={(monthlySummary) => updateSettings({ monthlySummary })}
        options={[
          { value: true, label: 'On' },
          { value: false, label: 'Off' },
        ]}
      />
      <Text style={[styles.muted, { marginTop: 6 }]}>
        A notification on the 1st at 9:00 with last month's total, top 3 spaces and the change from the month before.
      </Text>

      <Section title="Revolut capture" />
      <Card style={{ gap: 10 }}>
        <Row
          left={{ icon: access ? 'checkmark-circle' : 'notifications-off-outline', color: access ? COLORS.green : COLORS.amber }}
          title={access ? 'Capturing Revolut payments' : 'Notification access is off'}
          subtitle={
            access
              ? 'New payments land in the Inbox and ask for a category.'
              : listenerAvailable
                ? 'Allow Keep Tabs to read notifications so payments are captured automatically.'
                : 'Not available in this build.'
          }
        />
        {listenerAvailable && !access ? (
          <>
            <Btn label="Turn on notification access" icon="open-outline" color={COLORS.blue} onPress={openAccessSettings} />
            <Text style={styles.muted}>
              Find Keep Tabs in the list and switch it on. If Android says it's a restricted setting: Settings › Apps ›
              Keep Tabs › ⋮ (top right) › Allow restricted settings, then try again. Only Revolut notifications are read.
            </Text>
          </>
        ) : null}
      </Card>
      <Text style={[styles.muted, { marginTop: 14 }]}>Try it without a real payment: paste a notification's text.</Text>
      <Field label="Notification title" value={title} onChangeText={setTitle} placeholder="(often empty)" />
      <Field label="Notification text" value={text} onChangeText={setText} placeholder="e.g. Paid €12.40 at Shell EUR Balance: 88.10" />
      <Btn label="Test notification" color={COLORS.blue} disabled={!title && !text} onPress={test} />
      {result ? <Text style={styles.soft}>{result}</Text> : null}

      <Section title="Your data" />
      <View style={{ gap: 10 }}>
        <Btn label="Export expenses (CSV)" onPress={run(exportCsv)} />
        <Btn label="Back up everything (JSON)" onPress={run(exportBackup)} />
        <Btn label="Restore from backup" icon="cloud-download-outline" onPress={restore} />
      </View>
      <Text style={[styles.muted, { marginTop: 8 }]}>Everything is stored only on this phone. Keep a backup somewhere safe.</Text>
    </ScrollView>
  );
}
