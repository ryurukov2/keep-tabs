import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { flatten } from '../tree.js';
import { search } from '../repo';
import { useData } from '../state';
import { useNav } from '../nav';
import { ExpenseRow, NoteRow } from '../components/Rows';
import { Empty, IconBtn, Row, SearchBar, Section, styles } from '../ui';

/** One search box over categories, notes (title, text, links) and expenses (shop, note). */
export function SearchScreen() {
  const { categories, rev } = useData();
  const nav = useNav();
  const [q, setQ] = useState('');
  const [res, setRes] = useState({ expenses: [], notes: [] });

  useEffect(() => {
    const t = setTimeout(() => search(q).then(setRes), 150);
    return () => clearTimeout(t);
  }, [q, rev]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const cats = words.length ? flatten(categories).filter((f) => words.every((w) => f.label.toLowerCase().includes(w))) : [];
  const nothing = q.trim() && !cats.length && !res.notes.length && !res.expenses.length;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <IconBtn name="chevron-back" onPress={nav.back} />
        <View style={{ flex: 1 }}>
          <SearchBar value={q} onChangeText={setQ} autoFocus placeholder="Search notes, spaces, shops" />
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!q.trim() ? <Empty icon="search-outline" text="Search titles, text and links in notes, space names, and shops and notes on expenses." /> : null}
        {cats.length ? <Section title="Spaces" /> : null}
        {cats.slice(0, 8).map(({ category: c, label }) => (
          <Row key={c.id} left={c.emoji || { icon: 'albums-outline' }} leftColor={c.color} title={c.name} subtitle={label.includes(' › ') ? label : undefined} chevron onPress={() => nav.openCategory(c.id)} />
        ))}
        {res.notes.length ? <Section title="Notes" /> : null}
        {res.notes.map((n) => (
          <NoteRow key={n.id} note={n} showCategory onPress={() => nav.editNote(n)} />
        ))}
        {res.expenses.length ? <Section title="Expenses" /> : null}
        {res.expenses.map((e) => (
          <ExpenseRow key={e.id} expense={e} onPress={() => nav.editExpense(e)} />
        ))}
        {nothing ? <Empty text={`Nothing matches “${q}”.`} /> : null}
      </ScrollView>
    </View>
  );
}
