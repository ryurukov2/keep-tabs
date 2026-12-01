import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { fmtMoney } from '../money.js';
import { decide, suggestions } from '../capture/merchants.js';
import { pathLabel } from '../tree.js';
import { categoryUsage, fileInboxItem, ignoreInboxItem, listInbox, merchantRulesMap } from '../repo';
import { clearInboxNotification } from '../reminders';
import { useData } from '../state';
import { useNav } from '../nav';
import { CategoryPicker } from '../components/CategoryPicker';
import { Btn, Card, COLORS, Empty, Section, styles, tint } from '../ui';

/**
 * Captured payments waiting for a category. Picking one files the expense and remembers
 * the merchant, so the next payment there is sorted automatically.
 */
export function InboxScreen({ focusId }) {
  const { categories, settings, rev, changed } = useData();
  const nav = useNav();
  const [items, setItems] = useState([]);
  const [picks, setPicks] = useState({});
  const [picking, setPicking] = useState(null);

  useEffect(() => {
    (async () => {
      const [list, rules, usage] = await Promise.all([listInbox(), merchantRulesMap(), categoryUsage()]);
      if (focusId) list.sort((a, b) => (a.id === focusId ? -1 : b.id === focusId ? 1 : 0));
      setItems(list);
      setPicks(Object.fromEntries(list.map((i) => [i.id, suggestions(decide(rules, i.merchant), usage, 3)])));
    })();
  }, [rev, focusId]);

  const file = async (item, categoryId) => {
    await fileInboxItem(item.id, categoryId, { remember: true, mode: settings.knownMerchant });
    await clearInboxNotification(item.id);
    changed();
  };
  const ignore = async (item) => {
    await ignoreInboxItem(item.id);
    await clearInboxNotification(item.id);
    changed();
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Inbox</Text>
      <Text style={[styles.muted, { marginTop: 4 }]}>
        Payments captured from Revolut. Pick a category once per shop; after that it's sorted for you.
      </Text>

      {items.length ? (
        items.map((item) => (
          <Card key={item.id} style={{ marginTop: 12, gap: 10, borderColor: item.id === focusId ? COLORS.accent : COLORS.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text style={[styles.rowTitle, { flex: 1, fontWeight: '700' }]} numberOfLines={1}>
                {item.merchant}
              </Text>
              <Text style={[styles.rowRight, { fontSize: 18 }]}>{fmtMoney(item.amount_cents, item.currency)}</Text>
            </View>
            <Text style={styles.muted}>{new Date(item.posted_at).toLocaleString()}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(picks[item.id] ?? []).map((cid) => (
                <Btn key={cid} small color={COLORS.raised} label={pathLabel(categories, cid)} onPress={() => file(item, cid)} />
              ))}
              <Btn small label="Other…" onPress={() => setPicking(item)} />
              <Btn small label="Not an expense" color={tint(COLORS.red)} textColor={COLORS.red} onPress={() => ignore(item)} />
            </View>
          </Card>
        ))
      ) : (
        <Empty icon="checkmark-done-outline" text="All sorted. New Revolut payments will show up here." />
      )}

      <Section title="Merchants" action="Rules" onAction={() => nav.push({ name: 'rules' })} />
      <Text style={styles.muted}>See and change which shops go to which category.</Text>

      <CategoryPicker
        visible={!!picking}
        title={picking ? `${fmtMoney(picking.amount_cents, picking.currency)} at ${picking.merchant}` : ''}
        onClose={() => setPicking(null)}
        onPick={async (cid) => {
          const item = picking;
          setPicking(null);
          if (cid != null) await file(item, cid);
        }}
      />
    </ScrollView>
  );
}
