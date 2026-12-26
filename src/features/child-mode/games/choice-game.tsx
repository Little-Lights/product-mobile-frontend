import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';

import { checkAnswer, recordHint } from '@/api/endpoints/games';
import { CheckMark, KidBack, KidBody, KidLock, KidScreen, KidTitle, usePx } from '@/features/child-mode/components/kit';
import { FeedbackLine, GameProgress, GameScore, GameShake, PromptCard, gameDeep, gameInk, gameMint, gamePurple, gameSky } from '@/features/child-mode/components/game-stage';
import { GameDone, HintButton, useAnswerPoints, usePayHint } from '@/features/child-mode/games/play-games';
import { shuffleArray, useLiveQuestions } from '@/features/child-mode/lib/live-questions';
import { speak, stopSpeaking } from '@/features/child-mode/lib/speech';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

const hat = require('../../../../assets/images/kid/games/hat.png') as ImageSource;

type Choice = { id: string; optionId?: number; label: string; art?: ImageSource };

type Round = {
  id: string;
  serverQuestionId?: number;
  prompt: string;
  say: string;
  answer?: string;
  hint: string;
  hasHint?: boolean;
  picture?: ImageSource;
  pictureUri?: string | null;
  choices: Choice[];
};

const quizRounds: Round[] = [
  {
    id: 'local-q-1',
    prompt: 'What goes on your feet?',
    say: 'What goes on your feet?',
    hint: 'You wear them outside.',
    hasHint: true,
    answer: 'boots',
    choices: [
      { id: 'boots', label: 'Boots', art: sprite.boots },
      { id: 'apple', label: 'Apple', art: sprite.apple },
      { id: 'star', label: 'Star', art: sprite.star },
    ],
  },
  {
    id: 'local-q-2',
    prompt: 'What do you eat?',
    say: 'What do you eat?',
    hint: 'It is a yellow fruit.',
    hasHint: true,
    answer: 'banana',
    choices: [
      { id: 'banana', label: 'Banana', art: sprite.banana },
      { id: 'book', label: 'Book', art: sprite.book },
      { id: 'boots', label: 'Boots', art: sprite.boots },
    ],
  },
  {
    id: 'local-q-3',
    prompt: 'What keeps you dry in the rain?',
    say: 'What keeps you dry in the rain?',
    hint: 'It keeps the rain off.',
    hasHint: true,
    answer: 'raincoat',
    choices: [
      { id: 'raincoat', label: 'Raincoat', art: sprite.raincoat },
      { id: 'sandals', label: 'Sandals', art: sprite.sandals },
      { id: 'flower', label: 'Flower', art: sprite.flower },
    ],
  },
  {
    id: 'local-q-4',
    prompt: 'What do you read?',
    say: 'What do you read?',
    hint: 'It has pages.',
    hasHint: true,
    answer: 'book',
    choices: [
      { id: 'book', label: 'Book', art: sprite.book },
      { id: 'trike', label: 'Trike', art: sprite.trike },
      { id: 'soap', label: 'Soap', art: sprite.soap },
    ],
  },
  {
    id: 'local-q-5',
    prompt: 'What goes on your head?',
    say: 'What goes on your head?',
    hint: 'You wear it up top.',
    hasHint: true,
    answer: 'hat',
    choices: [
      { id: 'hat', label: 'Hat', art: hat },
      { id: 'star', label: 'Star', art: sprite.star },
      { id: 'apple', label: 'Apple', art: sprite.apple },
    ],
  },
];

const guessRounds: Round[] = [
  {
    id: 'local-g-1',
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'It is something you eat.',
    hasHint: true,
    answer: 'apple',
    picture: sprite.apple,
    choices: [
      { id: 'apple', label: 'Apple' },
      { id: 'boot', label: 'Boot' },
      { id: 'star', label: 'Star' },
      { id: 'book', label: 'Book' },
    ],
  },
  {
    id: 'local-g-2',
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'It is long and yellow.',
    hasHint: true,
    answer: 'banana',
    picture: sprite.banana,
    choices: [
      { id: 'banana', label: 'Banana' },
      { id: 'flower', label: 'Flower' },
      { id: 'hat', label: 'Hat' },
      { id: 'sock', label: 'Sock' },
    ],
  },
  {
    id: 'local-g-3',
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'It grows in the garden.',
    hasHint: true,
    answer: 'flower',
    picture: sprite.flower,
    choices: [
      { id: 'flower', label: 'Flower' },
      { id: 'star', label: 'Star' },
      { id: 'apple', label: 'Apple' },
      { id: 'shirt', label: 'Shirt' },
    ],
  },
  {
    id: 'local-g-4',
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'It shines in the sky.',
    hasHint: true,
    answer: 'star',
    picture: sprite.star,
    choices: [
      { id: 'star', label: 'Star' },
      { id: 'hat', label: 'Hat' },
      { id: 'flower', label: 'Flower' },
      { id: 'sock', label: 'Sock' },
    ],
  },
];

