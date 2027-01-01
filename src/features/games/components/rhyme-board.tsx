import { GameImage as Image } from './game-image';
import { Pressable, View } from 'react-native';

import type { PickQuestion } from '@/features/games/lib/game-content';
import { wordImage } from '@/features/games/lib/word-art';
import { speak } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

export function RhymeBoard({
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
  const cue = question.cue ?? '';

  return (
    <View style={{ marginTop: 12, alignItems: 'center' }}>
      <View
        style={{
          backgroundColor: 'rgba(255, 252, 244, 0.92)',
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#E8D7B8',
          paddingHorizontal: 16,
          paddingVertical: 12,
          alignItems: 'center',
        }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hear ${cue}`}
          onPress={() => {
            if (!paused && cue) speak(cue, { force: true });
          }}>
          {wordImage(cue) ? <Image source={wordImage(cue)!} style={{ width: 112, height: 112 }} contentFit="contain" /> : null}
        </Pressable>
        <Text style={{ ...geist('700'), fontSize: 28, color: parent.color.ink, marginTop: 4 }}>{cue}</Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
        {question.choices.map((choice) => {
          const isAnswer = choice.id === question.answerId;
          const highlight = (hintOn && isAnswer) || (solved && pickedId === choice.id);
          const dim = (pickedId === choice.id && tryAgain && !solved) || (hintOn && !isAnswer);
          return (
            <Pressable
              key={choice.id}
              accessibilityRole="button"
              accessibilityLabel={choice.label}
              disabled={paused || solved}
              onPress={() => {
                if (!paused) onPick(choice.id);
              }}
              onLongPress={() => {
                if (!paused) speak(choice.label, { force: true });
              }}
              style={{
                width: 124,
                minHeight: 108,
                borderRadius: 20,
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 8,
                borderWidth: highlight ? 3 : 1,
                borderColor: highlight ? '#E2A23B' : parent.color.border,
                opacity: dim ? 0.55 : 1,
                ...shadow('e1'),
              }}>
              {wordImage(choice.id) ? <Image source={wordImage(choice.id)!} style={{ width: 84, height: 84 }} contentFit="contain" /> : null}
              <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink, marginTop: 4 }}>{choice.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
