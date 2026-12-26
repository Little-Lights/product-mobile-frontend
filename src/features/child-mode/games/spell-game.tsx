import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';

import { checkAnswer, recordHint } from '@/api/endpoints/games';
import { KidBack, KidBody, KidLock, KidScreen, KidTitle, usePx } from '@/features/child-mode/components/kit';
import { FeedbackLine, GameProgress, GameScore, GameShake, gameDeep, gameInk, gameMint, gamePurple } from '@/features/child-mode/components/game-stage';
import { GameDone, HintButton, useAnswerPoints, usePayHint } from '@/features/child-mode/games/play-games';
import { shuffleArray, useLiveQuestions } from '@/features/child-mode/lib/live-questions';
import { speak, stopSpeaking } from '@/features/child-mode/lib/speech';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

const hat = require('../../../../assets/images/kid/games/hat.png') as ImageSource;
const sock = require('../../../../assets/images/kid/games/sock.png') as ImageSource;
const boots = require('../../../../assets/images/kid/games/boots.png') as ImageSource;

type SpellRound = {
  id: string;
  serverQuestionId?: number;
  word?: string;
  prompt: string;
  letters: string[];
  hasHint?: boolean;
  art?: ImageSource;
  artUri?: string | null;
};

const fallbackWords: SpellRound[] = [
  { id: 'local-w-hat', word: 'HAT', prompt: 'Spell hat', letters: ['H', 'A', 'T', 'P', 'S'], hasHint: true, art: hat },
  { id: 'local-w-sock', word: 'SOCK', prompt: 'Spell sock', letters: ['S', 'O', 'C', 'K', 'A', 'E'], hasHint: true, art: sock },
  { id: 'local-w-star', word: 'STAR', prompt: 'Spell star', letters: ['S', 'T', 'A', 'R', 'P', 'N'], hasHint: true, art: sprite.star },
  { id: 'local-w-boots', word: 'BOOTS', prompt: 'Spell boots', letters: ['B', 'O', 'O', 'T', 'S', 'A', 'P'], hasHint: true, art: boots },
];

type Tile = { id: number; letter: string };

function buildTiles(letters: string[]): Tile[] {
  const mixed = shuffleArray(letters.map((letter) => letter.trim().toUpperCase()).filter(Boolean));
  return mixed.map((letter, idx) => ({ id: idx, letter }));
}

