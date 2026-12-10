import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { handleNotificationResponse } from './src/actions';
import { rescheduleNoteReminders, setupNotifications } from './src/reminders';
import { DataProvider, refreshMonthlySummary, useData } from './src/state';
import { NavContext } from './src/nav';
import { CategoryEditor } from './src/components/CategoryEditor';
import { ExpenseEditor } from './src/components/ExpenseEditor';
import { Intro } from './src/components/Intro';
import { NoteEditor } from './src/components/NoteEditor';
import { ArchivedScreen } from './src/screens/ArchivedScreen';
import { CategoryScreen } from './src/screens/CategoryScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { InboxScreen } from './src/screens/InboxScreen';
import { RecurringScreen } from './src/screens/RecurringScreen';
import { RulesScreen } from './src/screens/RulesScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { UpcomingScreen } from './src/screens/UpcomingScreen';
import { pathLabel } from './src/tree.js';
import { COLORS, Icon, Sheet, styles, tap, Tile } from './src/ui';

const TABS = [
  { key: 'home', icon: 'home', label: 'Home' },
  { key: 'browse', icon: 'albums', label: 'Spaces' },
  { key: 'upcoming', icon: 'calendar', label: 'Upcoming' },
  { key: 'inbox', icon: 'card', label: 'Inbox' },
  { key: 'settings', icon: 'settings', label: 'Settings' },
];

const ADD_ITEMS = [
  { kind: 'note', type: 'plain', icon: 'document-text-outline', color: '#a1a1aa', label: 'Note', hint: 'Sizes, numbers, contacts' },
  { kind: 'note', type: 'dated', icon: 'calendar-outline', color: '#6d7cff', label: 'Date', hint: 'Expiry or due, with reminders' },
  { kind: 'note', type: 'todo', icon: 'checkbox-outline', color: '#22c55e', label: 'To-do', hint: 'Something to do' },
  { kind: 'note', type: 'wish', icon: 'bag-outline', color: '#ec4899', label: 'Wishlist', hint: 'Upgrade or thing to buy' },
  { kind: 'expense', icon: 'wallet-outline', color: '#f59e0b', label: 'Expense', hint: 'Money spent' },
  { kind: 'category', icon: 'albums-outline', color: '#06b6d4', label: 'Space', hint: 'Or one inside the current' },
];

const ROOT = {
  home: { name: 'home' },
  browse: { name: 'category' }, // id undefined = top level
  upcoming: { name: 'upcoming' },
  inbox: { name: 'inbox' },
  settings: { name: 'settings' },
};

function Screen({ route }) {
  switch (route.name) {
    case 'home':
      return <HomeScreen />;
    case 'category':
      return <CategoryScreen key={String(route.id)} id={route.id} />;
    case 'upcoming':
      return <UpcomingScreen />;
    case 'inbox':
      return <InboxScreen focusId={route.focusId} />;
    case 'settings':
      return <SettingsScreen />;
    case 'search':
      return <SearchScreen />;
    case 'rules':
      return <RulesScreen />;
    case 'recurring':
      return <RecurringScreen />;
    case 'archived':
      return <ArchivedScreen />;
    default:
      return null;
  }
}

