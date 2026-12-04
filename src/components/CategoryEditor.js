import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { centsToInput, parseAmount } from '../money.js';
import { canMove, descendantIds, pathLabel } from '../tree.js';
import { addCategory, deleteCategory, updateCategory } from '../repo';
import { useData } from '../state';
import { Btn, COLORS, Field, PALETTE, Sheet, styles, tint } from '../ui';
import { CategoryField } from './CategoryField';
import { CategoryPicker } from './CategoryPicker';

const EMOJIS = ['🚗', '🏍️', '🚲', '🏠', '🔧', '🛠️', '🍽️', '🛒', '🎮', '📱', '💻', '👕', '💊', '✈️', '🐶', '🎁', '⛽', '🛞', '🛡️', '📄'];

/** Create a category (under `parentId`), or rename / recolour / move / delete one. */
export function CategoryEditor({ visible, category, parentId = null, onClose, onDeleted }) {
  const { categories, settings, changed } = useData();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [parent, setParent] = useState(null);
  const [budget, setBudget] = useState('');
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const parentCat = categories.find((c) => c.id === (category?.parent_id ?? parentId));
    setName(category?.name ?? '');
    setEmoji(category?.emoji ?? '');
    setColor(category?.color ?? parentCat?.color ?? PALETTE[0]);
    setParent(category ? category.parent_id : parentId);
    setBudget(centsToInput(category?.budget_cents));
  }, [visible, category, parentId, categories]);

  const parentCat = categories.find((c) => c.id === parent);
  const budgetInvalid = budget.trim() !== '' && !parseAmount(budget);

  const save = async () => {
    if (!name.trim() || budgetInvalid) return;
    const budgetCents = parseAmount(budget);
    if (category) await updateCategory(category.id, { name, emoji, color, parentId: parent, budgetCents });
    else await addCategory({ parentId: parent, name, emoji, color, budgetCents });
    changed();
    onClose();
  };

  const remove = () => {
    const below = descendantIds(categories, category.id).length;
    Alert.alert(
      `Delete ${category.name}?`,
      `${below ? `Its ${below} sub-categor${below === 1 ? 'y' : 'ies'} and notes are deleted too. ` : 'Its notes are deleted too. '}Expenses are kept and moved to ${
        category.parent_id ? pathLabel(categories, category.parent_id) : 'Uncategorised'
      }.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteCategory(category.id);
            changed({ notes: true });
            onClose();
            onDeleted?.(category.parent_id);
          },
        },
      ],
    );
  };

  return (
    <>
      <Sheet visible={visible && !moving} title={category ? `Edit ${category.name}` : parentCat ? `New inside ${parentCat.name}` : 'New category'} onClose={onClose}>
        <Field label="Name" value={name} onChangeText={setName} autoFocus={!category} placeholder={parentCat ? `e.g. inside ${parentCat.name}: BMW, Fuel, Garden` : "e.g. Car, Home, Health, Documents"} />
        <Text style={styles.label}>Icon</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {EMOJIS.map((e) => (
            <Pressable key={e} onPress={() => setEmoji(e === emoji ? '' : e)} style={[styles.pill, e === emoji && styles.pillOn]}>
              <Text style={{ fontSize: 20 }}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="…or type any emoji" value={emoji} onChangeText={(t) => setEmoji([...t].slice(-2).join(''))} />
        <Text style={styles.label}>Colour</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {PALETTE.map((c) => (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c, borderWidth: c === color ? 3 : 0, borderColor: COLORS.text }}
            />
          ))}
        </View>
        <Field
          label={`Monthly budget (${settings.currency}, optional)`}
          value={budget}
          onChangeText={setBudget}
          keyboardType="decimal-pad"
          placeholder="No budget"
        />
        <Text style={styles.muted}>{budgetInvalid ? 'Enter an amount, or leave it empty.' : 'Covers everything inside this space. You’re told when a month goes over.'}</Text>
        <CategoryField label="Inside" value={parent} emptyLabel="Top level" onPress={() => setMoving(true)} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          {category ? <Btn label="Delete" color={tint(COLORS.red)} textColor={COLORS.red} onPress={remove} /> : null}
          <Btn label="Save" color={COLORS.blue} flex disabled={!name.trim() || budgetInvalid} onPress={save} />
        </View>
      </Sheet>
      <CategoryPicker
        visible={visible && moving}
        title="Move inside"
        allowNone
        noneLabel="Top level"
        exclude={category?.id}
        selected={parent}
        onClose={() => setMoving(false)}
        onPick={(id) => {
          if (!category || canMove(categories, category.id, id)) setParent(id);
          setMoving(false);
        }}
      />
    </>
  );
}
