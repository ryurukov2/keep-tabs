import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { fmtMoney, fmtMoneyShort } from '../money.js';
import { fmtMonth } from '../dates.js';
import { budgetLabel, budgetStatus } from '../budget.js';
import { NOTE_TYPES, compareNotes } from '../notes.js';
import { childrenMap, pathOf } from '../tree.js';
import { listExpenses, listNotes, monthlySeries } from '../repo';
import { useData } from '../state';
import { useNav } from '../nav';
import { ExpenseRow, NoteRow } from '../components/Rows';
import { Bars, BudgetBar, Card, Chip, COLORS, Empty, Icon, IconBtn, Pills, Row, Section, styles, tap, Tile, tint } from '../ui';

const RANGES = [
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All time' },
];

const NOTE_ICONS = { dated: 'calendar-outline', todo: 'checkbox-outline', wish: 'bag-outline', plain: 'document-text-outline' };
const NOTE_GROUPS = [
  { type: 'dated', title: 'Dates' },
  { type: 'todo', title: 'To-do' },
  { type: 'plain', title: 'Info' },
  { type: 'wish', title: 'Wishlist' },
];

/**
 * One space (or Browse when id is undefined, or "Uncategorised" when null). Notes first,
 * grouped by kind; what's inside is always visible with an "Add inside" card; money is
 * the second tab and includes everything below.
 */
