import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';

import type { GameQuestion } from '@/api/schemas';
import { ScorePill, ShakeBox } from '@/features/kid/play-games';
import { KidBody, KidButton, kidAcc, kidInk, usePx } from '@/features/kid/kit';
import { speak, stopSpeaking } from '@/features/kid/speech';
import { isChoiceQuestion, questionKind } from '@/features/learn/question-kind';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

export function QuizScene({
  question,
  index,
  total,
  hintText,
  glowOption,
  wrongOption,
  rightOption,
  wrongTick,
  score,
  burst,
  onPick,
  onText,
}: {
  question: GameQuestion;
  index: number;
  total: number;
  hintText: string | null;
  glowOption: number | null;
  wrongOption: number | null;
  rightOption: number | null;
  wrongTick: number;
  score: number;
  burst: number;
  onPick?: (optionId: number) => void;
  onText?: (text: string) => void;
}) {
  const px = usePx();
  const kind = questionKind(question);
  const options = useMemo(() => question.options ?? [], [question.options]);
  const letters = question.letters ?? [];
  const [typed, setTyped] = useState('');
  const [typedId, setTypedId] = useState(question.id);
  const [failed, setFailed] = useState(false);
  const prompt = useMemo(() => question.text?.trim() || 'Which one?', [question.text]);
  const picture = kind === 'IMAGE_GUESS' ? mediaUrl(question.image_url) : null;
  const grid = options.length >= 2 && options.length <= 4;
  const choice = isChoiceQuestion(kind);
  if (typedId !== question.id) {
    setTypedId(question.id);
    setTyped('');
    setFailed(false);
  }

  useEffect(() => {
    speak(prompt);
    return () => stopSpeaking();
  }, [prompt]);

  return (
    <View style={{ width: '100%', alignItems: 'center', paddingTop: px(2), paddingBottom: px(12), gap: px(10) }}>
      <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1, color: '#E2572F' }}>
          {`QUESTION ${index + 1} OF ${Math.max(total, 1)}`}
        </Text>
        <ScorePill score={score} burst={burst} />
      </View>
      <View style={{ width: '100%', height: px(10), borderRadius: px(5), backgroundColor: 'rgba(255,255,255,0.72)', overflow: 'hidden' }}>
        <View
          style={{
            width: `${Math.max(8, ((index + 1) / Math.max(total, 1)) * 100)}%`,
            height: '100%',
            borderRadius: px(5),
            backgroundColor: kidAcc,
          }}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Read question"
        onPress={() => speak(prompt)}
        style={{
          width: '100%',
          backgroundColor: '#FFFDF8',
          borderRadius: px(24),
          paddingVertical: px(12),
          paddingHorizontal: px(14),
          flexDirection: 'row',
          alignItems: 'center',
          gap: px(10),
          boxShadow: '0px 12px 28px -18px rgba(70,50,30,0.35)',
        }}>
        <Text style={{ flex: 1, fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(22), lineHeight: px(27), color: kidInk }}>
          {prompt}
        </Text>
        <SpeakerMark size={px(24)} />
      </Pressable>

      {picture && !failed ? (
        <View
          style={{
            width: '100%',
            height: px(128),
            borderRadius: px(24),
            overflow: 'hidden',
            backgroundColor: '#FFF6EA',
            alignItems: 'center',
            justifyContent: 'center',
            padding: px(8),
          }}>
          <Image
            source={{ uri: picture }}
            recyclingKey={`q-${question.id}`}
            accessibilityLabel={prompt}
            style={{ width: '100%', height: '100%' }}
            contentFit="contain"
            transition={160}
            onError={() => setFailed(true)}
          />
        </View>
      ) : null}

      {hintText ? <KidBody size={17}>{hintText}</KidBody> : null}
      {rightOption != null ? (
        <KidBody size={17}>{index >= total - 1 ? 'Yes! Great job! Tap Finish to continue.' : 'Yes! Great job! Tap Next to continue.'}</KidBody>
      ) : null}
      {wrongOption != null && rightOption == null ? <KidBody size={17}>Try again.</KidBody> : null}

      {choice && onPick ? (
        <View
          style={{
            width: '100%',
            flexDirection: grid ? 'row' : 'column',
            flexWrap: grid ? 'wrap' : 'nowrap',
            gap: px(10),
            justifyContent: 'center',
          }}>
          {options.map((option) => {
            const glow = glowOption === option.id;
            const wrong = wrongOption === option.id;
            const right = rightOption === option.id;
            return (
              <ShakeBox key={option.id} token={wrong ? wrongTick : 0} style={{ width: grid ? '47%' : '100%', flexGrow: grid ? 1 : 0 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={option.text}
                  disabled={rightOption != null}
                  onPress={() => onPick(option.id)}
                  style={{
                    width: '100%',
                    minHeight: px(72),
                    borderRadius: px(24),
                    backgroundColor: right ? '#E7F6EF' : wrong ? '#FDE8E4' : glow ? '#FFF6E8' : '#FFFFFF',
                    borderWidth: glow || wrong || right ? 2.5 : 0,
                    borderColor: right ? '#3EAE7A' : wrong ? '#C4513A' : kidAcc,
                    opacity: rightOption != null && !right ? 0.55 : 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: px(14),
                    paddingHorizontal: px(12),
                    boxShadow: glow
                      ? '0px 0px 0px 4px rgba(236,106,76,0.18), 0px 16px 30px -18px rgba(70,50,30,0.35)'
                      : '0px 16px 30px -18px rgba(70,50,30,0.28)',
                  }}>
                  <Text
                    style={{
                      fontFamily: fontFamily.nunito,
                      fontWeight: '800',
                      fontSize: px(grid ? 16 : 20),
                      lineHeight: px(grid ? 20 : 24),
                      color: kidInk,
                      textAlign: 'center',
                    }}>
                    {option.text}
                  </Text>
                </Pressable>
              </ShakeBox>
            );
          })}
        </View>
      ) : null}

      {kind === 'SPELLING' && onText && letters.length > 0 ? (
        <View style={{ width: '100%', gap: px(12) }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: px(8) }}>
            {Array.from({ length: Math.max(typed.length, 1) }, (_, slot) => (
              <View
                key={slot}
                style={{
                  width: px(42),
                  height: px(52),
                  borderRadius: px(12),
                  backgroundColor: '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1.5,
                  borderColor: '#EEE6DA',
                }}>
                <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(24), color: kidInk }}>
                  {typed[slot] ?? ''}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: px(8), justifyContent: 'center' }}>
            {letters.map((letter, slot) => (
              <Pressable
                key={`${letter}-${slot}`}
                accessibilityRole="button"
                accessibilityLabel={letter}
                onPress={() => setTyped((value) => value + letter)}
                style={{
                  width: px(52),
                  height: px(52),
                  borderRadius: px(14),
                  backgroundColor: '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(22), color: kidInk }}>{letter}</Text>
              </Pressable>
            ))}
          </View>
          <KidButton label="Next" disabled={!typed.trim()} onPress={() => onText(typed.trim())} />
        </View>
      ) : null}

      {(kind === 'DRAWING' || (kind === 'SPELLING' && letters.length === 0)) && onText ? (
        <View style={{ width: '100%', gap: px(10) }}>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            editable={rightOption == null}
            placeholder="Write your answer"
            placeholderTextColor="#B3A99D"
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              width: '100%',
              minHeight: px(56),
              borderRadius: px(18),
              backgroundColor: '#FFFFFF',
              paddingHorizontal: px(16),
              fontFamily: fontFamily.nunito,
              fontWeight: '800',
              fontSize: px(20),
              color: kidInk,
            }}
          />
          <KidButton label="Check" disabled={!typed.trim() || rightOption != null} onPress={() => onText(typed.trim())} />
        </View>
      ) : null}
    </View>
  );
}

function SpeakerMark({ size }: { size: number }) {
  return (
    <View
      style={{
        width: size + 10,
        height: size + 10,
        borderRadius: (size + 10) / 2,
        backgroundColor: kidAcc,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24">
        <Path d="M3 9.5h4l5-4.5v14l-5-4.5H3z" fill="#fff" />
        <Path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#fff" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      </Svg>
    </View>
  );
}
