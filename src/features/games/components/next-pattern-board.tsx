import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import type { PickQuestion } from '@/features/games/lib/game-content';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

export function NextPatternBoard({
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
  const sequence = question.sequence ?? [];
  return (
    <View style={{ marginTop: 10, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, flexWrap: 'wrap', maxWidth: 340 }}>
        {sequence.map((slot, index) => (
          <View
            key={`seq-${index}`}
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              backgroundColor: slot ? '#FFFFFF' : '#FFF1C9',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: slot ? 1 : 3,
              borderColor: slot ? parent.color.border : '#E2A23B',
              ...shadow('e1'),
            }}>
            {slot?.art ? <Image source={slot.art} style={{ width: 40, height: 40 }} contentFit="contain" /> : null}
            {slot && !slot.art ? <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>{slot.label}</Text> : null}
            {!slot ? <Text style={{ ...geist('700'), fontSize: 26, color: '#8A5A00' }}>?</Text> : null}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
        {question.choices.map((choice) => {
          const isAnswer = choice.id === question.answerId;
          const highlight = (hintOn && isAnswer) || (solved && pickedId === choice.id);
          const dim = pickedId === choice.id && tryAgain && !solved;
          return (
            <Pressable
              key={choice.id}
              accessibilityRole="button"
              accessibilityLabel={choice.label}
              onPress={() => {
                if (!paused) onPick(choice.id);
              }}
              style={{
                width: 88,
                minHeight: 96,
                borderRadius: 20,
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 8,
                borderWidth: highlight ? 3 : 1,
                borderColor: highlight ? '#E2A23B' : parent.color.border,
                opacity: dim ? 0.45 : 1,
                ...shadow('e1'),
              }}>
              {choice.art ? <Image source={choice.art} style={{ width: 56, height: 56 }} contentFit="contain" /> : (
                <Text style={{ ...geist('700'), fontSize: 32, color: '#2E6B3A' }}>{choice.label}</Text>
              )}
              {choice.art ? (
                <Text style={{ ...geist('700'), fontSize: 12, color: parent.color.ink, marginTop: 4 }}>{choice.label}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