export function QuizGame() {
  return <ChoiceGame kind="quiz" fallbackRounds={quizRounds} title="Quiz" doneLine="You answered every question." />;
}

export function GuessGame() {
  return <ChoiceGame kind="guess" fallbackRounds={guessRounds} title="Guess" doneLine="You named every picture." />;
}

function uniqueChoices(choices: Choice[]) {
  const seen = new Set<string>();
  return choices.filter((choice) => {
    const key = choice.label.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function ChoiceGame({
  kind,
  fallbackRounds,
  title,
  doneLine,
}: {
  kind: 'quiz' | 'guess';
  fallbackRounds: Round[];
  title: string;
  doneLine: string;
}) {
  const px = usePx();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const questionType = kind === 'guess' ? 'IMAGE_GUESS' : 'QUIZ';
  const live = useLiveQuestions(childId, questionType);

  const [index, setIndex] = useState(0);
  const [deal, setDeal] = useState(1);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [rightId, setRightId] = useState<string | null>(null);
  const [glowId, setGlowId] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [done, setDone] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const hints = usePayHint(kind);
  const points = useAnswerPoints(kind);
  const roundAt = useRef(0);
  const settled = useRef(false);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  const liveRounds = useMemo<Round[]>(() => {
    return live.questions.map(({ question }) => {
      const prompt = question.text?.trim() || (kind === 'guess' ? 'What is this?' : 'Which one?');
      const pictureUri = mediaUrl(question.image_url);
      return {
        id: `live-${question.id}`,
        serverQuestionId: question.id,
        prompt,
        say: prompt,
        hint: '',
        hasHint: Boolean(question.has_hint),
        pictureUri,
        choices: (question.options ?? []).map((opt) => ({
          id: String(opt.id),
          optionId: opt.id,
          label: opt.text,
        })),
      };
    });
  }, [kind, live.questions]);

  const deck = useMemo(() => {
    const source = liveRounds.length > 0 ? liveRounds : fallbackRounds;
    // Use deal as dependency so "Play again" reshuffles
    void deal;
    return shuffleArray(source).slice(0, 6);
  }, [deal, fallbackRounds, liveRounds]);

  const round = deck[index] ?? deck[0];
  const tint = kind === 'guess' ? gameSky : gamePurple;

  const choices = useMemo(() => {
    void deal;
    return round ? shuffleArray(uniqueChoices(round.choices)) : [];
  }, [deal, round]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (wait.current) clearTimeout(wait.current);
    };
  }, []);

  useEffect(() => {
    if (done || !round || live.isLoading) return;
    speak(round.say);
    return () => stopSpeaking();
  }, [done, index, live.isLoading, round]);

  async function pick(choice: Choice) {
    if (!round || settled.current || checking) return;

    let isCorrect = false;
    if (round.serverQuestionId != null && choice.optionId != null && childId > 0) {
      setChecking(true);
      try {
        const res = await checkAnswer(round.serverQuestionId, {
          child_id: childId,
          option_id: choice.optionId,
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
      isCorrect = choice.id === round.answer;
    }

    if (!isCorrect) {
      setWrongId(choice.id);
      setShake((value) => value + 1);
      speak('Try again');
      return;
    }

    settled.current = true;
    setWrongId(null);
    setGlowId(null);
    setRightId(choice.id);
    void points.award(`${kind}-${round.id}-${deal}`);
    speak('Yes! Great job!');
    if (wait.current) clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      if (!mounted.current) return;
      settled.current = false;
      if (index >= deck.length - 1) {
        setDone(true);
        return;
      }
      roundAt.current = index + 1;
      setIndex((value) => value + 1);
      setRightId(null);
      setWrongId(null);
      setGlowId(null);
      setHintText(null);
    }, 900);
  }

  async function onHint() {
    if (!round || hintText || settled.current) return;
    const ticket = index;
    if (round.serverQuestionId != null && childId > 0) {
      if (!round.hasHint) return;
      try {
        const result = await recordHint(round.serverQuestionId, childId);
        if (!mounted.current || roundAt.current !== ticket || settled.current) return;
        setHintText(result.hint);
        if (result.show_option_id != null) {
          setGlowId(String(result.show_option_id));
        }
        speak(result.hint);
      } catch {
        speak('Try again');
      }
      return;
    }
    const line = round.hint;
    const paid = await hints.pay(`${kind}-${ticket}`);
    if (!paid || !mounted.current || roundAt.current !== ticket || settled.current) return;
    setHintText(line);
    speak(line);
  }

  if (live.isLoading) {
    return (
      <KidScreen bg="play" left={<KidBack to="/child/game" />} center={<KidTitle size={26}>{title}</KidTitle>} right={<KidLock />}>
        <KidBody>Loading questions...</KidBody>
      </KidScreen>
    );
  }

  if (!round) return null;

  if (done) {
    return (
      <GameDone
        line={doneLine}
        gameKey={kind}
        points={points.score}
        onAgain={() => {
          hints.reset();
          points.reset();
          roundAt.current = 0;
          settled.current = false;
          setDeal((value) => value + 1);
          setDone(false);
          setIndex(0);
          setRightId(null);
          setWrongId(null);
          setGlowId(null);
          setHintText(null);
        }}
      />
    );
  }

  const feedback = rightId ? 'yes' : wrongId ? 'again' : null;
  const showPicture = Boolean(round.picture || round.pictureUri);
  const canHint = round.serverQuestionId != null ? Boolean(round.hasHint) : Boolean(round.hint);

  return (
    <KidScreen bg="play" left={<KidBack to="/child/game" />} center={<KidTitle size={26}>{title}</KidTitle>} right={<KidLock />} scroll start>
      <View style={{ width: '100%', gap: px(14), paddingTop: px(4) }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(12) }}>
          <GameProgress index={index} total={deck.length} tint={tint} />
          <GameScore score={points.score} burst={points.burst} />
        </View>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1, color: gameDeep }}>
          {`${index + 1} OF ${deck.length}`}
        </Text>
        <PromptCard text={round.prompt} hint={hintText} onSpeak={() => speak(round.say)} />
        <FeedbackLine kind={feedback} />

        {showPicture ? (
          <View
            style={{
              width: '100%',
              height: px(220),
              borderRadius: px(32),
              backgroundColor: '#FFFFFF',
              borderWidth: 6,
              borderColor: '#D7F1FF',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              boxShadow: '0px 18px 36px -24px rgba(80,160,210,0.7)',
            }}>
            {round.pictureUri ? (
              <Image source={{ uri: round.pictureUri }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
            ) : round.picture ? (
              <Image source={round.picture} style={{ width: px(160), height: px(160) }} contentFit="contain" />
            ) : null}
          </View>
        ) : null}

        <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12) }}>
          {choices.map((choice) => {
            const right = rightId === choice.id;
            const wrong = wrongId === choice.id;
            const glow = glowId === choice.id && !right;
            const pictured = Boolean(choice.art);
            return (
              <GameShake key={choice.id} token={wrong ? shake : 0} style={{ width: pictured ? '47%' : '100%', flexGrow: pictured ? 1 : 0 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={choice.label}
                  disabled={Boolean(rightId) || checking}
                  onPress={() => void pick(choice)}
                  style={({ pressed }) => ({
                    width: '100%',
                    minHeight: pictured ? px(168) : px(96),
                    borderRadius: px(28),
                    backgroundColor: right ? '#E7F8F1' : glow ? '#FFF8E3' : wrong ? '#F7F3FF' : '#FFFFFF',
                    borderWidth: 3,
                    borderColor: right ? gameMint : glow ? '#F2B544' : wrong ? gamePurple : '#F3EEFF',
                    flexDirection: pictured ? 'column' : 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: px(12),
                    paddingVertical: px(12),
                    gap: px(8),
                    opacity: rightId && !right ? 0.55 : 1,
                    transform: [{ scale: pressed && !rightId ? 0.98 : 1 }],
                    boxShadow: right
                      ? '0px 0px 0px 6px rgba(138,223,192,0.35), 0px 14px 28px -18px rgba(42,111,77,0.35)'
                      : '0px 14px 28px -20px rgba(89,70,184,0.4)',
                  })}>
                  {choice.art ? (
                    <View
                      style={{
                        width: '100%',
                        height: px(108),
                        borderRadius: px(20),
                        backgroundColor: '#F7F3FF',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: px(8),
                      }}>
                      <Image source={choice.art} style={{ width: '100%', height: '100%' }} contentFit="contain" />
                    </View>
                  ) : null}
                  <Text
                    style={{
                      flex: pictured ? 0 : 1,
                      fontFamily: fontFamily.nunito,
                      fontWeight: '800',
                      fontSize: px(pictured ? 18 : 22),
                      color: gameInk,
                      textAlign: 'center',
                    }}>
                    {choice.label}
                  </Text>
                  {right ? <CheckMark size={px(26)} color="#2A6F4D" /> : null}
                </Pressable>
              </GameShake>
            );
          })}
        </View>
        {canHint ? (
          <HintButton
            used={Boolean(hintText) || Boolean(rightId)}
            coins={round.serverQuestionId == null}
            onPress={() => void onHint()}
          />
        ) : null}
      </View>
    </KidScreen>
  );
}
