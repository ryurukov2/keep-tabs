import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

/*
 * Design system: near-black background, soft raised surfaces with hairline borders,
 * large rounded corners, big titles, line icons for the app chrome and emoji only for
 * the user's own categories.
 */

export const COLORS = {
  bg: '#09090b',
  card: '#141418',
  cardHi: '#1d1d23',
  raised: '#24242c',
  line: 'rgba(255,255,255,0.07)',
  text: '#fafafa',
  soft: '#e4e4e7',
  label: '#a1a1aa',
  muted: '#71717a',
  accent: '#8b9cff',
  blue: '#6d7cff',
  green: '#4ade80',
  red: '#fb7185',
  amber: '#fbbf24',
};

export const PALETTE = ['#6d7cff', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#06b6d4', '#ec4899', '#84cc16', '#71717a'];

export const tap = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

/** Translucent tint of a hex colour, for icon tiles and chips. */
export const tint = (hex, alpha = 0.16) => {
  const n = parseInt((hex || COLORS.blue).slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
};

export function Icon({ name, size = 20, color = COLORS.label, style }) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}

/** Rounded square with a category's emoji on its colour, or a line icon. */
export function Tile({ emoji, icon, color = COLORS.muted, size = 40 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        backgroundColor: tint(color, 0.18),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {emoji ? (
        <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
      ) : (
        <Icon name={icon ?? 'folder-outline'} size={size * 0.48} color={color} />
      )}
    </View>
  );
}

export function Btn({ label, icon, onPress, color = COLORS.cardHi, flex, small, disabled, textColor = COLORS.text }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        small ? styles.btnSmall : styles.btn,
        { backgroundColor: color, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        flex && { flex: 1 },
      ]}
    >
      {icon ? <Icon name={icon} size={small ? 16 : 18} color={textColor} /> : null}
      {label ? <Text style={[styles.btnText, small && { fontSize: 14 }, { color: textColor }]}>{label}</Text> : null}
    </Pressable>
  );
}

export function IconBtn({ name, onPress, color = COLORS.soft, bg = COLORS.cardHi }) {
  return (
    <Pressable
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.iconBtn, { backgroundColor: bg, opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={name} size={20} color={color} />
    </Pressable>
  );
}

/**
 * List row. `left` may be an emoji string (shown in a tile), a { icon, color } object,
 * or any element.
 */
export function Row({ left, leftColor, title, subtitle, right, rightColor, chevron, onPress, onLongPress, dim }) {
  let leftEl = left;
  if (typeof left === 'string') leftEl = <Tile emoji={left} color={leftColor} size={36} />;
  else if (left && left.icon) leftEl = <Tile icon={left.icon} color={left.color ?? leftColor} size={36} />;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && onPress && { backgroundColor: COLORS.cardHi }, dim && { opacity: 0.5 }]}
    >
      {leftEl ?? null}
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.muted, { marginTop: 2 }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right != null ? <Text style={[styles.rowRight, rightColor && { color: rightColor }]}>{right}</Text> : null}
      {chevron ? <Icon name="chevron-forward" size={18} color={COLORS.muted} /> : null}
    </Pressable>
  );
}

export function Section({ title, action, onAction }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.section}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Card({ children, style, onPress }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, style, pressed && { backgroundColor: COLORS.cardHi }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Empty({ text, icon }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 22, gap: 8 }}>
      {icon ? <Icon name={icon} size={26} color={COLORS.muted} /> : null}
      <Text style={[styles.muted, { textAlign: 'center', lineHeight: 19 }]}>{text}</Text>
    </View>
  );
}

export function Field({ label, style, ...props }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={COLORS.muted} style={[styles.input, style]} {...props} />
    </View>
  );
}

/** Search-looking input (or button, when onPress is given). */
export function SearchBar({ value, onChangeText, placeholder = 'Search', onPress, autoFocus }) {
  const inner = (
    <>
      <Icon name="search" size={18} color={COLORS.muted} />
      {onPress ? (
        <Text style={{ color: COLORS.muted, fontSize: 16, flex: 1 }}>{placeholder}</Text>
      ) : (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.muted}
          autoFocus={autoFocus}
          style={{ color: COLORS.text, fontSize: 16, flex: 1, paddingVertical: 0 }}
        />
      )}
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} style={styles.searchBar}>
      {inner}
    </Pressable>
  ) : (
    <View style={styles.searchBar}>{inner}</View>
  );
}

