import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { INTRO_CARDS, isFreshInstall } from '../intro.js';
import { dataCounts, listCategories } from '../repo';
import { Btn, COLORS, styles, Tile } from '../ui';

const SEEN_KEY = 'introSeen';

async function markSeen() {
  try {
    await AsyncStorage.setItem(SEEN_KEY, '1');
  } catch {
    // worst case the intro shows once more
  }
}

/** Three short cards on the very first launch; skippable and never shown again. */
export function Intro() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        if (await AsyncStorage.getItem(SEEN_KEY)) return;
        const [categories, counts] = await Promise.all([listCategories(), dataCounts()]);
        if (isFreshInstall({ categories, ...counts })) setVisible(true);
        else await markSeen(); // already in use (e.g. after an update): skip it for good
      } catch {
        // no intro is better than a broken first launch
      }
    })();
  }, []);

  const close = () => {
    setVisible(false);
    markSeen();
  };

  const card = INTRO_CARDS[step];
  const last = step === INTRO_CARDS.length - 1;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={[styles.root, { padding: 24, paddingTop: 64, justifyContent: 'space-between' }]}>
        <Pressable onPress={close} hitSlop={12} style={{ alignSelf: 'flex-end' }}>
          <Text style={styles.sectionAction}>Skip</Text>
        </Pressable>
        <View style={{ gap: 18 }}>
          <Tile icon={card.icon} color={card.color} size={72} />
          <Text style={styles.title}>{card.title}</Text>
          <Text style={[styles.soft, { fontSize: 17, lineHeight: 25 }]}>{card.text}</Text>
        </View>
        <View style={{ gap: 18, paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
            {INTRO_CARDS.map((c, i) => (
              <View key={c.title} style={{ width: i === step ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === step ? COLORS.text : COLORS.raised }} />
            ))}
          </View>
          <Btn label={last ? 'Get started' : 'Next'} color={COLORS.blue} onPress={() => (last ? close() : setStep(step + 1))} />
        </View>
      </View>
    </Modal>
  );
}
