import { Pressable, Text, View } from 'react-native';
import { pathOf } from '../tree.js';
import { useData } from '../state';
import { COLORS, Icon, styles, Tile } from '../ui';

/** Form field showing the chosen category with its parents ("BMW · in Car"); tap to change. */
export function CategoryField({ label = 'Category', value, emptyLabel = 'No category', onPress }) {
  const { categories } = useData();
  const path = value != null ? pathOf(categories, value) : [];
  const cat = path[path.length - 1];
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={onPress} style={[styles.input, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }]}>
        {cat ? <Tile emoji={cat.emoji} color={cat.color} size={32} /> : <Tile icon="albums-outline" size={32} />}
        <View style={{ flex: 1 }}>
          <Text style={{ color: cat ? COLORS.text : COLORS.muted, fontSize: 16, fontWeight: '600' }}>{cat ? cat.name : emptyLabel}</Text>
          {path.length > 1 ? (
            <Text style={styles.muted} numberOfLines={1}>
              in {path.slice(0, -1).map((c) => c.name).join(' › ')}
            </Text>
          ) : null}
        </View>
        <Icon name="chevron-down" size={18} color={COLORS.muted} />
      </Pressable>
    </View>
  );
}
