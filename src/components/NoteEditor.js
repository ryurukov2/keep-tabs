import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { centsToInput, parseAmount } from '../money.js';
import { NOTE_TYPES, parseRemindDays, remindLabel, remindOptions, renewedDue, toggleRemindDay } from '../notes.js';
import { fmtDay } from '../dates.js';
import { addExpense, deleteNote, parsePhotos, saveNote, setNoteChecklist } from '../repo';
import { PhotoStrip } from './PhotoStrip';
import { Checklist } from './Checklist';
import { parseChecklist } from '../checklist.js';
import { useData } from '../state';
import { Btn, COLORS, Field, Icon, Pills, Sheet, styles, tap, tint } from '../ui';
import { CategoryField } from './CategoryField';
import { CategoryPicker } from './CategoryPicker';
import { DateField } from './DateField';

const REPEATS = [
  { value: 0, label: 'Once' },
  { value: 1, label: 'Monthly' },
  { value: 6, label: '6 months' },
  { value: 12, label: 'Yearly' },
  { value: 24, label: '2 years' },
];

const blank = (type, categoryId) => ({
  type,
  category_id: categoryId,
  title: '',
  body: '',
  due_date: null,
  repeat_months: 0,
  remind_days: '14,2',
  done: 0,
  url: '',
  price_cents: null,
  priority: 0,
  photos: [],
  pinned: 0,
  checklist: [],
});

