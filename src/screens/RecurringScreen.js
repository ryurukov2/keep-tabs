import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { fmtMoney } from '../money.js';
import { fmtDay } from '../dates.js';
import { repeatLabel } from '../notes.js';
import { pathLabel } from '../tree.js';
import { deleteRecurring, listRecurring } from '../repo';
import { useData } from '../state';
import { useNav } from '../nav';
import { Empty, Row, styles } from '../ui';

/** Recurring expenses: what repeats and when it's next added. Tap one to stop it. */
export function RecurringScreen() {
  const { categories, rev, changed } = useData();
  const nav = useNav();
  const [rules, setRules] = useState([]);

  useEffect(() => {
    listRecurring().then(setRules);
  }, [rev]);

  const name = (r) => r.merchant || r.note || (r.category_id ? pathLabel(categories, r.category_id) : 'Expense');

  const stop = (r) =>
    Alert.alert(`Stop ${name(r)}?`, 'It won’t be added again. Expenses already added are kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Stop',
        style: 'destructive',
        onPress: async () => {
          await deleteRecurring(r.id);
          changed();
        },
      },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable onPress={nav.back} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Recurring expenses</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.muted}>Added as normal expenses when they're due. Tap one to stop it.</Text>
        {rules.length ? (
          rules.map((r) => {
            const cat = categories.find((c) => c.id === r.category_id);
            return (
              <Row
                key={r.id}
                left={cat?.emoji || { icon: 'repeat-outline' }}
                leftColor={cat?.color}
                title={name(r)}
                subtitle={[repeatLabel(r.every_months), `next ${fmtDay(r.next_date)}`, r.category_id && (r.merchant || r.note) ? pathLabel(categories, r.category_id) : ''].filter(Boolean).join(' · ')}
                right={fmtMoney(r.amount_cents, r.currency)}
                onPress={() => stop(r)}
              />
            );
          })
        ) : (
          <Empty icon="repeat-outline" text="Nothing repeats yet. When adding an expense, set Repeats to Monthly or Yearly." />
        )}
      </ScrollView>
    </View>
  );
}
