import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Svg, { Circle, Path } from 'react-native-svg';

import { checkAnswer, getGame, getStep, recordHint, spendHint, submitPlay, type WireAnswer } from '@/api/endpoints/games';
import { getSkill } from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import type { GameQuestion, SkillStep } from '@/api/schemas';
import { LessonDone, PictureGuess, SpellingBoard, TraceCanvas } from '@/features/kid/game-scenes';
import { HintButton, ScorePill, ShakeBox, mixOrder, useAnswerPoints } from '@/features/kid/play-games';
import {
  KidBack,
  KidBody,
  KidButton,
  KidButton2,
  KidCard,
  KidDisplay,
  KidLock,
  KidScreen,
  KidTitle,
  OfflineLine,
  kidAcc,
  kidInk,
  usePx,
} from '@/features/kid/kit';
import { LessonVideo } from '@/features/learn/lesson-video';
import { speak } from '@/features/kid/speech';
import { sprite } from '@/features/kid/sprites';
import { useJar } from '@/queries/use-coins';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

type Phase = 'steps' | 'order' | 'quiz' | 'done' | 'error';

export function SkillPlay() {
  const params = useLocalSearchParams<{ skillId?: string; title?: string }>();
  const skillId = Number(one(params.skillId) ?? 0);
  const fallbackTitle = one(params.title)?.trim() || "Let's practise";
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const online = useOnline();
  const router = useRouter();
  const client = useQueryClient();
  const jar = useJar(childId);

  const skill = useQuery({
    queryKey: keys.skill(skillId),
    queryFn: ({ signal }) => getSkill(skillId, signal),
    enabled: skillId > 0,
  });
  const game = useQuery({
    queryKey: keys.game(skillId),
    queryFn: ({ signal }) => getGame(skillId, signal),
    enabled: skillId > 0,
  });

  const steps = skill.data?.steps ?? [];
  const questions = game.data?.questions ?? [];
  const title = skill.data?.title?.trim() || fallbackTitle;
  const ready = skill.isSuccess;
  const gamePending = skillId > 0 && game.isPending && !game.data;

  const [phase, setPhase] = useState<Phase>('steps');
  const [stepIndex, setStepIndex] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [orderWrong, setOrderWrong] = useState(0);
  const [orderMiss, setOrderMiss] = useState<number | null>(null);
  const [orderHint, setOrderHint] = useState<string | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, WireAnswer>>({});
  const [hintText, setHintText] = useState<string | null>(null);
  const [hinted, setHinted] = useState<Record<number, boolean>>({});
  const [glowOption, setGlowOption] = useState<number | null>(null);
  const [wrongOption, setWrongOption] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [earned, setEarned] = useState(0);
  const [jarTotal, setJarTotal] = useState<number | null>(null);
  const lock = useRef(false);
  const points = useAnswerPoints('quiz');

  const view: Phase =
    phase === 'steps' && ready && steps.length === 0 && questions.length > 0 ? 'quiz' : phase;

  const currentStep = steps[stepIndex];
  const currentQ = questions[qIndex];

  useEffect(() => {
    if (!currentStep?.id || childId <= 0) return;
    void getStep(currentStep.id).catch(() => undefined);
  }, [currentStep?.id, childId]);

  function afterSteps() {
    if (gamePending) return;
    if (steps.length >= 2) {
      setPlaced([]);
      setOrderHint(null);
      setOrderMiss(null);
      setPhase('order');
      return;
    }
    if (questions.length > 0) {
      setPhase('quiz');
      setQIndex(0);
      return;
    }
    setPhase('done');
  }

  async function finish(nextAnswers: Record<number, WireAnswer>) {
    if (lock.current || childId <= 0 || !game.data) return;
    const list = questions.map((question) => {
      const saved = nextAnswers[question.id];
      if (saved) return saved;
      return { question_id: question.id, used_hint: Boolean(hinted[question.id]) };
    });
    if (list.some((row) => row.option_id == null && !row.text)) {
      setError(messageFor('bad_response'));
      setPhase('error');
      return;
    }
    lock.current = true;
    setError(null);
    try {
      const result = await submitPlay({ child_id: childId, skill_id: skillId, answers: list });
      const gained = result.coins_earned ?? 0;
      setEarned(gained);
      setJarTotal(result.jar?.coins ?? (jar.data?.coins ?? 0) + gained);
      void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
      setPhase('done');
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
      setPhase('error');
    } finally {
      lock.current = false;
    }
  }

  async function accept(question: GameQuestion, answer: { option_id?: number; text?: string }) {
    if (lock.current || childId <= 0) return;
    lock.current = true;
    let handed = false;
    try {
      const check = await checkAnswer(question.id, { child_id: childId, ...answer });
      if (!check.correct) {
        setWrongOption(answer.option_id ?? -1);
        speak('Try again');
        return;
      }
      const next = {
        ...answers,
        [question.id]: {
          question_id: question.id,
          ...answer,
          used_hint: Boolean(hinted[question.id]),
        },
      };
      setAnswers(next);
      setWrongOption(null);
      setHintText(null);
      setGlowOption(null);
      void points.award(`q-${question.id}`);
      speak('Yes! One point.');
      if (qIndex >= questions.length - 1) {
        lock.current = false;
        handed = true;
        await finish(next);
        return;
      }
      setQIndex((value) => value + 1);
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    } finally {
      if (!handed) lock.current = false;
    }
  }

  function nextStep() {
    if (stepIndex < steps.length - 1) {
      setStepIndex((value) => value + 1);
      return;
    }
    afterSteps();
  }

  function tapOrder(index: number) {
    if (index < placed.length) return;
    if (index !== placed.length) {
      setOrderMiss(index);
      setOrderWrong((value) => value + 1);
      speak('Try again');
      return;
    }
    const next = [...placed, index];
    setPlaced(next);
    setOrderMiss(null);
    setOrderHint(null);
    void points.award(`step-${index}`);
    speak('Yes! One point.');
    if (next.length < steps.length) return;
    if (questions.length > 0) {
      setPhase('quiz');
      setQIndex(0);
      return;
    }
    setPhase('done');
  }

  async function payHint(ref: string) {
    if (childId <= 0) return false;
    try {
      await spendHint({ child_id: childId, game_key: 'quiz', ref_id: ref.slice(0, 36) });
      void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
      return true;
    } catch (caught) {
      speak(caught instanceof ApiError && caught.code === 'not_enough_coins' ? 'You need a coin for a hint.' : 'Try again');
      return false;
    }
  }

  async function showOrderHint() {
    const next = steps[placed.length];
    if (!next || lock.current) return;
    const paid = await payHint(`o${childId}s${skillId}n${placed.length}`);
    if (!paid) return;
    const line = next.title?.trim() || 'the next step';
    setOrderHint(line);
    speak(line);
  }

  async function showHint(question: GameQuestion) {
    if (!question.has_hint || childId <= 0 || hinted[question.id]) return;
    const paid = await payHint(`h${childId}q${question.id}`);
    if (!paid) return;
    try {
      const result = await recordHint(question.id, childId);
      setHinted((current) => ({ ...current, [question.id]: true }));
      setHintText(result.hint);
      if (result.show_option_id) setGlowOption(result.show_option_id);
      speak(result.hint);
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    }
  }

  if (skillId <= 0) {
    return (
      <KidScreen left={<KidBack to="/child/games" />} right={<KidLock />} foot={<BackGames />}>
        <KidBody>Pick a lesson from Let's practise.</KidBody>
      </KidScreen>
    );
  }

  if ((skill.isPending && !skill.data) || (gamePending && (steps.length === 0 || view === 'quiz'))) {
    return (
      <KidScreen left={<KidBack to="/child/games" />} center={<KidTitle>{title}</KidTitle>} right={<KidLock />}>
        {!online ? <OfflineLine /> : null}
        <KidBody>Loading.</KidBody>
      </KidScreen>
    );
  }

  if (skill.isError && !skill.data) {
    return (
      <KidScreen
        left={<KidBack to="/child/games" />}
        center={<KidTitle>{title}</KidTitle>}
        right={<KidLock />}
        foot={<KidButton label="Try again" onPress={() => void skill.refetch()} />}>
        {!online ? <OfflineLine /> : null}
        <KidBody>
          {skill.error instanceof ApiError ? messageFor(skill.error.code, skill.error.message) : messageFor('offline')}
        </KidBody>
      </KidScreen>
    );
  }

  if (view === 'error') {
    return (
      <KidScreen
        left={<KidBack to="/child/games" />}
        right={<KidLock />}
        foot={<KidButton label="Okay" onPress={() => router.replace('/child/games' as Href)} />}>
        <KidBody>{error || messageFor('offline')}</KidBody>
      </KidScreen>
    );
  }

  if (view === 'done') {
    const played = questions.length > 0 ? questions.length : steps.length;
    return (
      <LessonDone
        earned={earned}
        games={played}
        coins={jarTotal ?? jar.data?.coins ?? 0}
        online={online}
      />
    );
  }

  if (view === 'steps' && currentStep) {
    return (
      <KidScreen
        bg="warm"
        right={<KidLock />}
        foot={
          <KidButton
            label={stepIndex >= steps.length - 1 && (steps.length >= 2 || questions.length > 0) ? 'Play' : 'Next'}
            loading={stepIndex >= steps.length - 1 && gamePending}
            onPress={nextStep}
          />
        }
        scroll
        start>
        {!online ? <OfflineLine /> : null}
        <StepScene
          step={currentStep}
          title={title}
          videoUrl={mediaUrl(currentStep.video_url) ?? mediaUrl(skill.data?.video_url)}
        />
      </KidScreen>
    );
  }

  if (view === 'order' && steps.length >= 2) {
    return (
      <OrderRound
        title={title}
        steps={steps}
        placed={placed}
        miss={orderMiss}
        shake={orderWrong}
        hint={orderHint}
        score={points.score}
        burst={points.burst}
        onTap={tapOrder}
        onHint={() => void showOrderHint()}
      />
    );
  }

  if (view === 'quiz' && currentQ) {
    const kind = (game.data?.game_type ?? '').toUpperCase();
    if (kind === 'IMAGE_GUESS') {
      return (
        <PictureGuess
          key={currentQ.id}
          question={currentQ}
          glowOption={glowOption}
          online={online}
          onPick={(optionId) => void accept(currentQ, { option_id: optionId })}
        />
      );
    }
    if (kind === 'SPELLING') {
      return (
        <SpellingBoard
          key={currentQ.id}
          question={currentQ}
          online={online}
          onSubmit={(text) => void accept(currentQ, { text })}
        />
      );
    }
    if (kind === 'DRAWING' || kind === 'TRACING') {
      return (
        <TraceCanvas
          key={currentQ.id}
          question={currentQ}
          online={online}
          onDone={(text) => void accept(currentQ, { text })}
        />
      );
    }
    const choice = (currentQ.options?.length ?? 0) > 0;
    return (
      <KidScreen bg="warm" right={<KidLock />} scroll start>
        {!online ? <OfflineLine /> : null}
        <View style={{ width: '100%', alignItems: 'flex-end' }}>
          <ScorePill score={points.score} burst={points.burst} />
        </View>
        <QuizScene
          key={currentQ.id}
          question={currentQ}
          hintText={hintText}
          glowOption={glowOption}
          wrongOption={wrongOption}
          onSpeak={() => speak(currentQ.text || '')}
          onHint={currentQ.has_hint ? () => void showHint(currentQ) : undefined}
          onPick={choice ? (optionId) => void accept(currentQ, { option_id: optionId }) : undefined}
          onText={choice ? undefined : (text) => void accept(currentQ, { text })}
        />
      </KidScreen>
    );
  }

  if (view === 'steps' && steps.length === 0 && questions.length === 0 && ready) {
    return (
      <KidScreen left={<KidBack to="/child/games" />} right={<KidLock />} foot={<BackGames />}>
        <KidDisplay size={34}>{title}</KidDisplay>
        <KidBody>This lesson has no steps yet.</KidBody>
      </KidScreen>
    );
  }

  return (
    <KidScreen left={<KidBack to="/child/games" />} right={<KidLock />} foot={<BackGames />}>
      <KidBody>Loading.</KidBody>
    </KidScreen>
  );
}

