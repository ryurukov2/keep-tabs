import { Pressable, Text, View } from 'react-native';
import { fmtMoney } from '../money.js';
import { fmtDay, fmtRelative, todayKey } from '../dates.js';
import { nextDue, repeatLabel, urgency } from '../notes.js';
import { pathLabel } from '../tree.js';
import { progressLabel } from '../checklist.js';
import { parsePhotos, setNoteDone } from '../repo';
import { useData } from '../state';
import { COLORS, Icon, Row, styles, tap, Tile } from '../ui';

const NOTE_ICONS = { dated: 'calendar-outline', todo: 'checkbox-outline', wish: 'bag-outline', plain: 'document-text-outline' };
const NOTE_COLORS = { dated: '#6d7cff', todo: '#22c55e', wish: '#ec4899', plain: '#a1a1aa' };

const URGENCY_COLOR = { overdue: COLORS.red, soon: COLORS.amber, later: '#6d7cff' };

export function ExpenseRow({ expense: e, onPress, showCategory = true }) {
  const { categories } = useData();
  const cat = categories.find((c) => c.id === e.category_id);
  const what = [e.merchant, e.note].filter(Boolean).join(' · ');
  const where = showCategory ? (e.category_id ? pathLabel(categories, e.category_id) : 'Uncategorised') : '';
  return (
    <Row
      left={cat?.emoji ? cat.emoji : { icon: e.source === 'revolut' ? 'card-outline' : 'wallet-outline' }}
      leftColor={cat?.color}
      title={what || where || 'Expense'}
      subtitle={[fmtDay(e.date), what ? where : ''].filter(Boolean).join(' · ')}
      right={fmtMoney(e.amount_cents, e.currency)}
      onPress={onPress}
    />
  );
}

/** One note. To-dos get a tappable checkbox; dated notes show how far away they are. */
export function NoteRow({ note: n, onPress, showCategory }) {
  const { categories, changed } = useData();
  const today = todayKey();
  const due = n.type === 'dated' ? nextDue(n) : null;
  const where = showCategory && n.category_id ? pathLabel(categories, n.category_id) : '';

  let right = null;
  let rightColor;
  if (due && !n.done) {
    right = fmtRelative(due, today);
    rightColor = URGENCY_COLOR[urgency(n, today)];
  } else if (n.type === 'wish' && n.price_cents) {
    right = fmtMoney(n.price_cents);
  }

  const progress = progressLabel(n.checklist);
  const subtitle = [
    progress ? `☑ ${progress}` : '',
    n.type === 'dated' && !due && !n.done ? 'No date yet, tap to set it' : '',
    due ? `${fmtDay(due)}${n.repeat_months ? ` · ${repeatLabel(n.repeat_months)}` : ''}` : '',
    n.type === 'wish' && n.priority ? ['', 'Want', 'Need'][n.priority] : '',
    where,
    parsePhotos(n.photos).length ? `${parsePhotos(n.photos).length} photo${parsePhotos(n.photos).length === 1 ? '' : 's'}` : '',
    n.type === 'plain' || n.type === 'todo' ? n.body.split('\n')[0] : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const left =
    n.type === 'todo' ? (
      <Pressable
        hitSlop={10}
        onPress={async () => {
          tap();
          await setNoteDone(n.id, !n.done);
          changed();
        }}
      >
        <Icon name={n.done ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={n.done ? COLORS.green : COLORS.label} />
      </Pressable>
    ) : (
      <Tile icon={n.done ? 'checkmark' : NOTE_ICONS[n.type]} color={due && !n.done ? URGENCY_COLOR[urgency(n, today)] : NOTE_COLORS[n.type]} size={34} />
    );

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: COLORS.cardHi }, n.done && { opacity: 0.5 }]}>
      <View style={{ width: 36, alignItems: 'center' }}>{left}</View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {n.pinned && !n.done ? <Icon name="pin" size={13} color={COLORS.amber} /> : null}
          <Text style={[styles.rowTitle, { flexShrink: 1 }, n.done && { textDecorationLine: 'line-through' }]} numberOfLines={1}>
            {n.title}
          </Text>
        </View>
        {subtitle ? (
          <Text style={styles.muted} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <Text style={[styles.rowRight, { fontSize: 13 }, rightColor && { color: rightColor }]}>{right}</Text> : null}
    </Pressable>
  );
}
