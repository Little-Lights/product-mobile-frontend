import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import type { PickQuestion } from '@/features/games/lib/game-content';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

const pond = require('../../../../assets/optimized/games/pond-water.webp');

export function FloatSinkBoard({
  question,
  hintOn,
  pickedId,
  solved,
  tryAgain,
  paused,
  onPick,
}: {
  question: PickQuestion;
  hintOn: boolean;
  pickedId: string | null;
  solved: boolean;
  tryAgain: boolean;
  paused: boolean;
  onPick: (id: string) => void;
}) {
  const item = question.floatItem;
  const judge = question.answerId === 'float' || question.answerId === 'sink';
  const [drift] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(judge ? item : undefined);

  useEffect(() => {
    if (!solved || !shown) return;
    Animated.timing(drift, { toValue: shown.floats ? 24 : 92, duration: 700, useNativeDriver: true }).start();
  }, [solved, shown, drift]);

  const choose = (id: string) => {
    if (paused || solved) return;
    if (!judge && id === question.answerId) {
      const picked = question.choices.find((choice) => choice.id === id);
      const floats = question.prompt.toLowerCase().includes('float');
      if (picked) {
        setShown({
          id: picked.id,
          label: picked.label,
          art: picked.art ?? item?.art ?? pond,
          floats,
          why: question.success ?? '',
        });
      }
    }
    onPick(id);
  };

  return (
    <View style={{ marginTop: 8, alignItems: 'center' }}>
      <View style={{ width: 280, height: 194, alignItems: 'center', justifyContent: 'flex-end' }}>
        {shown?.art ? (
          <Animated.View style={{ transform: [{ translateY: drift }], marginBottom: 8, zIndex: 1 }}>
            <Image accessible accessibilityLabel={shown.label} source={shown.art} style={{ width: 84, height: 84 }} contentFit="contain" />
          </Animated.View>
        ) : null}
        <Image source={pond} style={{ width: 280, height: 92, borderRadius: 20 }} contentFit="cover" />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
        {question.choices.map((choice) => {
          const isAnswer = choice.id === question.answerId;
          const highlight = (hintOn && isAnswer) || (solved && pickedId === choice.id);
          const dim = pickedId === choice.id && tryAgain && !solved;
          return (
            <Pressable
              key={choice.id}
              accessibilityRole="button"
              accessibilityLabel={choice.label}
              onPress={() => choose(choice.id)}
              style={{
                minWidth: judge ? 120 : 88,
                minHeight: judge ? 64 : 108,
                borderRadius: 22,
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderWidth: highlight ? 3 : 1,
                borderColor: highlight ? '#E2A23B' : parent.color.border,
                opacity: dim ? 0.45 : 1,
                ...shadow('e1'),
              }}>
              {judge ? <Text style={{ fontSize: 34 }}>{choice.id === 'float' ? '↑' : '↓'}</Text> : null}
              {choice.art ? <Image source={choice.art} style={{ width: 64, height: 64 }} contentFit="contain" /> : null}
              <Text style={{ ...geist('700'), fontSize: judge ? 22 : 13, color: parent.color.ink, marginTop: choice.art ? 4 : 0 }}>{choice.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
