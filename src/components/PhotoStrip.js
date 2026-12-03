import { useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { addPhotos } from '../photos';
import { COLORS, Icon, styles, tap } from '../ui';

/** Photos on a note: thumbnails, add from camera or gallery, tap to view, long-press to remove. */
export function PhotoStrip({ photos, onChange }) {
  const [viewing, setViewing] = useState(null);
  // photos restored from another phone's backup point at files that aren't here
  const [missing, setMissing] = useState(() => new Set());

  const add = async (source) => {
    tap();
    try {
      const added = await addPhotos(source);
      if (added.length) onChange([...photos, ...added]);
    } catch (e) {
      Alert.alert('Could not add the photo', String(e?.message ?? e));
    }
  };

  const remove = (uri) =>
    Alert.alert('Remove photo?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => onChange(photos.filter((p) => p !== uri)) },
    ]);

  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>Photos</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {photos.map((uri) => (
          <Pressable key={uri} onPress={() => !missing.has(uri) && setViewing(uri)} onLongPress={() => remove(uri)}>
            {missing.has(uri) ? (
              <View style={[thumb, { alignItems: 'center', justifyContent: 'center' }]}>
                <Icon name="image-outline" size={22} color={COLORS.muted} />
                <Text style={[styles.muted, { fontSize: 11 }]}>Missing</Text>
              </View>
            ) : (
              <Image source={{ uri }} style={thumb} onError={() => setMissing((s) => new Set(s).add(uri))} />
            )}
          </Pressable>
        ))}
        <Pressable onPress={() => add('camera')} style={[thumb, addBox]}>
          <Icon name="camera-outline" size={22} color={COLORS.soft} />
          <Text style={[styles.muted, { fontSize: 11 }]}>Camera</Text>
        </Pressable>
        <Pressable onPress={() => add('library')} style={[thumb, addBox]}>
          <Icon name="images-outline" size={22} color={COLORS.soft} />
          <Text style={[styles.muted, { fontSize: 11 }]}>Gallery</Text>
        </Pressable>
      </ScrollView>
      {photos.length ? <Text style={styles.muted}>Tap to view, hold to remove. Saved when you tap Save.</Text> : null}

      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)} statusBarTranslucent>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' }} onPress={() => setViewing(null)}>
          {viewing ? <Image source={{ uri: viewing }} style={{ width: '100%', height: '80%' }} resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}

const thumb = { width: 84, height: 84, borderRadius: 16, backgroundColor: COLORS.cardHi };
const addBox = { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: COLORS.raised, backgroundColor: 'transparent' };
