import { GameImage as Image } from './game-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { TraceEngine } from '@/features/games/components/trace-engine';
import type { TraceQuestion } from '@/features/games/lib/game-content';
import { letterStrokes } from '@/features/games/lib/stroke-paths';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

/** Trace a letter with stroke order, a green start dot, and painted ink. */
export function TraceBoard({
  question,
  hintOn,
  paused,
  onPrompt,
  onComplete,
}: {
  question: TraceQuestion;
  hintOn: boolean;
  paused: boolean;
  onPrompt: (line: string) => void;
  onComplete: () => void;
}) {
  const letters = question.letters && question.letters.length > 0 ? question.letters : [question.letter];
  const [letterIndex, setLetterIndex] = useState(0);
  const [celebrate, setCelebrate] = useState(false);
  const current = letters[letterIndex] ?? question.letter;
  const strokes = letters.length > 1 ? letterStrokes(current) : question.strokes && question.strokes.length > 0 ? question.strokes : letterStrokes(question.letter);
  const pictureWord = question.word;
  const cheer =
    question.letter.toUpperCase() === 'X' ? 'Fox ends with X!' : pictureWord && question.letter.length === 1 && !question.letters
      ? `${question.letter.toUpperCase()} is for ${pictureWord}!`
      : pictureWord
        ? `Yes! ${pictureWord}!`
        : question.success;

  const finishLetter = () => {
    if (letterIndex + 1 < letters.length) {
      setLetterIndex((value) => value + 1);
      return;
    }
    setCelebrate(true);
    onPrompt(cheer);
  };

  if (celebrate) {
    return (
      <View
        style={{
          marginTop: 16,
          alignSelf: 'center',
          backgroundColor: 'rgba(255, 252, 244, 0.94)',
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#E8D7B8',
          paddingHorizontal: 20,
          paddingVertical: 16,
          alignItems: 'center',
          minWidth: 240,
        }}>
        {question.picture ? <Image accessible accessibilityLabel={question.word} source={question.picture} style={{ width: 120, height: 120 }} contentFit="contain" /> : null}
        <Text style={{ ...geist('700'), fontSize: 24, color: parent.color.ink, marginTop: 8, textAlign: 'center' }}>{cheer}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next"
          onPress={onComplete}
          style={{
            marginTop: 14,
            height: 48,
            paddingHorizontal: 24,
            borderRadius: 24,
            backgroundColor: '#3E8E5A',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('700'), fontSize: 18, color: '#FFFFFF' }}>Next  →</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ alignItems: 'center' }}>
      {question.picture ? <Image accessible accessibilityLabel={question.word} source={question.picture} style={{ width: 64, height: 64, marginTop: 8 }} contentFit="contain" /> : null}
      {question.word ? (
        <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink, marginTop: 4 }}>
          {letters.length > 1 ? letters.join('  ') : question.word}
        </Text>
      ) : null}
      <TraceEngine
        key={`${question.key}-${current}-${letterIndex}`}
        strokes={strokes}
        label={current}
        guide={question.guide ?? 'full'}
        hintOn={hintOn}
        paused={paused}
        onDecorate={question.decorate ? () => onPrompt('Draw or tap to add your own details.') : undefined}
        onComplete={question.decorate ? onComplete : finishLetter}
      />
    </View>
  );
}