/** Add or edit a note of any type (dated reminder, to-do, wishlist item, plain note). */
export function NoteEditor({ visible, note, defaultType = 'dated', defaultCategoryId = null, onClose }) {
  const { categories, settings, changed } = useData();
  const [n, setN] = useState(blank(defaultType, defaultCategoryId));
  const [price, setPrice] = useState('');
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const start = note ?? blank(defaultType, defaultCategoryId);
    setN({ ...start, photos: parsePhotos(start.photos), checklist: parseChecklist(start.checklist) });
    setPrice(centsToInput(start.price_cents));
  }, [visible, note, defaultType, defaultCategoryId]);

  const set = (patch) => setN((cur) => ({ ...cur, ...patch }));
  const valid = n.title.trim() && (n.type !== 'dated' || n.due_date);

  const save = async () => {
    if (!valid) return;
    await saveNote({ ...n, price_cents: parseAmount(price) });
    changed({ notes: true });
    onClose();
  };

  const remove = () =>
    Alert.alert('Delete note?', n.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteNote(n.id);
          changed({ notes: true });
          onClose();
        },
      },
    ]);

  /** Wishlist item bought: record it as an expense and tick it off. */
  const bought = async () => {
    const cents = parseAmount(price);
    if (!cents) return Alert.alert('Add the price first', 'Fill in what you paid, then tap Bought again.');
    await addExpense({ categoryId: n.category_id, amountCents: cents, note: n.title, currency: settings.currency });
    await saveNote({ ...n, price_cents: cents, done: 1 });
    changed({ notes: true });
    onClose();
  };

  /** Dated note handled (insurance renewed, oil changed): move to the next date, or tick it off. */
  const renewed = async () => {
    const next = renewedDue(n);
    await saveNote(next ? { ...n, due_date: next } : { ...n, done: 1 });
    changed({ notes: true });
    onClose();
  };
  const next = note && n.type === 'dated' && !n.done ? renewedDue(note) : null;
  // template notes start without a date; Renewed only makes sense once there is one
  const canRenew = note && n.type === 'dated' && !n.done && note.due_date;

  return (
    <>
      <Sheet visible={visible && !picking} title={note ? 'Edit note' : 'New note'} onClose={onClose}>
        {!note ? (
          <Pills
            value={n.type}
            onChange={(type) => set({ type })}
            options={Object.entries(NOTE_TYPES).map(([value, t]) => ({ value, label: `${t.icon} ${t.label}` }))}
          />
        ) : null}
        <Text style={styles.muted}>{NOTE_TYPES[n.type].hint}</Text>
        <Field
          label="Title"
          value={n.title}
          onChangeText={(title) => set({ title })}
          autoFocus={!note}
          placeholder={
            { dated: 'Insurance expires', todo: 'Replace wiper blades', wish: 'LED headlights', plain: 'Tyre size' }[n.type]
          }
        />

        {n.type === 'dated' ? (
          <>
            <DateField label="Date" value={n.due_date} onChange={(due_date) => set({ due_date })} quick="future" />
            <Text style={styles.label}>Repeats</Text>
            <Pills value={n.repeat_months} onChange={(repeat_months) => set({ repeat_months })} options={REPEATS} />
            <Text style={styles.label}>Remind me</Text>
            <View style={styles.pills}>
              {remindOptions(n.remind_days, note?.remind_days ?? blank('dated').remind_days).map((d) => {
                const on = parseRemindDays(n.remind_days).includes(d);
                return (
                  <Pressable
                    key={d}
                    onPress={() => {
                      tap();
                      set({ remind_days: toggleRemindDay(n.remind_days, d) });
                    }}
                    style={[styles.pill, on && styles.pillOn]}
                  >
                    <Text style={[styles.pillText, on && { color: COLORS.bg }]}>{remindLabel(d)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.muted}>
              {parseRemindDays(n.remind_days).length
                ? `Pick one or more. Notifications at 9:00: ${parseRemindDays(n.remind_days).map((d) => remindLabel(d).toLowerCase()).join(', ')}.`
                : 'No reminders for this date.'}
            </Text>
          </>
        ) : null}

        {n.type === 'wish' ? (
          <>
            <Field label="Link" value={n.url} onChangeText={(url) => set({ url })} placeholder="https://..." autoCapitalize="none" keyboardType="url" />
            {n.url ? (
              <Pressable onPress={() => Linking.openURL(n.url).catch(() => {})}>
                <Text style={{ color: COLORS.accent, fontWeight: '600' }}>Open link ↗</Text>
              </Pressable>
            ) : null}
            <Field label="Price" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0.00" />
            <Text style={styles.label}>Priority</Text>
            <Pills
              value={n.priority}
              onChange={(priority) => set({ priority })}
              options={[
                { value: 0, label: 'Someday' },
                { value: 1, label: 'Want' },
                { value: 2, label: 'Need' },
              ]}
            />
          </>
        ) : null}

        <Field
          label={n.type === 'plain' ? 'Text' : 'Details (optional)'}
          value={n.body}
          onChangeText={(body) => set({ body })}
          multiline
          style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
        />

        <Checklist
          items={n.checklist}
          onChange={(checklist) => {
            set({ checklist });
            // ticks on a saved note count right away, even if the sheet is closed without Save
            if (note?.id) setNoteChecklist(note.id, checklist).then(() => changed()).catch(() => {});
          }}
        />

        <PhotoStrip photos={n.photos} onChange={(photos) => set({ photos })} />

        <CategoryField value={n.category_id} emptyLabel="General (no category)" onPress={() => setPicking(true)} />

        <Pressable onPress={() => set({ pinned: n.pinned ? 0 : 1 })} style={[styles.row, { paddingHorizontal: 0 }]}>
          <Icon name={n.pinned ? 'pin' : 'pin-outline'} size={22} color={n.pinned ? COLORS.amber : COLORS.label} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{n.pinned ? 'Pinned' : 'Pin to top'}</Text>
            <Text style={styles.muted}>First in its space and on Home</Text>
          </View>
        </Pressable>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          {note ? <Btn label="Delete" color={tint(COLORS.red)} textColor={COLORS.red} onPress={remove} /> : null}
          {note && n.type === 'wish' && !n.done ? <Btn label="Bought" color={tint(COLORS.green)} textColor={COLORS.green} onPress={bought} /> : null}
          {canRenew ? (
            <Btn label={next ? `Renewed → ${fmtDay(next)}` : 'Done'} color={tint(COLORS.green)} textColor={COLORS.green} onPress={renewed} />
          ) : null}
          <Btn label="Save" color={COLORS.blue} flex disabled={!valid} onPress={save} />
        </View>
      </Sheet>
      <CategoryPicker
        visible={visible && picking}
        allowNone
        noneLabel="General (no category)"
        selected={n.category_id}
        onClose={() => setPicking(false)}
        onPick={(category_id) => {
          set({ category_id });
          setPicking(false);
        }}
      />
    </>
  );
}
