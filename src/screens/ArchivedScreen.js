import { ScrollView, Text, View } from 'react-native';
import { fmtMoney } from '../money.js';
import { pathLabel } from '../tree.js';
import { setCategoryArchived } from '../repo';
import { useData } from '../state';
import { useNav } from '../nav';
import { Btn, Card, Empty, IconBtn, Row, styles, Tile } from '../ui';

/** Archived spaces: still counted in totals and search; open one or bring it back. */
export function ArchivedScreen() {
  const { categories, totals, settings, changed } = useData();
  const nav = useNav();
  const archived = categories.filter((c) => c.archived);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <IconBtn name="chevron-back" onPress={nav.back} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: 4 }]}>
        <Text style={styles.title}>Archived spaces</Text>
        <Text style={[styles.muted, { marginBottom: 14 }]}>Hidden from Home and pickers. Their expenses still count in totals and show in search.</Text>
        {archived.length ? (
          <Card style={{ paddingVertical: 4, paddingHorizontal: 6 }}>
            {archived.map((c) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Row
                    left={<Tile emoji={c.emoji} color={c.color} size={34} />}
                    title={c.name}
                    subtitle={[c.parent_id ? `in ${pathLabel(categories, c.parent_id)}` : '', `${fmtMoney(totals?.all.get(c.id) ?? 0, settings.currency)} all time`].filter(Boolean).join(' · ')}
                    onPress={() => nav.openCategory(c.id)}
                  />
                </View>
                <Btn
                  small
                  label="Unarchive"
                  onPress={async () => {
                    await setCategoryArchived(c.id, false);
                    changed();
                  }}
                />
              </View>
            ))}
          </Card>
        ) : (
          <Empty icon="archive-outline" text="No archived spaces. Archive one from its ⋯ menu." />
        )}
      </ScrollView>
    </View>
  );
}
