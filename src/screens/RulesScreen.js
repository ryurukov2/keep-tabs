import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { pathLabel } from '../tree.js';
import { deleteMerchantRule, listMerchantRules, setMerchantRule } from '../repo';
import { useData } from '../state';
import { useNav } from '../nav';
import { CategoryPicker } from '../components/CategoryPicker';
import { Empty, Row, styles } from '../ui';

const MODE_LABEL = { auto: 'auto', suggest: 'suggest', ask: 'always ask' };
const NEXT_MODE = { auto: 'suggest', suggest: 'ask', ask: 'auto' };

/** Remembered shops: tap to change the category, long-press to change how it's handled. */
export function RulesScreen() {
  const { categories, rev, changed } = useData();
  const nav = useNav();
  const [rules, setRules] = useState([]);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    listMerchantRules().then(setRules);
  }, [rev]);

  const menu = (r) =>
    Alert.alert(r.merchant_key, `Currently: ${MODE_LABEL[r.mode]}`, [
      {
        text: `Switch to ${MODE_LABEL[NEXT_MODE[r.mode]]}`,
        onPress: async () => {
          await setMerchantRule(r.merchant_key, r.category_id, NEXT_MODE[r.mode]);
          changed();
        },
      },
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
        <Text style={styles.muted}>Tap to change the category. Long-press to switch auto / suggest / always ask, or forget the shop.</Text>
        {rules.length ? (
          rules.map((r) => (
            <Row
              key={r.merchant_key}
              left="🏪"
              title={r.merchant_key}
              subtitle={pathLabel(categories, r.category_id)}
              right={MODE_LABEL[r.mode]}
              onPress={() => setEditing(r)}
              onLongPress={() => menu(r)}
            />
          ))
        ) : (
          <Empty text="No shops remembered yet. They're added when you sort a captured payment." />
        )}
      </ScrollView>
      <CategoryPicker
        visible={!!editing}
        title={editing?.merchant_key}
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
