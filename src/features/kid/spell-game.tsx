import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';

import { KidBack, KidLock, KidScreen, KidTitle, usePx } from '@/features/kid/kit';
import { FeedbackLine, GameProgress, GameScore, GameShake, gameDeep, gameInk, gameMint, gamePaper, gamePurple } from '@/features/kid/game-stage';
import { GameDone, HintButton, mixOrder, useAnswerPoints, usePayHint } from '@/features/kid/play-games';
import { speak, stopSpeaking } from '@/features/kid/speech';
import { sprite } from '@/features/kid/sprites';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

const hat = require('../../../assets/images/kid/games/hat.png') as ImageSource;
const sock = require('../../../assets/images/kid/games/sock.png') as ImageSource;
const boots = require('../../../assets/images/kid/games/boots.png') as ImageSource;

type SpellWord = { word: string; art: ImageSource; extras: string[] };

const words: SpellWord[] = [
  { word: 'HAT', art: hat, extras: ['P', 'S'] },
  { word: 'SOCK', art: sock, extras: ['A', 'E'] },
  { word: 'STAR', art: sprite.star, extras: ['P', 'N'] },
  { word: 'BOOTS', art: boots, extras: ['A', 'P'] },
];

type Tile = { id: number; letter: string };

function tilesFor(round: SpellWord): Tile[] {
  const letters = [...round.word.split(''), ...round.extras];
  return mixOrder(
    letters.map((letter, id) => ({ id, letter })),
    round.word.split('').reduce((sum, letter) => sum + letter.charCodeAt(0), 11),
  );
}

