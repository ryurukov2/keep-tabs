import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { fmtMoney, fmtMoneyShort } from '../money.js';
import { fmtMonth, todayKey } from '../dates.js';
import { pinnedNotes, urgency } from '../notes.js';
import { budgetLabel, budgetStatus, overBudget } from '../budget.js';
import { compareUpcoming, openTodos, upcomingNotes } from '../upcoming.js';
import { childrenMap, pathLabel, pathOf } from '../tree.js';
import { listNotes, monthlySeries } from '../repo';
import { useData } from '../state';
import { useNav } from '../nav';
import { NoteRow } from '../components/Rows';
import { Bars, BudgetBar, Card, COLORS, Empty, Icon, Row, SearchBar, Section, styles, tap, Tile, tint } from '../ui';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/**
 * The hub: search everything, what needs attention now (dates close or overdue, to-dos,
 * payments to sort), then every space with what's inside it, and money as one card.
 */
export function HomeScreen() {
  const { categories, totals, notes: noteCounts, inbox, settings, rev } = useData();
  const nav = useNav();
  const [notes, setNotes] = useState([]);
  const [series, setSeries] = useState([]);
  const today = todayKey();

  useEffect(() => {
    listNotes().then(setNotes);
    monthlySeries(null, 6).then(setSeries);
  }, [rev, today]);

  const attention = useMemo(
    () =>
      upcomingNotes(notes)
        .filter((n) => urgency(n, today) !== 'later')
        .sort(compareUpcoming),
    [notes, today],
  );
  const pinned = useMemo(() => pinnedNotes(notes), [notes]);
  const todos = useMemo(() => openTodos(notes).slice(0, 3), [notes]);
  const nextDate = useMemo(() => upcomingNotes(notes).sort(compareUpcoming).find((n) => urgency(n, today) === 'later'), [notes, today]);

  const kids = useMemo(() => childrenMap(categories), [categories]);
  const spaces = (kids.get(null) ?? []).filter((c) => !c.archived);
  const monthTotal = totals?.monthTotal ?? 0;
  const lastMonth = series.length > 1 ? series[series.length - 2].total : 0;
  const over = useMemo(() => overBudget(categories, totals?.month), [categories, totals]);
  const calm = !attention.length && !todos.length && !inbox && !over.length;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.muted}>{greeting()}</Text>
      <Text style={[styles.title, { marginBottom: 16 }]}>Keep Tabs</Text>
      <SearchBar placeholder="Find anything: insurance, tyre size, Lidl…" onPress={() => nav.push({ name: 'search' })} />

      <Section title="Needs attention" action={attention.length || todos.length ? 'All' : undefined} onAction={() => nav.tab('upcoming')} />
      {calm ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Tile icon="checkmark-done" color={COLORS.green} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>All clear</Text>
            <Text style={styles.muted}>
              {nextDate ? `Next up: ${nextDate.title}, ${nextDate.due_date}` : 'Nothing due. Add dates like insurance or inspections to get reminded.'}
            </Text>
          </View>
        </Card>
      ) : (
        <Card style={{ paddingVertical: 6, paddingHorizontal: 8 }}>
          {inbox ? (
            <Row
              left={{ icon: 'card-outline', color: COLORS.amber }}
              title={`${inbox} payment${inbox === 1 ? '' : 's'} to sort`}
              subtitle="From Revolut, waiting for a category"
              chevron
              onPress={() => nav.tab('inbox')}
            />
          ) : null}
          {over.map(({ category: c, status }) => (
            <Row
              key={`budget-${c.id}`}
              left={{ icon: 'alert-circle-outline', color: COLORS.red }}
              title={`${pathLabel(categories, c.id)} over budget`}
              subtitle={`${budgetLabel(status, settings.currency)} this month`}
              chevron
              onPress={() => nav.openCategory(c.id)}
            />
          ))}
          {attention.slice(0, 4).map((n) => (
            <NoteRow key={n.id} note={n} showCategory onPress={() => nav.editNote(n)} />
          ))}
          {todos.map((n) => (
            <NoteRow key={n.id} note={n} showCategory onPress={() => nav.editNote(n)} />
          ))}
        </Card>
      )}

      {pinned.length ? (
        <>
          <Section title="Pinned" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 20 }} style={{ marginHorizontal: -20, paddingLeft: 20 }}>
            {pinned.map((n) => {
              const space = n.category_id != null ? pathOf(categories, n.category_id)[0] : null;
              return (
                <Pressable
                  key={n.id}
                  onPress={() => {
                    tap();
                    nav.editNote(n);
                  }}
                  style={({ pressed }) => [styles.card, pinCard, pressed && { backgroundColor: COLORS.cardHi }]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon name="pin" size={12} color={COLORS.amber} />
                    <Text style={[styles.muted, { flexShrink: 1, fontSize: 12 }]} numberOfLines={1}>
                      {space ? `${space.emoji ? `${space.emoji} ` : ''}${space.name}` : 'General'}
                    </Text>
                  </View>
                  <Text style={[styles.rowTitle, { fontWeight: '700', marginTop: 4 }]} numberOfLines={1}>
                    {n.title}
                  </Text>
                  {n.body ? (
                    <Text style={styles.muted} numberOfLines={1}>
                      {n.body.split('\n')[0]}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      <Section title="Spaces" action="+ New" onAction={() => nav.editCategory(null, null)} />
      <View style={styles.grid}>
        {spaces.map((c) => {
          const inside = (kids.get(c.id) ?? []).map((k) => k.name);
          const count = noteCounts?.rolled.get(c.id) ?? 0;
          const month = totals?.month.get(c.id) ?? 0;
          const budget = budgetStatus(c, totals?.month);
          return (
            <Pressable
              key={c.id}
              onPress={() => {
                tap();
                nav.openCategory(c.id);
              }}
              style={({ pressed }) => [styles.card, spaceCard, { backgroundColor: pressed ? COLORS.cardHi : tint(c.color, 0.07) }]}
            >
              <Tile emoji={c.emoji} color={c.color} size={38} />
              <Text style={[styles.rowTitle, { fontWeight: '700', marginTop: 10 }]} numberOfLines={1}>
                {c.name}
              </Text>
              <Text style={[styles.muted, { minHeight: 18 }]} numberOfLines={1}>
                {inside.length ? inside.join(' · ') : ' '}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                <Meta icon="document-text-outline" text={String(count)} />
                {month || budget ? <Meta icon="wallet-outline" text={budget ? `${fmtMoneyShort(month, settings.currency)} / ${fmtMoneyShort(budget.budget, settings.currency)}` : fmtMoneyShort(month, settings.currency)} /> : null}
              </View>
              {budget ? (
                <View style={{ marginTop: 8 }}>
                  <BudgetBar status={budget} color={c.color} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
        <Pressable onPress={() => nav.editCategory(null, null)} style={[spaceCard, newCard]}>
          <Icon name="add" size={26} color={COLORS.label} />
          <Text style={styles.muted}>New space</Text>
        </Pressable>
      </View>
      {noteCounts?.general ? (
        <Row left={{ icon: 'document-text-outline' }} title="General notes" subtitle="Not tied to a space" right={String(noteCounts.general)} chevron onPress={() => nav.openCategory(undefined)} />
      ) : null}

      <Section title="Money" action="Details" onAction={() => nav.openCategory(undefined)} />
      <Card>
        <Text style={styles.label}>{fmtMonth(today)}</Text>
        <Text style={styles.big}>{fmtMoney(monthTotal, settings.currency)}</Text>
        <Text style={styles.muted}>{lastMonth ? `Last month ${fmtMoney(lastMonth, settings.currency)}` : 'Spent this month'}</Text>
        {series.some((s) => s.total) ? (
          <View style={{ marginTop: 14 }}>
            <Bars
              height={96}
              data={series.map((s) => ({ label: fmtMonth(`${s.month}-01`).slice(0, 3), value: s.total }))}
              format={(v) => fmtMoneyShort(v, settings.currency)}
            />
          </View>
        ) : (
          <Empty text="Add an expense with + or let Revolut payments come in." />
        )}
      </Card>
      <Text style={[styles.muted, { marginTop: 28, textAlign: 'center' }]}>Everything stays on this phone.</Text>
    </ScrollView>
  );
}

function Meta({ icon, text }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={13} color={COLORS.label} />
      <Text style={[styles.muted, { color: COLORS.label, fontWeight: '600' }]}>{text}</Text>
    </View>
  );
}

const pinCard = { width: 168, paddingVertical: 12, paddingHorizontal: 14 };
const spaceCard = { width: '48%', flexGrow: 1, minHeight: 138, padding: 14 };
const newCard = {
  borderRadius: 22,
  borderWidth: 1.5,
  borderStyle: 'dashed',
  borderColor: COLORS.raised,
  alignItems: 'center',
  justifyContent: 'center',
  gap: 4,
};