/** Segmented control, one selected. options: [{ value, label }] */
export function Pills({ options, value, onChange }) {
  return (
    <View style={styles.pills}>
      {options.map((o) => (
        <Pressable
          key={String(o.value)}
          onPress={() => {
            tap();
            onChange(o.value);
          }}
          style={[styles.pill, o.value === value && styles.pillOn]}
        >
          <Text style={[styles.pillText, o.value === value && { color: COLORS.bg }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Chip({ label, color = COLORS.label, onPress }) {
  const body = (
    <View style={[styles.chip, { backgroundColor: tint(color, 0.16) }]}>
      <Text style={[styles.chipText, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} hitSlop={6}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

/** Bottom sheet with a title and scrollable body. */
export function Sheet({ visible, title, onClose, children }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.sheetHandle} />
          {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 28 }}>
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Small vertical bars for a few values, e.g. the last 6 months. */
export function Bars({ data, color = COLORS.blue, format, height = 120 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={[styles.bars, { height }]}>
      {data.map((d, i) => (
        <View key={d.label + i} style={styles.barCol}>
          <Text style={styles.barValue} numberOfLines={1}>
            {d.value ? format(d.value) : ''}
          </Text>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                { height: `${Math.max(4, (d.value / max) * 100)}%`, backgroundColor: i === data.length - 1 ? color : tint(color, 0.45) },
              ]}
            />
          </View>
          <Text style={styles.barLabel}>{d.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Thin progress bar for a budget; turns red once it's over. */
export function BudgetBar({ status, color = COLORS.blue }) {
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: COLORS.raised, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(2, status.ratio * 100)}%`, height: '100%', borderRadius: 3, backgroundColor: status.over ? COLORS.red : color }} />
    </View>
  );
}

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, paddingTop: 44 },
  content: { padding: 20, paddingBottom: 140, gap: 0 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10, gap: 10 },
  title: { color: COLORS.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  headerTitle: { color: COLORS.text, fontSize: 20, fontWeight: '700', flex: 1, letterSpacing: -0.3 },
  back: { color: COLORS.accent, fontSize: 28, paddingRight: 4 },
  crumbs: { color: COLORS.muted, fontSize: 13, paddingHorizontal: 20, marginTop: -6 },
  card: { backgroundColor: COLORS.card, borderRadius: 22, padding: 16, borderWidth: 1, borderColor: COLORS.line },
  big: { color: COLORS.text, fontSize: 34, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  label: { color: COLORS.label, fontSize: 13, fontWeight: '600' },
  muted: { color: COLORS.muted, fontSize: 13 },
  soft: { color: COLORS.soft, fontSize: 15, lineHeight: 21 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', marginTop: 28, marginBottom: 10 },
  section: { color: COLORS.text, fontWeight: '700', flex: 1, fontSize: 17, letterSpacing: -0.2 },
  sectionAction: { color: COLORS.accent, fontWeight: '600', fontSize: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 14,
  },
  rowLeft: { fontSize: 22, width: 30, textAlign: 'center', color: COLORS.text },
  rowTitle: { color: COLORS.soft, fontSize: 16, fontWeight: '500' },
  rowRight: { color: COLORS.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  btn: { flexDirection: 'row', gap: 8, paddingVertical: 15, paddingHorizontal: 18, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { flexDirection: 'row', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: COLORS.text, fontWeight: '600', fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  input: {
    backgroundColor: COLORS.cardHi,
    color: COLORS.text,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: COLORS.cardHi },
  pillOn: { backgroundColor: COLORS.text },
  pillText: { color: COLORS.label, fontWeight: '600', fontSize: 14 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingTop: 10,
    maxHeight: '92%',
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  sheetHandle: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: COLORS.raised, marginBottom: 14 },
  sheetTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.4, marginBottom: 14 },
  tabbar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 18,
    flexDirection: 'row',
    backgroundColor: 'rgba(24,24,30,0.97)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingVertical: 10,
    elevation: 12,
  },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  tabText: { color: COLORS.muted, fontSize: 11, fontWeight: '600' },
  badge: {
    position: 'absolute',
    top: -4,
    right: '26%',
    backgroundColor: COLORS.red,
    borderRadius: 9,
    minWidth: 18,
    paddingHorizontal: 5,
    alignItems: 'center',
  },
  badgeText: { color: COLORS.bg, fontSize: 11, fontWeight: '800' },
  fab: {
    position: 'absolute',
    right: 22,
    bottom: 100,
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: COLORS.text,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  bars: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', gap: 5, height: '100%' },
  barTrack: { flex: 1, width: '64%', justifyContent: 'flex-end' },
  barFill: { width: '100%', borderRadius: 8 },
  barValue: { color: COLORS.label, fontSize: 10 },
  barLabel: { color: COLORS.muted, fontSize: 11 },
  chip: { paddingVertical: 4, paddingHorizontal: 9, borderRadius: 999, alignSelf: 'flex-start' },
  chipText: { fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