export function SpellGame() {
  const px = usePx();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const live = useLiveQuestions(childId, 'SPELLING');

  const [index, setIndex] = useState(0);
  const [deal, setDeal] = useState(1);
  const [picked, setPicked] = useState<number[]>([]);
  const [shake, setShake] = useState(0);
  const [feedback, setFeedback] = useState<'yes' | 'again' | null>(null);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const [done, setDone] = useState(false);
  const [hinted, setHinted] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const hints = usePayHint('spell');
  const points = useAnswerPoints('spell');
  const wordAt = useRef(0);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  const liveRounds = useMemo<SpellRound[]>(() => {
    return live.questions
      .filter(({ question }) => (question.letters?.length ?? 0) > 0)
      .map(({ question }) => ({
        id: `live-s-${question.id}`,
        serverQuestionId: question.id,
        prompt: question.text?.trim() || 'Spell the word',
        letters: question.letters ?? [],
        hasHint: Boolean(question.has_hint),
        artUri: mediaUrl(question.image_url),
        art: sprite.story,
      }));
  }, [live.questions]);

  const deck = useMemo(() => {
    const source = liveRounds.length > 0 ? liveRounds : fallbackWords;
    void deal;
    return shuffleArray(source).slice(0, 6);
  }, [deal, liveRounds]);

  const round = deck[index] ?? deck[0];

  const tiles = useMemo(() => {
    void deal;
    return round ? buildTiles(round.letters) : [];
  }, [deal, round]);

  const typed = picked.map((id) => tiles.find((tile) => tile.id === id)?.letter ?? '').join('');
  const targetLen = round?.word ? round.word.length : tiles.length;
  const full = round?.word ? typed.length === round.word.length : typed.length > 0;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (wait.current) clearTimeout(wait.current);
    };
  }, []);

  useEffect(() => {
    if (done || !round || live.isLoading) return;
    speak(round.prompt);
    return () => stopSpeaking();
  }, [done, index, live.isLoading, round]);

  function tap(tile: Tile) {
    if (!round || ready || checking || picked.includes(tile.id) || picked.length >= targetLen) return;
    setFeedback(null);
    setPicked((current) => [...current, tile.id]);
    speak(tile.letter);
  }

  function undo() {
    if (ready || checking || picked.length === 0) return;
    setFeedback(null);
    setPicked((current) => current.slice(0, -1));
  }

  async function check() {
    if (!round || ready || checking || !full) return;
    let isCorrect = false;
    if (round.serverQuestionId != null && childId > 0) {
      setChecking(true);
      try {
        const res = await checkAnswer(round.serverQuestionId, {
          child_id: childId,
          text: typed,
        });
        isCorrect = Boolean(res.correct);
      } catch {
        speak('Try again');
        setChecking(false);
        return;
      } finally {
        if (mounted.current) setChecking(false);
      }
      if (!mounted.current) return;
    } else {
      isCorrect = typed === round.word;
    }

    if (!isCorrect) {
      setFeedback('again');
      setShake((value) => value + 1);
      speak('Try again');
      return;
    }

    setReady(true);
    setFeedback('yes');
    void points.award(`spell-${round.id}-${deal}`);
    speak('Yes! Great job!');
    if (wait.current) clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      if (!mounted.current) return;
      if (index >= deck.length - 1) {
        setDone(true);
        return;
      }
      wordAt.current = index + 1;
      setIndex((value) => value + 1);
      setPicked([]);
      setFeedback(null);
      setReady(false);
      setHinted(false);
      setHintText(null);
    }, 900);
  }

  async function onHint() {
    if (!round || hinted || ready) return;
    const ticket = index;
    if (round.serverQuestionId != null && childId > 0) {
      if (!round.hasHint) return;
      try {
        const result = await recordHint(round.serverQuestionId, childId);
        if (!mounted.current || wordAt.current !== ticket || ready) return;
        setHinted(true);
        setHintText(result.hint);
        speak(result.hint);
      } catch {
        speak('Try again');
      }
      return;
    }
    if (!round.word || typed.length >= round.word.length) return;
    const nextLetter = round.word[typed.length];
    const tileId = tiles.find((item) => !picked.includes(item.id) && item.letter === nextLetter)?.id;
    if (tileId == null) return;
    const paid = await hints.pay(`spell-${ticket}`);
    if (!paid || !mounted.current || wordAt.current !== ticket || ready) return;
    setPicked((current) =>
      current.includes(tileId) || current.length >= (round.word?.length ?? 0) ? current : [...current, tileId],
    );
    setHinted(true);
    speak(nextLetter ?? '');
  }

  if (live.isLoading) {
    return (
      <KidScreen bg="play" left={<KidBack to="/child/game" />} center={<KidTitle size={26}>Spelling</KidTitle>} right={<KidLock />}>
        <KidBody>Loading words...</KidBody>
      </KidScreen>
    );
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
          setDeal((value) => value + 1);
          setDone(false);
          setIndex(0);
          setPicked([]);
          setFeedback(null);
          setReady(false);
          setHinted(false);
          setHintText(null);
        }}
      />
    );
  }

  const slotCount = round.word ? round.word.length : Math.max(picked.length, Math.min(tiles.length, 6));
  const canHint = round.serverQuestionId != null ? Boolean(round.hasHint) : Boolean(round.word);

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
          accessibilityState={{ disabled: ready || checking || !full }}
          disabled={ready || checking || !full}
          onPress={() => void check()}
          style={({ pressed }) => ({
            height: px(76),
            borderRadius: px(38),
            backgroundColor: gamePurple,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: ready || checking || !full ? 0.45 : 1,
            transform: [{ scale: pressed && full && !ready ? 0.98 : 1 }],
            boxShadow: '0px 14px 28px -16px rgba(89,70,184,0.7)',
          })}>
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(28), color: '#FFFFFF' }}>Check</Text>
        </Pressable>
      }>
      <View style={{ width: '100%', alignItems: 'center', gap: px(12), paddingTop: px(4) }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(12) }}>
          <GameProgress index={index} total={deck.length} tint={gameMint} />
          <GameScore score={points.score} burst={points.burst} />
        </View>
        <Text style={{ alignSelf: 'flex-start', fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1, color: gameDeep }}>
          {`WORD ${index + 1} OF ${deck.length}`}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hear the word"
          onPress={() => speak(round.prompt)}
          style={({ pressed }) => ({
            width: px(168),
            height: px(168),
            borderRadius: px(36),
            backgroundColor: '#FFFFFF',
            borderWidth: 6,
            borderColor: '#DDF6EE',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            transform: [{ scale: pressed ? 0.98 : 1 }],
            boxShadow: '0px 16px 32px -22px rgba(80,160,130,0.55)',
          })}>
          {round.artUri ? (
            <Image source={{ uri: round.artUri }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
          ) : round.art ? (
            <Image source={round.art} style={{ width: px(120), height: px(120) }} contentFit="contain" />
          ) : null}
        </Pressable>
        {round.serverQuestionId != null ? (
          <Text
            style={{
              fontFamily: fontFamily.nunito,
              fontWeight: '800',
              fontSize: px(20),
              color: gameInk,
              textAlign: 'center',
            }}>
            {round.prompt}
          </Text>
        ) : null}
        {hintText ? (
          <Text
            style={{
              fontFamily: fontFamily.nunito,
              fontWeight: '700',
              fontSize: px(16),
              color: gameDeep,
              textAlign: 'center',
            }}>
            {hintText}
          </Text>
        ) : null}
        <FeedbackLine kind={feedback} />
        <GameShake token={shake}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: px(8) }}>
            {Array.from({ length: slotCount }, (_, slot) => {
              const letter = typed[slot] ?? '';
              const next = slot === typed.length && !ready;
              return (
                <View
                  key={slot}
                  style={{
                    width: px(56),
                    height: px(64),
                    borderRadius: px(18),
                    backgroundColor: ready ? '#E7F8F1' : '#FFFFFF',
                    borderWidth: 3,
                    borderColor: ready ? gameMint : next ? gamePurple : '#E8E3F6',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(30), color: gameInk }}>
                    {letter}
                  </Text>
                </View>
              );
            })}
          </View>
        </GameShake>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: px(10), marginTop: px(4) }}>
          {tiles.map((tile) => {
            const used = picked.includes(tile.id);
            return (
              <Pressable
                key={tile.id}
                accessibilityRole="button"
                accessibilityLabel={tile.letter}
                accessibilityState={{ disabled: used || ready }}
                disabled={used || ready}
                onPress={() => tap(tile)}
                style={({ pressed }) => ({
                  width: px(64),
                  height: px(64),
                  borderRadius: px(20),
                  backgroundColor: used ? '#E8E3F6' : gamePurple,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: used ? 0.35 : 1,
                  transform: [{ scale: pressed && !used && !ready ? 0.96 : 1 }],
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
        {canHint ? (
          <HintButton
            used={hinted || (Boolean(round.word) && full) || ready}
            coins={round.serverQuestionId == null}
            onPress={() => void onHint()}
          />
        ) : null}
      </View>
    </KidScreen>
  );
}
