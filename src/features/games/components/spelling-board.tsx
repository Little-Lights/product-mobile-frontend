import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { LargeTile } from '@/features/games/components/large-tile';
import { WordPicture } from '@/features/games/components/word-picture';
import type { PickQuestion } from '@/features/games/lib/game-content';
import { speak } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

function titleWord(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function SpellingBoard({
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
  const word = question.word ?? '';
  const missingIndex = question.missingIndex ?? 0;
  const [pop] = useState(() => new Animated.Value(solved ? 1 : 0.4));

  useEffect(() => {
    if (!solved) {
      pop.setValue(0.4);
      return;
    }
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 6 }).start();
  }, [pop, solved]);

  const sayWord = () => {
    if (!paused && word) speak(`${titleWord(word)}!`, { force: true });
  };

  return (
    <View style={{ marginTop: 12, alignItems: 'center' }}>
      <View
        style={{
          backgroundColor: 'rgba(255, 252, 244, 0.92)',
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#E8D7B8',
          paddingHorizontal: 16,
          paddingVertical: 14,
          alignItems: 'center',
          minWidth: 240,
        }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Hear ${word}`} onPress={sayWord}>
          <WordPicture word={word} size={132} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          {word.split('').map((letter, index) => {
            const missing = index === missingIndex;
            const filled = missing && solved;
            return (
              <Animated.View
                key={`${word}-${index}`}
                style={{
                  width: 52,
                  height: 60,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: filled ? '#E2F0E7' : missing ? '#FFF1C4' : '#FFFFFF',
                  borderWidth: missing ? 3 : 1,
                  borderColor: filled ? '#3E8E5A' : missing ? '#E2A23B' : '#E7E1D6',
                  transform: filled ? [{ scale: pop }] : undefined,
                }}>
                <Text style={{ ...geist('700'), fontSize: 28, color: parent.color.ink }}>
                  {missing ? (filled ? letter : '?') : letter}
                </Text>
              </Animated.View>
            );
          })}
        </View>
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
              fontSize={32}
              minSize={80}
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