export function SpellGame() {
  const px = usePx();
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [shake, setShake] = useState(0);
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);
  const [hinted, setHinted] = useState(false);
  const hints = usePayHint('spell');
  const points = useAnswerPoints('spell');
  const wordAt = useRef(0);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = useRef(true);
  const round = words[index] ?? words[0];
  const tiles = useMemo(() => (round ? tilesFor(round) : []), [round]);
  const typed = picked.map((id) => tiles.find((tile) => tile.id === id)?.letter ?? '').join('');

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      if (wait.current) clearTimeout(wait.current);
    };
  }, []);

  useEffect(() => {
    if (done || !round) return;
    speak(`Spell ${round.word.toLowerCase()}`);
    return () => stopSpeaking();
  }, [done, index, round]);

  function tapTile(id: number) {
    if (!round || ready || picked.includes(id) || picked.length >= round.word.length) return;
    setPicked((current) => [...current, id]);
  }

  function undo() {
    if (ready) return;
    setPicked((current) => current.slice(0, -1));
  }

  function check() {
    if (!round || ready || typed.length < round.word.length) return;
    if (typed !== round.word) {
      setShake((value) => value + 1);
      speak('Try again');
      return;
    }
    setReady(true);
    void points.award(`spell-${index}`);
    speak('Yes! Great job!');
    if (wait.current) clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      if (!live.current) return;
      setReady(false);
      setPicked([]);
      setHinted(false);
      setShake(0);
      if (index >= words.length - 1) setDone(true);
      else {
        wordAt.current = index + 1;
        setIndex((value) => value + 1);
      }
    }, 550);
  }

  if (!round) return null;

  if (done) {
    return (
      <GameDone
        line="You spelled every word."
        gameKey="spell"
        points={points.score}
        onAgain={() => {
          hints.reset();
          points.reset();
          wordAt.current = 0;
          setDone(false);
          setIndex(0);
          setPicked([]);
          setReady(false);
          setHinted(false);
          setShake(0);
        }}
      />
    );
  }

  const full = typed.length >= round.word.length;

  return (
    <KidScreen
      bg="play"
      left={<KidBack to="/child/game" />}
      center={<KidTitle size={26}>Spelling</KidTitle>}
      right={<KidLock />}
      scroll
      start
      foot={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Check"
          accessibilityState={{ disabled: ready || !full }}
          disabled={ready || !full}
          onPress={check}
          style={({ pressed }) => ({
            height: px(76),
            borderRadius: px(38),
            backgroundColor: gamePurple,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: ready || !full ? 0.45 : 1,
            transform: [{ scale: pressed && full && !ready ? 0.98 : 1 }],
            boxShadow: '0px 14px 28px -16px rgba(89,70,184,0.7)',
          })}>
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(28), color: '#FFFFFF' }}>Check</Text>
        </Pressable>
      }>
      <View style={{ width: '100%', alignItems: 'center', gap: px(12), paddingTop: px(4) }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(12) }}>
          <GameProgress index={index} total={words.length} tint={gameMint} />
          <GameScore score={points.score} burst={points.burst} />
        </View>
        <Text style={{ alignSelf: 'flex-start', fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1, color: gameDeep }}>
          {`WORD ${index + 1} OF ${words.length}`}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hear the word"
          onPress={() => speak(`Spell ${round.word.toLowerCase()}`)}
          style={({ pressed }) => ({
            width: px(168),
            height: px(168),
            borderRadius: px(36),
            backgroundColor: '#FFFFFF',
            borderWidth: 6,
            borderColor: '#DDF6EE',
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pressed ? 0.98 : 1 }],
            boxShadow: '0px 16px 32px -22px rgba(80,160,130,0.55)',
          })}>
          <Image source={round.art} style={{ width: px(120), height: px(120) }} contentFit="contain" />
        </Pressable>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: gameInk }}>Spell the word</Text>
        <FeedbackLine kind={ready ? 'yes' : shake > 0 && !ready ? 'again' : null} />
        <GameShake token={shake} style={{ width: '100%' }}>
          <View style={{ width: '100%', flexDirection: 'row', gap: px(8) }}>
            {round.word.split('').map((_, slot) => {
              const letter = typed[slot] ?? '';
              const filled = Boolean(letter);
              return (
                <View
                  key={slot}
                  style={{
                    flex: 1,
                    height: px(76),
                    borderRadius: px(20),
                    borderWidth: 3,
                    borderStyle: filled ? 'solid' : 'dashed',
                    borderColor: ready ? gameMint : filled ? gamePurple : '#D9CFF8',
                    backgroundColor: ready ? '#E7F8F1' : filled ? gamePaper : 'rgba(255,255,255,0.55)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: filled ? '0px 6px 0px #D9CFF8' : undefined,
                  }}>
                  <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(36), color: gameInk }}>{letter}</Text>
                </View>
              );
            })}
          </View>
        </GameShake>
        <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(10), justifyContent: 'center', marginTop: px(6) }}>
          {tiles.map((tile) => {
            const used = picked.includes(tile.id);
            return (
              <Pressable
                key={tile.id}
                accessibilityRole="button"
                accessibilityLabel={tile.letter}
                accessibilityState={{ disabled: used || ready }}
                disabled={used || ready}
                onPress={() => tapTile(tile.id)}
                style={({ pressed }) => ({
                  width: px(68),
                  height: px(68),
                  borderRadius: px(20),
                  backgroundColor: gamePurple,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: used ? 0.28 : 1,
                  transform: [{ scale: pressed && !used ? 0.96 : 1 }],
                  boxShadow: used ? undefined : '0px 6px 0px #5946B8',
                })}>
                <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(30), color: '#FFFFFF' }}>{tile.letter}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Backspace"
          accessibilityState={{ disabled: ready || picked.length === 0 }}
          disabled={ready || picked.length === 0}
          onPress={undo}
          style={({ pressed }) => ({
            height: px(52),
            paddingHorizontal: px(18),
            borderRadius: px(26),
            backgroundColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: ready || picked.length === 0 ? 0.45 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}>
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: gameDeep }}>Backspace</Text>
        </Pressable>
        <HintButton
          used={hinted || full || ready}
          onPress={() => {
            if (hinted || ready || !round || typed.length >= round.word.length) return;
            const ticket = index;
            const nextLetter = round.word[typed.length];
            const tileId = tiles.find((item) => !picked.includes(item.id) && item.letter === nextLetter)?.id;
            if (tileId == null) return;
            void hints.pay(`spell-${ticket}`).then((paid) => {
              if (!paid || wordAt.current !== ticket || ready) return;
              setPicked((current) => (current.includes(tileId) || current.length >= round.word.length ? current : [...current, tileId]));
              setHinted(true);
              speak(nextLetter ?? '');
            });
          }}
        />
      </View>
    </KidScreen>
  );
}
