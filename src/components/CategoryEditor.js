import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { centsToInput, parseAmount } from '../money.js';
import { canMove, descendantIds, pathLabel } from '../tree.js';
import { templateFor } from '../templates.js';
import { NOTE_TYPES } from '../notes.js';
import { addCategory, deleteCategory, saveNote, setCategoryArchived, updateCategory } from '../repo';
import { useData } from '../state';
import { Btn, COLORS, Field, Icon, PALETTE, Sheet, styles, tap, tint } from '../ui';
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
  const [suggest, setSuggest] = useState(null); // { categoryId, name, template, picked: Set of indexes }

  // separate from the form reset below, which also re-runs when categories reload
  useEffect(() => {
    if (visible) setSuggest(null);
  }, [visible]);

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
  // empty or 0 means no budget
  const noBudget = budget.trim() === '' || /^0*([.,]0*)?$/.test(budget.trim());
  const budgetInvalid = !noBudget && !parseAmount(budget);

  const save = async () => {
    if (!name.trim() || budgetInvalid) return;
    const budgetCents = noBudget ? null : parseAmount(budget);
    if (category) await updateCategory(category.id, { name, emoji, color, parentId: parent, budgetCents });
    else {
      const id = await addCategory({ parentId: parent, name, emoji, color, budgetCents });
      const template = templateFor(name);
      if (template) {
        // a new car, home... gets its usual notes offered once
        changed();
        setSuggest({ categoryId: id, name: name.trim(), template, picked: new Set(template.notes.map((_, i) => i)) });
        return;
      }
    }
    changed();
    onClose();
  };

  const togglePick = (i) => {
    tap();
    setSuggest((s) => {
      const picked = new Set(s.picked);
      picked.has(i) ? picked.delete(i) : picked.add(i);
      return { ...s, picked };
    });
  };

  const addSuggested = async () => {
    for (const i of [...suggest.picked].sort((a, b) => a - b)) {
      await saveNote({ ...suggest.template.notes[i], category_id: suggest.categoryId });
    }
    changed({ notes: true });
    onClose();
  };

  const toggleArchived = async () => {
    await setCategoryArchived(category.id, !category.archived);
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
      <Sheet visible={visible && !!suggest} title={`Notes for ${suggest?.name ?? ''}?`} onClose={onClose}>
        <Text style={styles.muted}>Things most people keep for a {suggest?.template.label}. Pick the ones you want; dates can be filled in later.</Text>
        <View>
          {suggest?.template.notes.map((t, i) => (
            <Pressable key={t.title} onPress={() => togglePick(i)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: COLORS.cardHi }]}>
              <Icon name={suggest.picked.has(i) ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={suggest.picked.has(i) ? COLORS.accent : COLORS.label} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{t.title}</Text>
                <Text style={styles.muted}>{t.type === 'dated' ? `Date${t.repeat_months === 12 ? ', yearly' : ''}` : NOTE_TYPES[t.type].label}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn label="Skip" onPress={onClose} />
          <Btn label={`Add ${suggest?.picked.size ?? 0} notes`} color={COLORS.blue} flex disabled={!suggest?.picked.size} onPress={addSuggested} />
        </View>
      </Sheet>
      <Sheet visible={visible && !moving && !suggest} title={category ? `Edit ${category.name}` : parentCat ? `New inside ${parentCat.name}` : 'New category'} onClose={onClose}>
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
        <Text style={styles.muted}>{budgetInvalid ? 'Enter an amount, or leave it empty (or 0) for no budget.' : 'Covers everything inside this space. You’re told when a month goes over.'}</Text>
        <CategoryField label="Inside" value={parent} emptyLabel="Top level" onPress={() => setMoving(true)} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          {category ? <Btn label={category.archived ? 'Unarchive' : 'Archive'} onPress={toggleArchived} /> : null}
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
