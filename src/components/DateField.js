import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, Text, View } from 'react-native';
import { addDays, addMonths, fmtDay, parseKey, toKey, todayKey } from '../dates.js';
import { Btn, COLORS, styles } from '../ui';

/** A day picker: shows the chosen day, opens the system calendar, plus quick buttons. */
export function DateField({ label, value, onChange, quick = 'past', clearable }) {
  const open = () => {
    if (Platform.OS !== 'android') return;
    DateTimePickerAndroid.open({
      value: value ? parseKey(value) : new Date(),
      mode: 'date',
      onChange: (event, date) => event.type === 'set' && date && onChange(toKey(date)),
    });
  };
  const today = todayKey();
  const shortcuts =
    quick === 'past'
      ? [
          ['Today', today],
          ['Yesterday', addDays(today, -1)],
        ]
      : [
          ['+1 month', addMonths(value ?? today, 1)],
          ['+1 year', addMonths(value ?? today, 12)],
        ];
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Pressable onPress={open} style={[styles.input, { flex: 1 }]}>
          <Text style={{ color: value ? COLORS.text : COLORS.muted, fontSize: 16 }}>{value ? fmtDay(value) : 'Pick a date'}</Text>
        </Pressable>
        {shortcuts.map(([text, key]) => (
          <Btn key={text} small label={text} onPress={() => onChange(key)} />
        ))}
        {clearable && value ? <Btn small label="✕" onPress={() => onChange(null)} /> : null}
      </View>
    </View>
  );
}
