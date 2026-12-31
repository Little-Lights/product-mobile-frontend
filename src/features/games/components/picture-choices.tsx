import { Image } from 'expo-image';
import { Pressable, View, useWindowDimensions } from 'react-native';

import type { PickQuestion } from '@/features/games/lib/game-content';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

const apple = require('../../../../assets/images/games/item-apple.png');

/** Picture World play cards: big pictures, hint glow on the answer, never red. */
export function PictureChoices({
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
  const { height, width } = useWindowDimensions();
  const compact = height <= 800 || question.choices.length >= 3;
  const cardW = Math.min(compact ? 92 : 104, Math.floor((width - 56) / Math.min(question.choices.length, 3)) - 8);
  const art = compact ? 60 : 76;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: compact ? 12 : 20, flexWrap: 'wrap' }}>
      {question.choices.map((choice) => {
        const isAnswer = choice.id === question.answerId;
        const highlight = (hintOn && isAnswer) || (solved && pickedId === choice.id);
        const dim = (pickedId === choice.id && tryAgain && !solved) || (hintOn && !isAnswer);
        return (
          <Pressable
            key={choice.id}
            accessibilityRole="button"
            accessibilityLabel={choice.label}
            onPress={() => {
              if (!paused) onPick(choice.id);
            }}
            style={{
              width: cardW,
              minHeight: compact ? 108 : 124,
              borderRadius: 22,
              backgroundColor: '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 12,
              paddingHorizontal: 8,
              borderWidth: highlight ? 3 : 1,
              borderColor: highlight ? '#E2A23B' : parent.color.border,
              opacity: dim ? 0.45 : 1,
              ...shadow('e1'),
            }}>
            {choice.count != null && choice.showNumber ? (
              <Text style={{ ...geist('700'), fontSize: 42, color: '#2E6B3A' }}>{choice.count}</Text>
            ) : choice.count != null ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 3, maxWidth: 84 }}>
                {Array.from({ length: choice.count }, (_, n) => (
                  <Image key={n} source={apple} style={{ width: choice.count && choice.count > 6 ? 18 : 22, height: choice.count && choice.count > 6 ? 18 : 22 }} contentFit="contain" />
                ))}
              </View>
            ) : choice.color ? (
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: choice.color }} />
            ) : choice.art ? (
              <Image
                source={choice.art}
                style={{ width: choice.artSize ?? art, height: choice.artSize ?? art }}
                contentFit="contain"
              />
            ) : null}
            {question.showLabels ? (
              <Text style={{ ...geist('700'), fontSize: 13, color: parent.color.ink, marginTop: 6 }}>{choice.label}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
