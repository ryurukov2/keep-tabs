import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { pathLabel } from '../tree.js';
import { deleteMerchantRule, listMerchantRules, setMerchantRule } from '../repo';
import { useData } from '../state';
import { useNav } from '../nav';
import { CategoryPicker } from '../components/CategoryPicker';
import { Chip, COLORS, Empty, SearchBar, styles, tap, Tile } from '../ui';

const MODE_LABEL = { auto: 'auto', suggest: 'suggest', ask: 'always ask' };
const NEXT_MODE = { auto: 'suggest', suggest: 'ask', ask: 'auto' };
const MODE_COLOR = { auto: COLORS.green, suggest: COLORS.amber, ask: COLORS.label };

/** Remembered shops: search, tap to change the category, tap the mode to switch it, long-press to forget. */
export function RulesScreen() {
  const { categories, rev, changed } = useData();
  const nav = useNav();
  const [rules, setRules] = useState([]);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    listMerchantRules().then(setRules);
  }, [rev]);

  // matches the shop or where it's filed ("lidl", "food")
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return rules.filter((r) => words.every((w) => `${r.merchant_key} ${pathLabel(categories, r.category_id)}`.toLowerCase().includes(w)));
  }, [rules, categories, q]);

  const switchMode = async (r) => {
    tap();
    await setMerchantRule(r.merchant_key, r.category_id, NEXT_MODE[r.mode] ?? 'auto');
    changed();
  };

  const menu = (r) =>
    Alert.alert(r.merchant_key, `Filed in ${pathLabel(categories, r.category_id)}`, [
      {
        text: 'Forget this shop',
        style: 'destructive',
        onPress: async () => {
          await deleteMerchantRule(r.merchant_key);
          changed();
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable onPress={nav.back} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Merchant rules</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {rules.length ? <SearchBar value={q} onChangeText={setQ} placeholder="Search shops or categories" /> : null}
        <Text style={[styles.muted, { marginVertical: 10 }]}>
          Tap a shop to change its category, tap auto / suggest / always ask to switch, hold to forget it.
        </Text>
        {shown.map((r) => {
          const cat = categories.find((c) => c.id === r.category_id);
          return (
            <Pressable
              key={r.merchant_key}
              onPress={() => setEditing(r)}
              onLongPress={() => menu(r)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: COLORS.cardHi }]}
            >
              <Tile emoji={cat?.emoji || '🏪'} color={cat?.color} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {r.merchant_key}
                </Text>
                <Text style={[styles.muted, { marginTop: 2 }]} numberOfLines={1}>
                  {pathLabel(categories, r.category_id)}
                </Text>
              </View>
              <Chip label={MODE_LABEL[r.mode] ?? r.mode} color={MODE_COLOR[r.mode]} onPress={() => switchMode(r)} />
            </Pressable>
          );
        })}
        {!rules.length ? <Empty text="No shops remembered yet. They're added when you sort a captured payment." /> : null}
        {rules.length && !shown.length ? <Empty text={`No shop matches “${q}”.`} /> : null}
      </ScrollView>
      <CategoryPicker
        visible={!!editing}
        title={editing?.merchant_key}
        selected={editing?.category_id}
        onClose={() => setEditing(null)}
        onPick={async (cid) => {
          if (cid != null) await setMerchantRule(editing.merchant_key, cid, editing.mode);
          setEditing(null);
          changed();
        }}
      />
    </View>
  );
}
