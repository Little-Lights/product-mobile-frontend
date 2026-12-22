import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';

import { CheckMark, KidBack, KidLock, KidScreen, KidTitle, usePx } from '@/features/kid/kit';
import { FeedbackLine, GameProgress, GameScore, GameShake, PromptCard, gameDeep, gameInk, gameMint, gamePurple, gameSky } from '@/features/kid/game-stage';
import { GameDone, HintButton, mixOrder, useAnswerPoints, usePayHint } from '@/features/kid/play-games';
import { speak, stopSpeaking } from '@/features/kid/speech';
import { sprite } from '@/features/kid/sprites';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

const hat = require('../../../assets/images/kid/games/hat.png') as ImageSource;

type Choice = { id: string; label: string; art?: ImageSource };

type Round = {
  prompt: string;
  say: string;
  answer: string;
  hint: string;
  picture?: ImageSource;
  choices: Choice[];
};

const quizRounds: Round[] = [
  {
    prompt: 'What goes on your feet?',
    say: 'What goes on your feet?',
    hint: 'You wear them outside.',
    answer: 'boots',
    choices: [
      { id: 'boots', label: 'Boots', art: sprite.boots },
      { id: 'apple', label: 'Apple', art: sprite.apple },
      { id: 'star', label: 'Star', art: sprite.star },
    ],
  },
  {
    prompt: 'What do you eat?',
    say: 'What do you eat?',
    hint: 'It is a yellow fruit.',
    answer: 'banana',
    choices: [
      { id: 'banana', label: 'Banana', art: sprite.banana },
      { id: 'book', label: 'Book', art: sprite.book },
      { id: 'boots', label: 'Boots', art: sprite.boots },
    ],
  },
  {
    prompt: 'What keeps you dry in the rain?',
    say: 'What keeps you dry in the rain?',
    hint: 'It keeps the rain off.',
    answer: 'raincoat',
    choices: [
      { id: 'raincoat', label: 'Raincoat', art: sprite.raincoat },
      { id: 'sandals', label: 'Sandals', art: sprite.sandals },
      { id: 'flower', label: 'Flower', art: sprite.flower },
    ],
  },
  {
    prompt: 'What do you read?',
    say: 'What do you read?',
    hint: 'It has pages.',
    answer: 'book',
    choices: [
      { id: 'book', label: 'Book', art: sprite.book },
      { id: 'trike', label: 'Trike', art: sprite.trike },
      { id: 'soap', label: 'Soap', art: sprite.soap },
    ],
  },
  {
    prompt: 'What goes on your head?',
    say: 'What goes on your head?',
    hint: 'You wear it up top.',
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
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'It is something you eat.',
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
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'It is long and yellow.',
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
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'It grows in the garden.',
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
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'You wear them on your feet.',
    answer: 'boots',
    picture: sprite.boots,
    choices: [
      { id: 'boots', label: 'Boots' },
      { id: 'banana', label: 'Banana' },
      { id: 'book', label: 'Book' },
      { id: 'star', label: 'Star' },
    ],
  },
  {
    prompt: 'What is this?',
    say: 'What is this?',
    hint: 'It shines in the sky.',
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
  return <ChoiceGame kind="quiz" rounds={quizRounds} title="Quiz" mark="QUESTION" doneLine="You answered every question." />;
}

export function GuessGame() {
  return <ChoiceGame kind="guess" rounds={guessRounds} title="Guess" mark="PICTURE" doneLine="You named every picture." />;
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
  rounds,
  title,
  doneLine,
}: {
  kind: 'quiz' | 'guess';
  rounds: Round[];
  title: string;
  mark: string;
  doneLine: string;
}) {
  const px = usePx();
  const [index, setIndex] = useState(0);
  const [deal, setDeal] = useState(1);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [rightId, setRightId] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [done, setDone] = useState(false);
  const [hintOn, setHintOn] = useState(false);
  const hints = usePayHint(kind);
  const points = useAnswerPoints(kind);
  const roundAt = useRef(0);
  const settled = useRef(false);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = useRef(true);
  const round = rounds[index] ?? rounds[0];
  const tint = kind === 'guess' ? gameSky : gamePurple;
  const choices = useMemo(
    () => (round ? mixOrder(uniqueChoices(round.choices), deal * 31 + index * 13 + round.answer.length) : []),
    [deal, index, round],
  );

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      if (wait.current) clearTimeout(wait.current);
    };
  }, []);

  useEffect(() => {
    if (done || !round) return;
    speak(round.say);
    return () => stopSpeaking();
  }, [done, index, round]);

  function pick(id: string) {
    if (!round || settled.current) return;
    if (id !== round.answer) {
      setWrongId(id);
      setShake((value) => value + 1);
      speak('Try again');
      return;
    }
    settled.current = true;
    setWrongId(null);
    setRightId(id);
    void points.award(`${kind}-${index}`);
    speak('Yes! Great job!');
    if (wait.current) clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      if (!live.current) return;
      settled.current = false;
      if (index >= rounds.length - 1) {
        setDone(true);
        return;
      }
      roundAt.current = index + 1;
      setIndex((value) => value + 1);
      setRightId(null);
      setWrongId(null);
      setHintOn(false);
    }, 900);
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
          setHintOn(false);
        }}
      />
    );
  }

  const feedback = rightId ? 'yes' : wrongId ? 'again' : null;

  return (
    <KidScreen bg="play" left={<KidBack to="/child/game" />} center={<KidTitle size={26}>{title}</KidTitle>} right={<KidLock />} scroll start>
      <View style={{ width: '100%', gap: px(14), paddingTop: px(4) }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(12) }}>
          <GameProgress index={index} total={rounds.length} tint={tint} />
          <GameScore score={points.score} burst={points.burst} />
        </View>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(13), letterSpacing: 1, color: gameDeep }}>
          {`${index + 1} OF ${rounds.length}`}
        </Text>
        <PromptCard text={round.prompt} hint={hintOn ? round.hint : null} onSpeak={() => speak(round.say)} />
        <FeedbackLine kind={feedback} />

        {kind === 'guess' && round.picture ? (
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
              boxShadow: '0px 18px 36px -24px rgba(80,160,210,0.7)',
            }}>
            <Image source={round.picture} style={{ width: px(160), height: px(160) }} contentFit="contain" />
          </View>
        ) : null}

        <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12) }}>
          {choices.map((choice) => {
            const right = rightId === choice.id;
            const wrong = wrongId === choice.id;
            const pictured = Boolean(choice.art);
            return (
              <GameShake key={choice.id} token={wrong ? shake : 0} style={{ width: pictured ? '47%' : '100%', flexGrow: pictured ? 1 : 0 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={choice.label}
                  disabled={Boolean(rightId)}
                  onPress={() => pick(choice.id)}
                  style={({ pressed }) => ({
                    width: '100%',
                    minHeight: pictured ? px(168) : px(96),
                    borderRadius: px(28),
                    backgroundColor: right ? '#E7F8F1' : wrong ? '#F7F3FF' : '#FFFFFF',
                    borderWidth: 3,
                    borderColor: right ? gameMint : wrong ? gamePurple : '#F3EEFF',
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
        <HintButton
          used={hintOn || Boolean(rightId)}
          onPress={() => {
            if (hintOn || settled.current) return;
            const ticket = index;
            const line = round.hint;
            void hints.pay(`${kind}-${ticket}`).then((paid) => {
              if (!paid || roundAt.current !== ticket || settled.current) return;
              setHintOn(true);
              speak(line);
            });
          }}
        />
      </View>
    </KidScreen>
  );
}
