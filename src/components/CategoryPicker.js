import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { archivedIds, childrenMap, flatten, pathOf } from '../tree.js';
import { useData } from '../state';
import { COLORS, Icon, SearchBar, Sheet, styles, tap, Tile } from '../ui';

/**
 * Pick any category at any depth, shown as a tree: sub-categories sit indented under
 * their parent with a guide line, and parents can be expanded or collapsed. Typing
 * filters by full path ("golf fuel" finds Car › Golf 6 › Fuel) and shows the path.
 * `exclude` hides a category and its subtree (used when moving). `selected` is highlighted
 * and its parents start expanded.
 */
export function CategoryPicker({ visible, title = 'Choose a category', onPick, onClose, allowNone, noneLabel = 'Uncategorised', exclude, selected }) {
  const { categories } = useData();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(() => new Set());

  useEffect(() => {
    if (!visible) return;
    setQ('');
    // expand the path to the current choice; everything else starts collapsed
    setOpen(new Set(selected != null ? pathOf(categories, selected).map((c) => c.id) : []));
  }, [visible, selected, categories]);

  const kids = useMemo(() => childrenMap(categories), [categories]);
  const hidden = useMemo(() => {
    // archived spaces (and what's inside them) can't be picked
    const out = archivedIds(categories);
    if (exclude == null) return out;
    for (const f of flatten(categories)) {
      if (f.category.id === exclude || out.has(f.category.parent_id)) out.add(f.category.id);
    }
    return out;
  }, [categories, exclude]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = useMemo(
    () => (words.length ? flatten(categories).filter((f) => !hidden.has(f.category.id) && words.every((w) => f.label.toLowerCase().includes(w))) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [categories, hidden, q],
  );

  const pick = (id) => {
    tap();
    onPick(id);
  };
  const toggle = (id) => {
    tap();
    setOpen((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const renderTree = (parentId, depth) =>
    (kids.get(parentId) ?? [])
      .filter((c) => !hidden.has(c.id))
      .map((c) => {
        const children = (kids.get(c.id) ?? []).filter((k) => !hidden.has(k.id));
        const isOpen = open.has(c.id);
        return (
          <View key={c.id}>
            <TreeRow
              category={c}
              depth={depth}
              selected={c.id === selected}
              childCount={children.length}
              isOpen={isOpen}
              onPress={() => pick(c.id)}
              onToggle={() => toggle(c.id)}
            />
            {isOpen && children.length ? (
              <View style={{ marginLeft: 18 + depth * 22, borderLeftWidth: 2, borderLeftColor: c.color ? `${c.color}55` : COLORS.line }}>
                {renderTree(c.id, depth + 1)}
              </View>
            ) : null}
          </View>
        );
      });

  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <SearchBar value={q} onChangeText={setQ} placeholder="Search, e.g. “bmw fuel”" />
      <View>
        {allowNone && !words.length ? (
          <Pressable onPress={() => pick(null)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: COLORS.cardHi }]}>
            <Tile icon="remove-circle-outline" size={34} />
            <Text style={[styles.rowTitle, { flex: 1 }]}>{noneLabel}</Text>
            {selected === null ? <Icon name="checkmark" size={20} color={COLORS.accent} /> : null}
          </Pressable>
        ) : null}

        {words.length
          ? matches.map(({ category: c }) => {
              const path = pathOf(categories, c.id);
              return (
                <Pressable key={c.id} onPress={() => pick(c.id)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: COLORS.cardHi }]}>
                  <Tile emoji={c.emoji} color={c.color} size={34} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{c.name}</Text>
                    {path.length > 1 ? (
                      <Text style={styles.muted} numberOfLines={1}>
                        in {path.slice(0, -1).map((p) => p.name).join(' › ')}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })
          : renderTree(null, 0)}

        {words.length && !matches.length ? <Text style={[styles.muted, { padding: 12 }]}>No category matches “{q}”.</Text> : null}
      </View>
    </Sheet>
  );
}

function TreeRow({ category: c, depth, selected, childCount, isOpen, onPress, onToggle }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, { paddingLeft: 6 }, (pressed || selected) && { backgroundColor: COLORS.cardHi }]}
    >
      <Tile emoji={c.emoji} color={c.color} size={depth ? 30 : 36} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, depth === 0 && { fontWeight: '700' }]} numberOfLines={1}>
          {c.name}
        </Text>
        {childCount ? (
          <Text style={styles.muted}>
            {childCount} inside
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="checkmark" size={20} color={COLORS.accent} /> : null}
      {childCount ? (
        <Pressable onPress={onToggle} hitSlop={10} style={{ padding: 6, borderRadius: 12, backgroundColor: COLORS.cardHi }}>
          <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.soft} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