function OrderRound({
  title,
  steps,
  placed,
  miss,
  shake,
  hint,
  score,
  burst,
  onTap,
  onHint,
}: {
  title: string;
  steps: SkillStep[];
  placed: number[];
  miss: number | null;
  shake: number;
  hint: string | null;
  score: number;
  burst: number;
  onTap: (index: number) => void;
  onHint: () => void;
}) {
  const px = usePx();
  const cards = useMemo(
    () => mixOrder(steps.map((step, index) => ({ step, index })), steps.length + (steps[0]?.id ?? 1)),
    [steps],
  );
  return (
      <KidScreen bg="warm" right={<KidLock />} scroll start>
      <View style={{ width: '100%', gap: px(12), paddingTop: px(8) }}>
        <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <KidTitle size={28}>{title}</KidTitle>
          <ScorePill score={score} burst={burst} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Read aloud" onPress={() => speak('What comes next?')}>
          <KidDisplay size={32}>What comes next?</KidDisplay>
        </Pressable>
        <KidBody size={16}>{`${placed.length} of ${steps.length}`}</KidBody>
        {cards.map(({ step, index }) => {
          const done = placed.includes(index);
          const wrong = miss === index;
          return (
            <ShakeBox key={step.id ?? index} token={wrong ? shake : 0}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={step.title?.trim() || 'Step'}
                disabled={done}
                onPress={() => onTap(index)}
                style={{
                  minHeight: px(64),
                  borderRadius: px(22),
                  backgroundColor: done ? '#E7F6EF' : '#FFFDF8',
                  paddingHorizontal: px(16),
                  paddingVertical: px(14),
                  justifyContent: 'center',
                  opacity: done ? 0.7 : 1,
                }}>
                <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: kidInk }}>
                  {step.title?.trim() || step.description?.trim() || 'Step'}
                </Text>
              </Pressable>
            </ShakeBox>
          );
        })}
        {hint ? <KidBody size={16}>{hint}</KidBody> : null}
        <HintButton used={Boolean(hint) || placed.length >= steps.length} onPress={onHint} />
      </View>
    </KidScreen>
  );
}

