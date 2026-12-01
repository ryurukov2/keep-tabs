import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { todayKey } from '../dates.js';
import { compareUpcoming, openTodos, splitLater, upcomingNotes } from '../upcoming.js';
import { listNotes } from '../repo';
import { useData } from '../state';
import { useNav } from '../nav';
import { NoteRow } from '../components/Rows';
import { Card, Empty, Section, styles } from '../ui';

/** Every date across all categories in one list, plus open to-dos. */
export function UpcomingScreen() {
  const { rev } = useData();
  const nav = useNav();
  const [notes, setNotes] = useState([]);
  const [showLater, setShowLater] = useState(false);
  const today = todayKey();

  useEffect(() => {
    listNotes().then(setNotes);
  }, [rev]);

  const [dated, later] = splitLater(upcomingNotes(notes).sort(compareUpcoming), today);
  const todos = openTodos(notes);
  const wishes = notes.filter((n) => n.type === 'wish' && !n.done).sort((a, b) => b.priority - a.priority);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Upcoming</Text>
      <Text style={styles.muted}>Every date, to-do and wish across all spaces.</Text>

      <Section title="Dates" action="+ Date" onAction={() => nav.editNote(null, 'dated', null)} />
      {dated.length ? (
        dated.map((n) => <NoteRow key={n.id} note={n} showCategory onPress={() => nav.editNote(n)} />)
      ) : (
        <Empty text={later.length ? 'Nothing in the next 3 months.' : 'Insurance, inspections, vignettes, oil changes... add them as dated notes and get reminded.'} />
      )}
      {later.length ? (
        <>
          <Section title={`Later (${later.length})`} action={showLater ? 'Hide' : 'Show'} onAction={() => setShowLater((v) => !v)} />
          {showLater ? later.map((n) => <NoteRow key={n.id} note={n} showCategory onPress={() => nav.editNote(n)} />) : null}
        </>
      ) : null}

      <Section title="To-do" action="+ To-do" onAction={() => nav.editNote(null, 'todo', null)} />
      {todos.length ? todos.map((n) => <NoteRow key={n.id} note={n} showCategory onPress={() => nav.editNote(n)} />) : <Empty text="Nothing to do." />}

      <Section title="Wishlist" />
      {wishes.length ? wishes.map((n) => <NoteRow key={n.id} note={n} showCategory onPress={() => nav.editNote(n)} />) : <Empty text="No upgrade ideas saved." />}
    </ScrollView>
  );
}
