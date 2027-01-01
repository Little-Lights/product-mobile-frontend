import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { WordPicture } from '@/features/games/components/word-picture';
import type { OrderQuestion } from '@/features/games/lib/game-content';
import { speak } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

export function WordBuilderBoard({
  question,
  hintOn,
  paused,
  onWrong,
  onComplete,
}: {
  question: OrderQuestion;
  hintOn: boolean;
  paused: boolean;
  onWrong: () => void;
  onComplete: () => void;
}) {
  const word = question.word ?? question.order.map((id) => question.choices.find((choice) => choice.id === id)?.label ?? '').join('');
  const [placed, setPlaced] = useState<(string | null)[]>(() => question.order.map(() => null));
  const [used, setUsed] = useState<string[]>([]);
  const [shake] = useState(() => new Animated.Value(0));
  const [wrongSlots, setWrongSlots] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);

  const nextEmpty = placed.findIndex((id) => id == null);

  const bumpShake = () => {
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 6, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const sayWord = () => {
    if (!paused) speak(`Build the word ${word}!`, { force: true });
  };

  const place = (id: string) => {
    if (paused || solved || used.includes(id) || nextEmpty < 0) return;
    const nextPlaced = [...placed];
    nextPlaced[nextEmpty] = id;
    const nextUsed = [...used, id];
    setPlaced(nextPlaced);
    setUsed(nextUsed);
    if (nextPlaced.some((slot) => slot == null)) return;

    const wrong = nextPlaced.flatMap((slot, index) => (question.choices.find(choice => choice.id === slot)?.label === word[index] ? [] : [index]));
    if (wrong.length === 0) {
      setSolved(true);
      onComplete();
      return;
    }
    setWrongSlots(wrong);
    bumpShake();
    const spelled = word.split('').join(' - ').toUpperCase();
    speak(`Listen: ${spelled}!`);
    onWrong();
    setTimeout(() => {
      setPlaced((rows) => rows.map((slot, index) => (wrong.includes(index) ? null : slot)));
      setUsed((rows) => rows.filter((choiceId) => !wrong.some((index) => nextPlaced[index] === choiceId)));
      setWrongSlots([]);
    }, 520);
  };

  const undo = () => {
    if (paused || solved || wrongSlots.length || used.length === 0) return;
    const last = used[used.length - 1]!;
    setUsed((rows) => rows.slice(0, -1));
    setPlaced((rows) => {
      const next = [...rows];
      const index = next.lastIndexOf(last);
      if (index >= 0) next[index] = null;
      return next;
    });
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
        <Pressable accessibilityRole="button" accessibilityLabel={`Build the word ${word}`} onPress={sayWord}>
          <WordPicture word={word} size={112} />
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
          {placed.map((id, index) => {
            const choice = question.choices.find((row) => row.id === id);
            const wrong = wrongSlots.includes(index);
            return (
              <Animated.View
                key={`slot-${index}`}
                style={{
                  width: 53,
                  height: 64,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: solved ? '#FFF1C4' : '#FFFFFF',
                  borderWidth: 2,
                  borderColor: solved ? '#E2A23B' : wrong ? '#E2A23B' : '#C4A574',
                  transform: wrong ? [{ translateX: shake }] : undefined,
                }}>
                <Text style={{ ...geist('700'), fontSize: 34, color: parent.color.ink }}>{choice?.label ?? ''}</Text>
              </Animated.View>
            );
          })}
        </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo"
            onPress={undo}
            style={{
              height: 46, marginTop: 6,
              paddingHorizontal: 12,
              borderRadius: 18,
              backgroundColor: '#FFFDF8',
              borderWidth: 1,
              borderColor: '#E8D7B8',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('700'), fontSize: 14, color: parent.color.ink }}>Undo</Text>
          </Pressable>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
        {question.choices.map((choice) => {
          const taken = used.includes(choice.id);
          const highlight = hintOn && !taken && choice.label === word[nextEmpty];
          return (
            <Pressable
              key={choice.id}
              accessibilityRole="button"
              accessibilityLabel={taken ? 'Empty letter spot' : choice.label}
              disabled={paused || taken || solved}
              onPress={() => place(choice.id)}
              style={{
                width: 50,
                height: 64,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: taken ? '#F3E6D0' : '#FFFFFF',
                borderWidth: highlight ? 3 : 1,
                borderColor: highlight ? '#E2A23B' : parent.color.border,
                ...shadow('e1'),
              }}>
              {taken ? null : <Text style={{ ...geist('700'), fontSize: 34, color: parent.color.ink }}>{choice.label}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