function BackGames() {
  const router = useRouter();
  return <KidButton label="Yay!" onPress={() => router.replace('/child/games' as Href)} />;
}

function StepScene({ step, title, videoUrl }: { step: SkillStep; title: string; videoUrl: string | null }) {
  const px = usePx();
  const line = step.description?.trim() || step.title?.trim() || title;
  const caption = step.title?.trim() || title;
  return (
    <View style={{ width: '100%', alignItems: 'center', paddingTop: px(8) }}>
      <View style={{ width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: px(8) }}>
        <Image source={sprite.point} style={{ width: px(88), height: px(88), marginTop: px(8) }} contentFit="contain" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Read aloud"
          onPress={() => void speak(line)}
          style={{
            flex: 1,
            backgroundColor: '#FFFDF8',
            borderRadius: px(28),
            borderBottomLeftRadius: px(8),
            padding: px(16),
            boxShadow: '0px 12px 28px -18px rgba(70,50,30,0.35)',
          }}>
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(22), lineHeight: px(26), color: kidInk }}>
            {line}
          </Text>
          <View style={{ alignItems: 'flex-end', marginTop: px(8) }}>
            <SpeakerMark size={px(28)} />
          </View>
        </Pressable>
      </View>
      <KidCard style={{ marginTop: px(18), padding: px(12), overflow: 'hidden' }}>
        <View style={{ width: '100%', height: px(220), borderRadius: px(24), overflow: 'hidden', backgroundColor: '#F4DFC2' }}>
          {videoUrl ? (
            <LessonVideo uri={videoUrl} />
          ) : step.thumbnail_url ? (
            <Image
              source={{ uri: mediaUrl(step.thumbnail_url) ?? step.thumbnail_url }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Image source={sprite.jump} style={{ width: px(120), height: px(120) }} contentFit="contain" />
            </View>
          )}
          {!videoUrl && step.video_url ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                marginLeft: -px(38),
                marginTop: -px(38),
                width: px(76),
                height: px(76),
                borderRadius: px(38),
                backgroundColor: 'rgba(255,253,248,0.95)',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <PlayMark size={px(34)} />
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(10), marginTop: px(12), paddingHorizontal: px(6) }}>
          <Image source={sprite.sneakers} style={{ width: px(40), height: px(40) }} contentFit="contain" />
          <Text style={{ flex: 1, fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: kidInk }}>{caption}</Text>
        </View>
      </KidCard>
    </View>
  );
}

