import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { addItem, moveItem, progressLabel, removeItem, toggleItem } from '../checklist.js';
import { COLORS, Icon, styles, tap } from '../ui';

/** Checklist items inside a note: tick, add, move up/down, delete. Controlled by `items`. */
export function Checklist({ items, onChange }) {
  const [text, setText] = useState('');
  const add = () => {
    if (!text.trim()) return;
    onChange(addItem(items, text));
    setText('');
  };
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[styles.label, { flex: 1 }]}>Checklist</Text>
        {items.length ? <Text style={styles.muted}>{progressLabel(items)} done</Text> : null}
      </View>
      {items.map((item, i) => (
        <View key={`${i}-${item.text}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
          <Pressable
            hitSlop={8}
            onPress={() => {
              tap();
              onChange(toggleItem(items, i));
            }}
          >
            <Icon name={item.done ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={item.done ? COLORS.green : COLORS.label} />
          </Pressable>
          <Text style={[styles.rowTitle, { flex: 1 }, item.done && { textDecorationLine: 'line-through', color: COLORS.muted }]}>{item.text}</Text>
          {i > 0 ? (
            <Pressable hitSlop={6} onPress={() => onChange(moveItem(items, i, -1))}>
              <Icon name="chevron-up" size={18} color={COLORS.muted} />
            </Pressable>
          ) : null}
          <Pressable hitSlop={6} onPress={() => onChange(removeItem(items, i))}>
            <Icon name="close" size={18} color={COLORS.muted} />
          </Pressable>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="add" size={24} color={COLORS.label} />
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          blurOnSubmit={false}
          returnKeyType="done"
          placeholder="Add an item"
          placeholderTextColor={COLORS.muted}
          style={[styles.input, { flex: 1 }]}
        />
      </View>
    </View>
  );
}