function Shell() {
  const { inbox, ready, changed, categories } = useData();
  const [tab, setTab] = useState('home');
  const [stacks, setStacks] = useState(() => Object.fromEntries(TABS.map((t) => [t.key, [ROOT[t.key]]])));
  const [editor, setEditor] = useState(null); // { kind: 'expense'|'note'|'category', ...props }
  const [adding, setAdding] = useState(false);

  const stack = stacks[tab];
  const route = stack[stack.length - 1];

  const push = useCallback((r) => setStacks((s) => ({ ...s, [tab]: [...s[tab], r] })), [tab]);
  const back = useCallback(() => {
    if (stacks[tab].length > 1) {
      setStacks((s) => ({ ...s, [tab]: s[tab].slice(0, -1) }));
      return true;
    }
    if (tab !== 'home') {
      setTab('home');
      return true;
    }
    return false;
  }, [stacks, tab]);

  const nav = useMemo(
    () => ({
      push,
      back,
      tab: (key, r) => {
        setTab(key);
        if (r) setStacks((s) => ({ ...s, [key]: [ROOT[key], r] }));
      },
      // categories always open in the Browse tab so "back" walks up the tree
      openCategory: (id) => {
        if (id === undefined) {
          setStacks((s) => ({ ...s, browse: [ROOT.browse] }));
          setTab('browse');
          return;
        }
        setStacks((s) => ({ ...s, browse: tab === 'browse' ? [...s.browse, { name: 'category', id }] : [ROOT.browse, { name: 'category', id }] }));
        setTab('browse');
      },
      editExpense: (expense, defaultCategoryId = null) => setEditor({ kind: 'expense', expense, defaultCategoryId }),
      editNote: (note, defaultType = 'dated', defaultCategoryId = null) => setEditor({ kind: 'note', note, defaultType, defaultCategoryId }),
      editCategory: (category, parentId = null) => setEditor({ kind: 'category', category, parentId }),
    }),
    [push, back, tab],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () =>
      adding ? (setAdding(false), true) : editor ? (setEditor(null), true) : back(),
    );
    return () => sub.remove();
  }, [back, editor, adding]);

  useEffect(() => {
    setupNotifications()
      .then(rescheduleNoteReminders)
      .then(refreshMonthlySummary)
      .catch(() => {});
  }, []);

  // Tapped a notification (payment to sort, or a dated-note reminder) while the app runs.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready || !response) return;
    handleNotificationResponse(response).then((r) => {
      changed();
      if (r?.inboxId) nav.tab('inbox', { name: 'inbox', focusId: r.inboxId });
      else if (r?.noteId) nav.tab('upcoming');
      else if (r?.summary) nav.tab('home');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response, ready]);

  // The + button opens the add menu; new things go into the space you're looking at.
  const currentCategory = route.name === 'category' && route.id != null ? route.id : null;
  const add = (item) => {
    setAdding(false);
    if (item.kind === 'note') nav.editNote(null, item.type, currentCategory);
    else if (item.kind === 'expense') nav.editExpense(null, currentCategory);
    else nav.editCategory(null, currentCategory);
  };

  return (
    <NavContext.Provider value={nav}>
      <View style={styles.root}>
        <StatusBar style="light" backgroundColor={COLORS.bg} />
        <View style={{ flex: 1 }}>{ready ? <Screen route={route} /> : null}</View>

        {['home', 'category', 'upcoming'].includes(route.name) ? (
          <Pressable
            style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.94 }] }]}
            onPress={() => {
              tap();
              setAdding(true);
            }}
          >
            <Icon name="add" size={30} color={COLORS.bg} />
          </Pressable>
        ) : null}

        <View style={styles.tabbar}>
          {TABS.map((t) => (
            <Pressable
              key={t.key}
              style={styles.tab}
              onPress={() => {
                tap();
                if (t.key === tab) setStacks((s) => ({ ...s, [tab]: [ROOT[tab]] }));
                setTab(t.key);
              }}
            >
              <Icon name={t.key === tab ? t.icon : `${t.icon}-outline`} size={22} color={t.key === tab ? COLORS.text : COLORS.muted} />
              <Text style={[styles.tabText, t.key === tab && { color: COLORS.text }]}>{t.label}</Text>
              {t.key === 'inbox' && inbox ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{inbox}</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>

        <Sheet visible={adding} title={currentCategory ? `Add to ${pathLabel(categories, currentCategory)}` : 'Add'} onClose={() => setAdding(false)}>
          <View style={styles.grid}>
            {ADD_ITEMS.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => {
                  tap();
                  add(item);
                }}
                style={({ pressed }) => [styles.card, { width: '30%', flexGrow: 1, alignItems: 'center', gap: 8, paddingVertical: 18 }, pressed && { backgroundColor: COLORS.cardHi }]}
              >
                <Tile icon={item.icon} color={item.color} size={44} />
                <Text style={[styles.rowTitle, { fontWeight: '700' }]}>{item.label}</Text>
                <Text style={[styles.muted, { fontSize: 11, textAlign: 'center' }]} numberOfLines={2}>
                  {item.hint}
                </Text>
              </Pressable>
            ))}
          </View>
        </Sheet>

        <ExpenseEditor visible={editor?.kind === 'expense'} {...(editor?.kind === 'expense' ? editor : {})} onClose={() => setEditor(null)} />
        <NoteEditor visible={editor?.kind === 'note'} {...(editor?.kind === 'note' ? editor : {})} onClose={() => setEditor(null)} />
        <CategoryEditor
          visible={editor?.kind === 'category'}
          {...(editor?.kind === 'category' ? editor : {})}
          onClose={() => setEditor(null)}
          onDeleted={() => back()}
        />
        {ready ? <Intro /> : null}
      </View>
    </NavContext.Provider>
  );
}

export default function App() {
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  );
}
