import { Image } from 'expo-image';
import { useAudioPlayer } from 'expo-audio';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Animated, Pressable, View } from 'react-native';

import type { PairsQuestion } from '@/features/games/lib/game-content';
import { speak } from '@/shared/speech';
import { Text } from '@/theme/text';
import { geist, shadow } from '@/theme/tokens';

const leafBack = require('../../../../assets/images/games/garden-leaf-back.png');
const chime = require('../../../../assets/sounds/match-chime.wav');

function shuffleCards<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function MemoryCard({
  faceUp,
  matched,
  hint,
  label,
  art,
  size,
  artSize,
  onPress,
}: {
  faceUp: boolean;
  matched: boolean;
  hint: boolean;
  label: string;
  art: PairsQuestion['cards'][number]['art'];
  size: number;
  artSize: number;
  onPress: () => void;
}) {
  const [flip] = useState(() => new Animated.Value(faceUp ? 1 : 0));
  const [bounce] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.timing(flip, { toValue: faceUp ? 1 : 0, duration: 220, useNativeDriver: true }).start();
  }, [faceUp, flip]);

  useEffect(() => {
    if (!matched) return;
    Animated.sequence([
      Animated.timing(bounce, { toValue: 1.08, duration: 120, useNativeDriver: true }),
      Animated.timing(bounce, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();
  }, [matched, bounce]);

  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const backRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={faceUp ? label : 'Hidden card'} onPress={onPress}>
      <Animated.View style={{ width: size, height: size, transform: [{ scale: bounce }] }}>
        <Animated.View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: 16,
            overflow: 'hidden',
            backfaceVisibility: 'hidden',
            transform: [{ rotateY: backRotate }],
            borderWidth: hint ? 3 : 2,
            borderColor: hint ? '#E2A23B' : '#FFFFFF',
            ...shadow('e1'),
          }}>
          <Image source={leafBack} style={{ width: size, height: size }} contentFit="cover" />
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: 16,
            overflow: 'hidden',
            backgroundColor: '#FFFDF8',
            alignItems: 'center',
            justifyContent: 'center',
            backfaceVisibility: 'hidden',
            transform: [{ rotateY: frontRotate }],
            borderWidth: matched || hint ? 3 : 2,
            borderColor: matched ? '#E2A23B' : hint ? '#E2A23B' : '#FFFFFF',
            ...shadow('e1'),
          }}>
          <Image source={art} style={{ width: artSize, height: artSize }} contentFit="contain" />
          <Text numberOfLines={1} style={{ ...geist('700'), fontSize: size < 80 ? 10 : 12, color: '#3E2A14', marginTop: 2 }}>
            {label}
          </Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export function MemoryGardenBoard({
  question,
  hintOn,
  paused,
  locked,
  onMatch,
  onMismatch,
}: {
  question: PairsQuestion;
  hintOn: boolean;
  paused: boolean;
  locked: boolean;
  onMatch: (matchedPairs: number, totalPairs: number) => void;
  onMismatch: () => void;
}) {
  const cards = useMemo(() => shuffleCards(question.cards), [question.cards]);
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const busy = useRef(false);
  const player = useAudioPlayer(chime);
  const totalPairs = question.cards.length / 2;
  const unmatched = cards.filter((card) => !matched.includes(card.pairId));
  const hintPair = unmatched[0]?.pairId ?? null;
  const sixteen = cards.length >= 16;
  const twelve = cards.length >= 12;
  const cardSize = sixteen ? 74 : twelve ? 78 : 108;
  const gap = sixteen ? 8 : 10;
  const artSize = sixteen ? 40 : twelve ? 44 : 64;

  useEffect(() => {
    return () => {
      busy.current = false;
    };
  }, []);

  const tap = (cardId: string, pairId: string, label: string) => {
    if (paused || locked || busy.current) return;
    if (matched.includes(pairId) || open.includes(cardId)) return;
    speak(label, { force: true });
    if (open.length === 0) {
      setOpen([cardId]);
      return;
    }
    const first = cards.find((card) => card.id === open[0]);
    if (!first) return;
    setMoves((value) => value + 1);
    setOpen([first.id, cardId]);
    busy.current = true;
    if (first.pairId === pairId) {
      const nextMatched = [...matched, pairId];
      setMatched(nextMatched);
      setOpen([]);
      busy.current = false;
      player.seekTo(0);
      player.play();
      onMatch(nextMatched.length, totalPairs);
      return;
    }
    onMismatch();
    setTimeout(() => {
      setOpen([]);
      busy.current = false;
    }, 900);
  };

  return (
    <View style={{ marginTop: 8, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        {question.theme ? (
          <View style={{ backgroundColor: '#FFFDF8', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: '#E8D7B8' }}>
            <Text style={{ ...geist('700'), fontSize: 14, color: '#3E2A14' }}>{question.theme}</Text>
          </View>
        ) : null}
        <View style={{ backgroundColor: '#FFF1C9', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Text style={{ ...geist('700'), fontSize: 14, color: '#8A5A00' }}>Moves: {moves}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap, maxWidth: sixteen ? 328 : 340 }}>
        {cards.map((card) => {
          const faceUp = matched.includes(card.pairId) || open.includes(card.id);
          const matchedCard = matched.includes(card.pairId);
          const hintCard = hintOn && hintPair === card.pairId && !matchedCard;
          return (
            <MemoryCard
              key={card.id}
              faceUp={faceUp}
              matched={matchedCard}
              hint={hintCard}
              label={card.label}
              art={card.art}
              size={cardSize}
              artSize={artSize}
              onPress={() => tap(card.id, card.pairId, card.label)}
            />
          );
        })}
      </View>
    </View>
  );
}
