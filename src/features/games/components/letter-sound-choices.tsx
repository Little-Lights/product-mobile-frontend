import { View } from 'react-native';

import { LargeTile } from '@/features/games/components/large-tile';
import type { PickQuestion } from '@/features/games/lib/game-content';

export function LetterSoundChoices({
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
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 28, flexWrap: 'wrap' }}>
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
            disabled={paused}
            fontSize={36}
            minSize={84}
            onPress={() => {
              if (!paused) onPick(choice.id);
            }}
          />
        );
      })}
    </View>
  );
}