export function CategoryScreen({ id }) {
  const { categories, totals, notes: noteCounts, settings, rev } = useData();
  const nav = useNav();
  const isRoot = id === undefined;
  const isNone = id === null;
  const [range, setRange] = useState('month');
  const [tab, setTab] = useState(isNone ? 'money' : 'notes');
  const [expenses, setExpenses] = useState([]);
  const [notes, setNotes] = useState([]);
  const [series, setSeries] = useState([]);
  const [showDone, setShowDone] = useState(false);
  const cat = categories.find((c) => c.id === id);

  useEffect(() => {
    if (isRoot) setTab('notes');
  }, [isRoot]);

  useEffect(() => {
    listExpenses({ categoryId: isRoot ? undefined : id, limit: 300 }).then(setExpenses);
    listNotes(isRoot ? { categoryId: null } : { categoryId: id, deep: true }).then(setNotes);
    monthlySeries(isRoot || isNone ? null : id, 6).then(setSeries);
  }, [id, rev, isRoot, isNone]);

  const kidsMap = useMemo(() => childrenMap(categories), [categories]);
  const kids = (kidsMap.get(isRoot ? null : id) ?? []).filter((c) => !c.archived || cat?.archived);
  const archivedCount = categories.filter((c) => c.archived).length;
  const path = cat ? pathOf(categories, id) : [];
  const color = cat?.color ?? COLORS.blue;
  const total = isRoot ? totals?.[`${range}Total`] : isNone ? totals?.[`${range}Uncategorised`] : totals?.[range].get(id);
  const open = notes.filter((n) => !n.done).sort(compareNotes);
  const done = notes.filter((n) => n.done);
  const budget = budgetStatus(cat, totals?.month);
  const title = isRoot ? 'All spaces' : isNone ? 'Uncategorised' : cat?.name ?? '';

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <IconBtn name="chevron-back" onPress={nav.back} />
        <View style={{ flex: 1 }} />
        {isRoot ? <IconBtn name="search" onPress={() => nav.push({ name: 'search' })} /> : null}
        {cat?.archived ? <Chip label="Archived" color={COLORS.amber} /> : null}
        {cat ? <IconBtn name="ellipsis-horizontal" onPress={() => nav.editCategory(cat)} /> : null}
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingTop: 4 }]}>
        {path.length > 1 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginBottom: 10 }}>
            {path.slice(0, -1).map((p) => (
              <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Chip label={`${p.emoji ? `${p.emoji} ` : ''}${p.name}`} color={p.color} onPress={() => nav.openCategory(p.id)} />
                <Icon name="chevron-forward" size={12} color={COLORS.muted} />
              </View>
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          {cat ? <Tile emoji={cat.emoji} color={color} size={52} /> : <Tile icon={isNone ? 'help-outline' : 'albums-outline'} size={52} />}
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.muted}>
              {[
                !isNone ? `${noteCounts?.rolled.get(id) ?? (isRoot ? noteCounts?.general ?? 0 : 0)} open notes` : '',
                `${fmtMoney(totals?.month.get(id) ?? (isRoot ? totals?.monthTotal : isNone ? totals?.monthUncategorised : 0) ?? 0, settings.currency)} this month`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
        </View>

        {!isNone ? (
          <>
            <Section title={isRoot ? 'Spaces' : `Inside ${cat?.name ?? ''}`} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 20 }} style={{ marginHorizontal: -20, paddingLeft: 20 }}>
              {kids.map((k) => {
                const sub = (kidsMap.get(k.id) ?? []).length;
                return (
                  <Pressable
                    key={k.id}
                    onPress={() => {
                      tap();
                      nav.openCategory(k.id);
                    }}
                    style={({ pressed }) => [styles.card, kidCard, { backgroundColor: pressed ? COLORS.cardHi : tint(k.color, 0.08) }]}
                  >
                    <Tile emoji={k.emoji} color={k.color} size={34} />
                    <Text style={[styles.rowTitle, { fontWeight: '700', marginTop: 8 }]} numberOfLines={1}>
                      {k.name}
                    </Text>
                    <Text style={styles.muted} numberOfLines={1}>
                      {[sub ? `${sub} inside` : '', `${noteCounts?.rolled.get(k.id) ?? 0} notes`].filter(Boolean).join(' · ')}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable onPress={() => nav.editCategory(null, isRoot ? null : id)} style={[kidCard, addCard]}>
                <Icon name="add" size={24} color={COLORS.label} />
                <Text style={[styles.muted, { textAlign: 'center' }]}>{isRoot ? 'New space' : `Add inside\n${cat?.name ?? ''}`}</Text>
              </Pressable>
            </ScrollView>
            {isRoot && archivedCount ? (
              <Row left={{ icon: 'archive-outline' }} title="Archived spaces" subtitle="Hidden from Home and pickers" right={String(archivedCount)} chevron onPress={() => nav.push({ name: 'archived' })} />
            ) : null}
            {isRoot && totals?.allUncategorised ? (
              <Row left={{ icon: 'help-outline' }} title="Uncategorised expenses" right={fmtMoney(totals.monthUncategorised ?? 0, settings.currency)} chevron onPress={() => nav.openCategory(null)} />
            ) : null}
          </>
        ) : null}

        {!isNone ? (
          <View style={{ marginTop: 24 }}>
            <Pills
              value={tab}
              onChange={setTab}
              options={[
                { value: 'notes', label: isRoot ? 'General notes' : `Notes${open.length ? ` · ${open.length}` : ''}` },
                { value: 'money', label: `Money${expenses.length ? ` · ${expenses.length}` : ''}` },
              ]}
            />
          </View>
        ) : null}

        {tab === 'notes' && !isNone ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              {Object.entries(NOTE_TYPES).map(([type, t]) => (
                <Pressable
                  key={type}
                  onPress={() => {
                    tap();
                    nav.editNote(null, type, isRoot ? null : id);
                  }}
                  style={({ pressed }) => [quickAdd, pressed && { backgroundColor: COLORS.raised }]}
                >
                  <Icon name={NOTE_ICONS[type]} size={20} color={COLORS.soft} />
                  <Text style={[styles.muted, { color: COLORS.label, fontSize: 12 }]}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
            {open.some((n) => n.pinned) ? (
              <View>
                <Section title="Pinned" />
                <Card style={{ paddingVertical: 4, paddingHorizontal: 6 }}>
                  {open
                    .filter((n) => n.pinned)
                    .map((n) => (
                      <NoteRow key={n.id} note={n} showCategory={n.category_id !== id && !isRoot} onPress={() => nav.editNote(n)} />
                    ))}
                </Card>
              </View>
            ) : null}
            {NOTE_GROUPS.map(({ type, title: groupTitle }) => {
              const list = open.filter((n) => n.type === type && !n.pinned);
              if (!list.length) return null;
              return (
                <View key={type}>
                  <Section title={groupTitle} />
                  <Card style={{ paddingVertical: 4, paddingHorizontal: 6 }}>
                    {list.map((n) => (
                      <NoteRow key={n.id} note={n} showCategory={n.category_id !== id && !isRoot} onPress={() => nav.editNote(n)} />
                    ))}
                  </Card>
                </View>
              );
            })}
            {!open.length ? (
              <Empty
                icon="sparkles-outline"
                text={isRoot ? 'Notes that don’t belong to a space go here.' : `Keep everything about ${cat?.name} here: dates, to-dos, sizes, links, ideas.`}
              />
            ) : null}
            {done.length ? (
              <>
                <Section title={`Done · ${done.length}`} action={showDone ? 'Hide' : 'Show'} onAction={() => setShowDone((v) => !v)} />
                {showDone ? done.map((n) => <NoteRow key={n.id} note={n} showCategory={n.category_id !== id && !isRoot} onPress={() => nav.editNote(n)} />) : null}
              </>
            ) : null}
          </>
        ) : (
          <>
            <Card style={{ marginTop: 14, gap: 10 }}>
              <Pills value={range} onChange={setRange} options={RANGES} />
              <Text style={styles.big}>{fmtMoney(total ?? 0, settings.currency)}</Text>
              {kids.length && cat ? <Text style={styles.muted}>Includes everything inside {cat.name}</Text> : null}
              {budget ? (
                <View style={{ gap: 6 }}>
                  <BudgetBar status={budget} color={color} />
                  <Text style={[styles.muted, budget.over && { color: COLORS.red }]}>
                    {budgetLabel(budget, settings.currency)} budget this month{budget.over ? ' · over budget' : ''}
                  </Text>
                </View>
              ) : null}
              {series.some((s) => s.total) ? (
                <Bars
                  height={100}
                  data={series.map((s) => ({ label: fmtMonth(`${s.month}-01`).slice(0, 3), value: s.total }))}
                  color={color}
                  format={(v) => fmtMoneyShort(v, settings.currency)}
                />
              ) : null}
            </Card>
            <Section title="Expenses" action="+ Add" onAction={() => nav.editExpense(null, cat ? id : null)} />
            {expenses.length ? (
              <Card style={{ paddingVertical: 4, paddingHorizontal: 6 }}>
                {expenses.map((e) => (
                  <ExpenseRow key={e.id} expense={e} showCategory={e.category_id !== id} onPress={() => nav.editExpense(e)} />
                ))}
              </Card>
            ) : (
              <Empty icon="wallet-outline" text="No expenses yet." />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const kidCard = { width: 140, padding: 12, minHeight: 112 };
const addCard = {
  borderRadius: 22,
  borderWidth: 1.5,
  borderStyle: 'dashed',
  borderColor: COLORS.raised,
  alignItems: 'center',
  justifyContent: 'center',
  gap: 4,
};
const quickAdd = { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 12, borderRadius: 16, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.line };
