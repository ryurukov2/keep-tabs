import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { centsToInput, parseAmount } from '../money.js';
import { todayKey } from '../dates.js';
import { EXPENSE_REPEATS } from '../recurring.js';
import { addExpense, addRecurring, applyRecurring, deleteExpense, updateExpense } from '../repo';
import { useData } from '../state';
import { Btn, COLORS, Field, Pills, Sheet, styles, tint } from '../ui';
import { CategoryField } from './CategoryField';
import { CategoryPicker } from './CategoryPicker';
import { DateField } from './DateField';

/**
 * Add or edit an expense. `expense` is null for a new one; `defaultCategoryId` preselects
 * the category you're looking at.
 */
export function ExpenseEditor({ visible, expense, defaultCategoryId = null, onClose }) {
  const { categories, settings, changed } = useData();
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [date, setDate] = useState(todayKey());
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');
  const [repeat, setRepeat] = useState(0);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAmount(expense ? centsToInput(expense.amount_cents) : '');
    setCategoryId(expense ? expense.category_id : defaultCategoryId);
    setDate(expense?.date ?? todayKey());
    setMerchant(expense?.merchant ?? '');
    setNote(expense?.note ?? '');
    setRepeat(0);
  }, [visible, expense, defaultCategoryId]);

  const cents = parseAmount(amount);

  const save = async () => {
    if (!cents) return;
    const data = { categoryId, amountCents: cents, date, merchant, note, currency: settings.currency };
    if (expense) await updateExpense(expense.id, data);
    else {
      await addExpense(data);
      if (repeat) {
        const ruleId = await addRecurring({ ...data, everyMonths: repeat, startDate: date });
        // a back-dated start catches up right away; if that fails, the next launch does it
        await applyRecurring(todayKey(), ruleId).catch(() => {});
      }
    }
    changed();
    onClose();
  };

  const remove = () =>
    Alert.alert('Delete expense?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExpense(expense.id);
          changed();
          onClose();
        },
      },
    ]);

  return (
    <>
      <Sheet visible={visible && !picking} title={expense ? 'Edit expense' : 'New expense'} onClose={onClose}>
        <Field
          label={`Amount (${settings.currency})`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          autoFocus={!expense}
          placeholder="0.00"
          style={[styles.input, { fontSize: 28, fontWeight: '800' }]}
        />
        <CategoryField value={categoryId} emptyLabel="Uncategorised" onPress={() => setPicking(true)} />
        <DateField label="Date" value={date} onChange={setDate} />
        <Field label="Where (optional)" value={merchant} onChangeText={setMerchant} placeholder="Shell, Lidl, mechanic..." />
        <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. 45 L, oil filter" multiline />
        {!expense ? (
          <>
            <Text style={styles.label}>Repeats</Text>
            <Pills value={repeat} onChange={setRepeat} options={EXPENSE_REPEATS} />
            {repeat ? <Text style={styles.muted}>Added again automatically on the same day of each {repeat === 12 ? 'year' : 'month'}. Stop it in Settings › Recurring expenses.</Text> : null}
          </>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          {expense ? <Btn label="Delete" color={tint(COLORS.red)} textColor={COLORS.red} onPress={remove} /> : null}
          <Btn label={expense ? 'Save' : 'Add expense'} color={COLORS.blue} flex disabled={!cents} onPress={save} />
        </View>
      </Sheet>
      <CategoryPicker
        visible={visible && picking}
        allowNone
        selected={categoryId}
        onClose={() => setPicking(false)}
        onPick={(id) => {
          setCategoryId(id);
          setPicking(false);
        }}
      />
    </>
  );
}
