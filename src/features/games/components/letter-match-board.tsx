import { View } from 'react-native';

import { LargeTile } from '@/features/games/components/large-tile';
import type { PickQuestion } from '@/features/games/lib/game-content';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

export function LetterMatchBoard({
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
  const big = question.heroLetter ?? question.answerId.toUpperCase();
  const little = question.answerId;

  return (
    <View style={{ marginTop: 12, alignItems: 'center' }}>
      <View
        style={{
          backgroundColor: 'rgba(255, 252, 244, 0.92)',
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#E8D7B8',
          paddingHorizontal: 28,
          paddingVertical: 16,
          alignItems: 'center',
          minWidth: 180,
        }}>
        {solved ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 16 }}>
            <Text style={{ ...geist('700'), fontSize: 72, color: '#B4532C', lineHeight: 80 }}>{big}</Text>
            <Text style={{ ...geist('700'), fontSize: 56, color: parent.color.ink, lineHeight: 68 }}>{little}</Text>
          </View>
        ) : (
          <Text style={{ ...geist('700'), fontSize: 72, color: '#B4532C', lineHeight: 80 }}>{big}</Text>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
        {question.choices.map((choice) => {
          const isAnswer = choice.id === question.answerId;
          const highlight = (hintOn && isAnswer) || (solved && pickedId === choice.id);
          const dim = pickedId === choice.id && tryAgain && !solved;
          return (
            <LargeTile
              key={choice.id}
              label={choice.label}
              highlight={highlight}
              dim={dim}
              disabled={paused || solved}
              fontSize={36}
              minSize={84}
              onPress={() => {
                if (!paused) onPick(choice.id);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
