import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { todayKey } from './dates.js';
import { applyRecurring, inboxCount, listCategories, noteCounts, totals } from './repo';
import { rescheduleMonthlySummary, rescheduleNoteReminders } from './reminders';
import { cleanupPhotos } from './photos';

/*
 * App-wide data that most screens need (category tree, totals, inbox count) plus a
 * `rev` counter. After any change, call `changed()`: shared data reloads and every
 * screen that lists things re-reads them (they depend on `rev`).
 */

export const DEFAULT_SETTINGS = {
  currency: 'EUR',
  knownMerchant: 'auto', // 'auto' files known merchants silently, 'suggest' still asks
  monthlySummary: true, // notification on the 1st with last month's spending
};

const SETTINGS_KEY = 'settings';

export async function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse((await AsyncStorage.getItem(SETTINGS_KEY)) ?? '{}') };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// recurring expenses are added on launch and then at most once per day, on a reload;
// a failed run is retried on the next reload
let recurringDay = null;
async function addDueRecurring() {
  const today = todayKey();
  if (recurringDay === today) return;
  try {
    await applyRecurring(today);
    recurringDay = today;
  } catch {
    // the data still loads; try again next time
  }
}

// summary refreshes run one at a time, in order, so an older one can't finish last
let summaryQueue = Promise.resolve();
let summaryTimer = null;

/** Re-plans the monthly summary notification from the current settings and data. */
export function refreshMonthlySummary() {
  clearTimeout(summaryTimer);
  summaryQueue = summaryQueue.then(() => rescheduleMonthlySummary(loadSettings)).catch(() => {});
  return summaryQueue;
}

/** Same, but waits for a quiet moment so a burst of changes runs it once. */
function refreshMonthlySummarySoon() {
  clearTimeout(summaryTimer);
  summaryTimer = setTimeout(refreshMonthlySummary, 2000);
}

const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

export function DataProvider({ children }) {
  const [state, setState] = useState({ categories: [], totals: null, notes: null, inbox: 0, settings: DEFAULT_SETTINGS, ready: false });
  const [rev, setRev] = useState(0);

  const reload = useCallback(async () => {
    await addDueRecurring();
    const [categories, t, notes, inbox, settings] = await Promise.all([listCategories(), totals(), noteCounts(), inboxCount(), loadSettings()]);
    setState({ categories, totals: t, notes, inbox, settings, ready: true });
  }, []);

  useEffect(() => {
    reload();
  }, [reload, rev]);

  const changed = useCallback(({ notes } = {}) => {
    setRev((r) => r + 1);
    refreshMonthlySummarySoon();
    if (notes) {
      rescheduleNoteReminders().catch(() => {});
      cleanupPhotos().catch(() => {});
    }
  }, []);

  const updateSettings = useCallback(async (patch) => {
    const next = { ...(await loadSettings()), ...patch };
    await saveSettings(next);
    setRev((r) => r + 1);
    refreshMonthlySummary();
  }, []);

  return <DataContext.Provider value={{ ...state, rev, changed, updateSettings }}>{children}</DataContext.Provider>;
}