function QuizScene({
  question,
  hintText,
  glowOption,
  wrongOption,
  onSpeak,
  onHint,
  onPick,
  onText,
}: {
  question: GameQuestion;
  hintText: string | null;
  glowOption: number | null;
  wrongOption: number | null;
  onSpeak: () => void;
  onHint?: () => void;
  onPick?: (optionId: number) => void;
  onText?: (text: string) => void;
}) {
  const px = usePx();
  const options = question.options ?? [];
  const letters = question.letters ?? [];
  const [typed, setTyped] = useState('');
  const prompt = useMemo(() => question.text?.trim() || 'Which one?', [question.text]);

  return (
    <View style={{ width: '100%', alignItems: 'center', paddingTop: px(12), gap: px(14) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Read question"
        onPress={onSpeak}
        style={{
          width: '100%',
          backgroundColor: '#FFFDF8',
          borderRadius: px(28),
          padding: px(18),
          boxShadow: '0px 12px 28px -18px rgba(70,50,30,0.35)',
        }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(24), lineHeight: px(29), color: kidInk }}>
          {prompt}
        </Text>
        <View style={{ alignItems: 'flex-end', marginTop: px(8) }}>
          <SpeakerMark size={px(28)} />
        </View>
      </Pressable>

      {hintText ? <KidBody size={17}>{hintText}</KidBody> : null}

      {question.image_url ? (
        <Image
          source={{ uri: question.image_url }}
          style={{ width: '100%', height: px(160), borderRadius: px(24) }}
          contentFit="cover"
        />
      ) : null}

      {onPick ? (
        <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(12), justifyContent: 'center' }}>
          {options.map((option) => {
            const glow = glowOption === option.id;
            const wrong = wrongOption === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityLabel={option.text}
                onPress={() => onPick(option.id)}
                style={{
                  width: px(110),
                  minHeight: px(200),
                  borderRadius: px(30),
                  backgroundColor: wrong ? '#FDE8E4' : glow ? '#FFF6E8' : '#FFFFFF',
                  borderWidth: glow || wrong ? 2.5 : 0,
                  borderColor: wrong ? '#C4513A' : kidAcc,
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: px(22),
                  paddingHorizontal: px(8),
                  boxShadow: glow
                    ? '0px 0px 0px 4px rgba(236,106,76,0.18), 0px 16px 30px -18px rgba(70,50,30,0.35)'
                    : '0px 16px 30px -18px rgba(70,50,30,0.28)',
                }}>
                <View style={{ width: px(88), height: px(100), alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(42), color: kidAcc }}>
                    {option.text.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: fontFamily.nunito,
                    fontWeight: '800',
                    fontSize: px(22),
                    color: kidInk,
                    textAlign: 'center',
                  }}>
                  {option.text}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {onText && letters.length > 0 ? (
        <View style={{ width: '100%', gap: px(12) }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: px(8) }}>
            {Array.from({ length: Math.max(typed.length, 1) }, (_, index) => (
              <View
                key={index}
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
                  {typed[index] ?? ''}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: px(8), justifyContent: 'center' }}>
            {letters.map((letter, index) => (
              <Pressable
                key={`${letter}-${index}`}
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

      {onText && letters.length === 0 ? (
        <View style={{ width: '100%', gap: px(10) }}>
          <KidButton2 label="I'm done" onPress={() => onText('done')} />
        </View>
      ) : null}

      {onHint ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hintText ? 'Hint used' : 'Hint, costs 1 coin'}
          disabled={Boolean(hintText)}
          onPress={onHint}
          style={{
            marginTop: px(8),
            height: px(54),
            paddingHorizontal: px(22),
            borderRadius: px(27),
            backgroundColor: '#FFFDF8',
            flexDirection: 'row',
            alignItems: 'center',
            gap: px(8),
            opacity: hintText ? 0.55 : 1,
            boxShadow: '0px 5px 0px #E6D6BD',
          }}>
          <EyeMark size={px(26)} />
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: '#E2572F' }}>
            {hintText ? 'Hint used' : 'Hint'}
          </Text>
          {hintText ? null : (
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: '#C45A1A' }}>1 coin</Text>
          )}
        </Pressable>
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

function PlayMark({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 5.5v13l11-6.5z" fill="#FF7452" />
    </Svg>
  );
}

function EyeMark({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="#FFE4DA" />
      <Circle cx="12" cy="12" r="3.6" fill="#FF7452" />
    </Svg>
  );
}
