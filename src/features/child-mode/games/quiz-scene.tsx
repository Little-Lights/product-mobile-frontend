import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';

import type { GameQuestion } from '@/api/schemas';
import { ScorePill, ShakeBox } from '@/features/child-mode/games/play-games';
import { FreehandDrawingPad } from '@/features/child-mode/games/trace-game';
import { KidBody, KidButton, kidAcc, kidInk, usePx } from '@/features/child-mode/components/kit';
import { shuffleArray } from '@/features/child-mode/lib/live-questions';
import { speak, stopSpeaking } from '@/features/child-mode/lib/speech';
import { isChoiceQuestion, questionKind } from '@/features/learn/lib/question-kind';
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
  onDrawDone,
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
  onDrawDone?: () => void;
}) {
  const px = usePx();
  const kind = questionKind(question);
  const options = useMemo(() => shuffleArray(question.options ?? []), [question.options]);
  const letterTiles = useMemo(
    () =>
      shuffleArray((question.letters ?? []).map((letter) => letter.trim().toUpperCase()).filter(Boolean)).map(
        (letter, idx) => ({ id: idx, letter }),
      ),
    [question.letters],
  );
  const [typed, setTyped] = useState('');
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [hasInk, setHasInk] = useState(false);
  const [typedId, setTypedId] = useState(question.id);
  const [failed, setFailed] = useState(false);
  const prompt = useMemo(
    () => question.text?.trim() || (kind === 'IMAGE_GUESS' ? 'What is this?' : kind === 'DRAWING' ? 'Draw it here!' : 'Which one?'),
    [kind, question.text],
  );
  const picture = mediaUrl(question.image_url);
  const grid = options.length >= 2 && options.length <= 4;
  const choice = isChoiceQuestion(kind);

  if (typedId !== question.id) {
    setTypedId(question.id);
    setTyped('');
    setPickedIds([]);
    setHasInk(false);
    setFailed(false);
  }

  useEffect(() => {
    speak(prompt);
    return () => stopSpeaking();
  }, [prompt]);

  const spelled = pickedIds
    .map((id) => letterTiles.find((tile) => tile.id === id)?.letter ?? '')
    .join('');

  return (
    <View style={{ width: '100%', alignItems: 'center', paddingTop: px(2), paddingBottom: px(12), gap: px(10) }}>
      <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text
          style={{
            fontFamily: fontFamily.nunito,
            fontWeight: '800',
            fontSize: px(13),
            letterSpacing: 1,
            color: '#9A8E82',
          }}>
          {`${index + 1} OF ${total}`}
        </Text>
        <ScorePill score={score} burst={burst} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Read question aloud"
        onPress={() => speak(prompt)}
        style={{
          width: '100%',
          borderRadius: px(24),
          backgroundColor: '#FFFFFF',
          paddingHorizontal: px(16),
          paddingVertical: px(14),
          flexDirection: 'row',
          alignItems: 'center',
          gap: px(12),
          boxShadow: '0px 12px 24px -18px rgba(70,50,30,0.28)',
        }}>
        <SpeakerMark size={px(26)} />
        <Text
          style={{
            flex: 1,
            fontFamily: fontFamily.nunito,
            fontWeight: '800',
            fontSize: px(22),
            lineHeight: px(28),
            color: kidInk,
          }}>
          {prompt}
        </Text>
      </Pressable>

      {hintText ? <KidBody size={16}>{hintText}</KidBody> : null}

      {picture && kind !== 'DRAWING' && !failed ? (
        <View
          style={{
            width: '100%',
            height: kind === 'IMAGE_GUESS' ? px(220) : px(170),
            borderRadius: px(28),
            backgroundColor: '#FFFFFF',
            borderWidth: 4,
            borderColor: '#FFF3E4',
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Image
            source={{ uri: picture }}
            style={{ width: '100%', height: '100%' }}
            contentFit="contain"
            onError={() => setFailed(true)}
          />
        </View>
      ) : null}

      {choice && onPick ? (
        <View
          style={{
            width: '100%',
            flexDirection: grid ? 'row' : 'column',
            flexWrap: grid ? 'wrap' : 'nowrap',
            gap: px(10),
          }}>
          {options.map((option) => {
            const right = rightOption === option.id;
            const wrong = wrongOption === option.id;
            const glow = glowOption === option.id && !right;
            return (
              <ShakeBox
                key={option.id}
                token={wrong ? wrongTick : 0}
                style={grid ? { width: '47%', flexGrow: 1 } : { width: '100%' }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={option.text}
                  disabled={rightOption != null}
                  onPress={() => onPick(option.id)}
                  style={({ pressed }) => ({
                    width: '100%',
                    minHeight: px(76),
                    borderRadius: px(22),
                    backgroundColor: right ? '#E7F8F1' : glow ? '#FFF8E3' : wrong ? '#FDECEC' : '#FFFFFF',
                    borderWidth: 3,
                    borderColor: right ? '#3EAE7A' : glow ? '#F2B544' : wrong ? '#E2572F' : '#F1E8DC',
                    paddingHorizontal: px(14),
                    paddingVertical: px(12),
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: rightOption != null && !right ? 0.55 : 1,
                    transform: [{ scale: pressed && rightOption == null ? 0.98 : 1 }],
                  })}>
                  <Text
                    style={{
                      fontFamily: fontFamily.nunito,
                      fontWeight: '800',
                      fontSize: px(20),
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

      {kind === 'SPELLING' && letterTiles.length > 0 && onText ? (
        <View style={{ width: '100%', alignItems: 'center', gap: px(12) }}>
          <ShakeBox token={wrongOption != null ? wrongTick : 0}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: px(8) }}>
              {Array.from({ length: Math.max(pickedIds.length, Math.min(letterTiles.length, 6)) }, (_, slot) => {
                const letter = spelled[slot] ?? '';
                const active = slot === spelled.length && rightOption == null;
                return (
                  <View
                    key={slot}
                    style={{
                      width: px(52),
                      height: px(60),
                      borderRadius: px(16),
                      backgroundColor: rightOption != null ? '#E7F8F1' : '#FFFFFF',
                      borderWidth: 3,
                      borderColor: rightOption != null ? '#3EAE7A' : active ? kidAcc : '#E8DFD3',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(26), color: kidInk }}>
                      {letter}
                    </Text>
                  </View>
                );
              })}
            </View>
          </ShakeBox>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: px(8) }}>
            {letterTiles.map((tile) => {
              const used = pickedIds.includes(tile.id);
              return (
                <Pressable
                  key={tile.id}
                  accessibilityRole="button"
                  accessibilityLabel={tile.letter}
                  disabled={used || rightOption != null}
                  onPress={() => {
                    if (used || rightOption != null) return;
                    setPickedIds((current) => [...current, tile.id]);
                    speak(tile.letter);
                  }}
                  style={({ pressed }) => ({
                    width: px(56),
                    height: px(56),
                    borderRadius: px(16),
                    backgroundColor: used ? '#EAE3D8' : '#FFFFFF',
                    borderWidth: 2,
                    borderColor: used ? '#DDD4C6' : kidAcc,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: used ? 0.4 : 1,
                    transform: [{ scale: pressed && !used ? 0.96 : 1 }],
                  })}>
                  <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(24), color: kidInk }}>
                    {tile.letter}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: px(10) }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Backspace"
              disabled={rightOption != null || pickedIds.length === 0}
              onPress={() => setPickedIds((current) => current.slice(0, -1))}
              style={{
                height: px(46),
                paddingHorizontal: px(16),
                borderRadius: px(23),
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: rightOption != null || pickedIds.length === 0 ? 0.45 : 1,
              }}>
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: kidInk }}>Backspace</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear"
              disabled={rightOption != null || pickedIds.length === 0}
              onPress={() => setPickedIds([])}
              style={{
                height: px(46),
                paddingHorizontal: px(16),
                borderRadius: px(23),
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: rightOption != null || pickedIds.length === 0 ? 0.45 : 1,
              }}>
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: kidInk }}>Clear</Text>
            </Pressable>
          </View>

          <View style={{ width: '100%' }}>
            <KidButton
              label="Check"
              disabled={!spelled.trim() || rightOption != null}
              onPress={() => onText(spelled.trim())}
            />
          </View>
        </View>
      ) : null}

      {kind === 'SPELLING' && letterTiles.length === 0 && onText ? (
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

      {kind === 'DRAWING' && onDrawDone ? (
        <View style={{ width: '100%', alignItems: 'center', gap: px(12) }}>
          <FreehandDrawingPad
            key={question.id}
            disabled={rightOption != null}
            imageUrl={picture}
            onHasInkChange={setHasInk}
          />
          <View style={{ width: '100%' }}>
            <KidButton
              label="Done drawing"
              disabled={!hasInk || rightOption != null}
              onPress={onDrawDone}
            />
          </View>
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
