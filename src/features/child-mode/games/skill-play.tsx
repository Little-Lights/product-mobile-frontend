import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { checkAnswer, getPlay, recordHint, spendHint, submitPlay, type WireAnswer } from '@/api/endpoints/games';
import { getSkill, listSchedule } from '@/api/endpoints/learning';
import { postOccurrence } from '@/api/endpoints/routine';
import { ApiError, messageFor } from '@/api/errors';
import type { GameQuestion, SkillStep } from '@/api/schemas';
import { LessonDone } from '@/features/child-mode/games/game-scenes';
import { HintButton, ScorePill, ShakeBox, mixOrder, useAnswerPoints } from '@/features/child-mode/games/play-games';
import { QuizScene } from '@/features/child-mode/games/quiz-scene';
import { hintedMap, isChoiceQuestion, questionKind, readPlayScore } from '@/features/learn/lib/question-kind';
import {
  KidBack,
  KidBody,
  KidButton,
  KidDisplay,
  KidLock,
  KidScreen,
  KidTitle,
  OfflineLine,
  kidAcc,
  kidInk,
  usePx,
} from '@/features/child-mode/components/kit';
import { LessonVideo } from '@/features/learn/components/lesson-video';
import { shuffleArray } from '@/features/child-mode/lib/live-questions';
import { speak } from '@/features/child-mode/lib/speech';
import { localIsoDate } from '@/features/today/lib/format';
import { setLessonMark } from '@/features/today/lib/lesson-marks';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useJar } from '@/queries/use-coins';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function orderedSteps(steps: SkillStep[]): SkillStep[] {
  return [...steps].sort((a, b) => a.id - b.id);
}

function stepTitle(step: SkillStep): string {
  return step.title?.trim() || step.description?.trim() || 'Step';
}

type Phase = 'watch' | 'order' | 'quiz' | 'done' | 'error';

export function SkillPlay() {
  const params = useLocalSearchParams<{ skillId?: string; title?: string; itemId?: string; date?: string }>();
  const skillId = Number(one(params.skillId) ?? 0);
  const itemId = Number(one(params.itemId) ?? 0);
  const onDate = one(params.date)?.trim() || localIsoDate();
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
  const play = useQuery({
    queryKey: keys.play(skillId, childId),
    queryFn: ({ signal }) => getPlay(skillId, childId, signal),
    enabled: skillId > 0 && childId > 0,
  });

  const steps = useMemo(() => orderedSteps(skill.data?.steps ?? []), [skill.data?.steps]);
  const [playDeal, setPlayDeal] = useState(1);
  const rawQuestions = play.data?.game?.questions;
  const questions = useMemo(() => {
    void playDeal;
    return shuffleArray(rawQuestions ?? []);
  }, [playDeal, rawQuestions]);
  const title = one(params.title)?.trim() || skill.data?.title?.trim() || fallbackTitle;
  const ready = skill.isSuccess;
  const gamePending = skillId > 0 && childId > 0 && play.isPending && !play.data;
  const alreadyDone = Boolean(play.data?.done);
  const lessonVideo = mediaUrl(skill.data?.video_url) ?? mediaUrl(steps.find((step) => step.video_url)?.video_url);
  const lessonPoster = mediaUrl(skill.data?.thumbnail_url) ?? mediaUrl(steps[0]?.thumbnail_url);

  const [phase, setPhase] = useState<Phase>('watch');
  const [sawVideo, setSawVideo] = useState(false);
  const [placed, setPlaced] = useState<number[]>([]);
  const [orderWrong, setOrderWrong] = useState(0);
  const [orderHint, setOrderHint] = useState<string | null>(null);
  const [orderDone, setOrderDone] = useState(false);
  const [quizDone, setQuizDone] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, WireAnswer>>({});
  const [hintText, setHintText] = useState<string | null>(null);
  const [hinted, setHinted] = useState<Record<number, boolean>>({});
  const [glowOption, setGlowOption] = useState<number | null>(null);
  const [wrongOption, setWrongOption] = useState<number | null>(null);
  const [rightOption, setRightOption] = useState<number | null>(null);
  const [wrongTick, setWrongTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [earned, setEarned] = useState(0);
  const [jarTotal, setJarTotal] = useState<number | null>(null);
  const lock = useRef(false);
  const points = useAnswerPoints('quiz');

  const currentQ = questions[qIndex];
  const needsOrder = steps.length >= 2;
  const needsQuiz = questions.length > 0 || gamePending || alreadyDone || Boolean(skill.data?.has_game);
  const watched = sawVideo || (ready && !lessonVideo);
  const hintedNow = { ...hintedMap(play.data?.hinted_question_ids), ...hinted };
  const quizFinished = quizDone || alreadyDone;
  const shownScore = quizScore ?? readPlayScore(play.data?.score);

  const markedRef = useRef(false);

  async function markLessonComplete() {
    if (markedRef.current || childId <= 0) return;
    markedRef.current = true;
    try {
      if (itemId < 0) {
        await setLessonMark(childId, Math.abs(itemId), onDate, 'DONE');
      } else if (itemId > 0) {
        await postOccurrence({ child_id: childId, day_item_id: itemId, on_date: onDate, state: 'DONE' });
      } else if (skillId > 0) {
        const page = await listSchedule(childId);
        const match = (page.schedule ?? []).find((row) => row.skill_id === skillId);
        if (match) {
          await setLessonMark(childId, match.id, onDate, 'DONE');
        }
      }
      void client.invalidateQueries({ queryKey: ['day', childId] });
      void client.invalidateQueries({ queryKey: ['week', childId] });
    } catch {
      // Marking Today's lesson done is best-effort and must not block celebration.
    }
  }

  function enterDone() {
    void markLessonComplete();
    setPhase('done');
  }

  async function finishQuiz(nextAnswers: Record<number, WireAnswer>) {
    if (lock.current || childId <= 0) return;
    if (!play.data?.game) {
      setQuizDone(true);
      if (needsOrder && !orderDone) setPhase('watch');
      else enterDone();
      return;
    }
    const list = questions.map((question) => {
      const saved = nextAnswers[question.id];
      if (saved) return saved;
      return { question_id: question.id, used_hint: Boolean(hintedNow[question.id]) };
    });
    const incomplete = list.some((row, index) => {
      const kind = questionKind(questions[index]);
      if (isChoiceQuestion(kind)) return row.option_id == null;
      return !row.text?.trim();
    });
    if (incomplete) {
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
      setQuizScore(result.points_earned ?? result.score ?? null);
      void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
      void client.invalidateQueries({ queryKey: keys.play(skillId, childId) });
      setQuizDone(true);
      if (needsOrder && !orderDone) setPhase('watch');
      else enterDone();
    } catch (caught) {
      if (alreadyDone) {
        setQuizDone(true);
        if (needsOrder && !orderDone) setPhase('watch');
        else enterDone();
      } else {
        setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
        setPhase('error');
      }
    } finally {
      lock.current = false;
    }
  }

  function acceptDrawing(question: GameQuestion) {
    if (lock.current || rightOption != null) return;
    const next = {
      ...answers,
      [question.id]: {
        question_id: question.id,
        text: 'drawn',
        used_hint: Boolean(hintedNow[question.id]),
      },
    };
    setAnswers(next);
    setWrongOption(null);
    setWrongTick(0);
    setHintText(null);
    setGlowOption(null);
    setRightOption(0);
    void points.award(`q-${question.id}-${playDeal}`);
    speak('Yes! Great job!');
  }

  async function accept(question: GameQuestion, answer: { option_id?: number; text?: string }) {
    if (lock.current || childId <= 0 || rightOption != null) return;
    lock.current = true;
    try {
      const check = await checkAnswer(question.id, { child_id: childId, ...answer });
      if (!check.correct) {
        setWrongOption(answer.option_id ?? -1);
        setWrongTick((value) => value + 1);
        speak('Try again');
        return;
      }
      const next = {
        ...answers,
        [question.id]: {
          question_id: question.id,
          ...answer,
          used_hint: Boolean(hintedNow[question.id]),
        },
      };
      setAnswers(next);
      setWrongOption(null);
      setWrongTick(0);
      setHintText(null);
      setGlowOption(null);
      setRightOption(answer.option_id ?? 0);
      void points.award(`q-${question.id}`);
      speak('Yes! Great job!');
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    } finally {
      lock.current = false;
    }
  }

  function nextQuestion() {
    if (rightOption == null) return;
    setRightOption(null);
    setWrongOption(null);
    setHintText(null);
    setGlowOption(null);
    if (qIndex >= questions.length - 1) {
      void finishQuiz(answers);
      return;
    }
    setQIndex((value) => value + 1);
  }

  function startQuiz() {
    if (!watched || gamePending || questions.length === 0) return;
    setPlayDeal((value) => value + 1);
    setQIndex(0);
    setAnswers({});
    setRightOption(null);
    setWrongOption(null);
    setHintText(null);
    setGlowOption(null);
    setPhase('quiz');
  }

  function startOrder() {
    if (!watched) return;
    setPlaced([]);
    setOrderHint(null);
    setPhase('order');
  }

  function placeStep(index: number) {
    if (placed.includes(index) || placed.length >= steps.length) return;
    setPlaced((current) => [...current, index]);
    setOrderHint(null);
  }

  function liftStep(slot: number) {
    setPlaced((current) => current.slice(0, slot));
    setOrderHint(null);
  }

  function checkOrder() {
    if (placed.length !== steps.length) return;
    const right = placed.every((stepIndex, slot) => stepIndex === slot);
    if (!right) {
      setOrderWrong((value) => value + 1);
      speak('Try again');
      return;
    }
    void points.award(`order-${skillId}`);
    speak('Yes! Great job!');
    setOrderDone(true);
    if (needsQuiz && !quizDone) setPhase('watch');
    else enterDone();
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
    const line = stepTitle(next);
    setOrderHint(line);
    speak(line);
  }

  async function showHint(question: GameQuestion) {
    if (!question.has_hint || childId <= 0) return;
    const alreadyHinted = Boolean(hintedNow[question.id]);
    try {
      const result = await recordHint(question.id, childId);
      if (!alreadyHinted) setHinted((current) => ({ ...current, [question.id]: true }));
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

  if ((skill.isPending && !skill.data) || (gamePending && phase === 'quiz')) {
    return (
      <KidScreen left={<KidBack to="/child/games" />} center={<KidTitle>{title}</KidTitle>} right={<KidLock />}>
        {!online ? <OfflineLine /> : null}
        <KidBody>Loading.</KidBody>
      </KidScreen>
    );
  }

  if (play.isError && !play.data && phase === 'quiz') {
    return (
      <KidScreen
        left={<KidBack to="/child/games" />}
        center={<KidTitle>{title}</KidTitle>}
        right={<KidLock />}
        foot={<KidButton label="Try again" onPress={() => void play.refetch()} />}>
        {!online ? <OfflineLine /> : null}
        <KidBody>
          {play.error instanceof ApiError ? messageFor(play.error.code, play.error.message) : messageFor('offline')}
        </KidBody>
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

  if (phase === 'error') {
    return (
      <KidScreen
        left={<KidBack to="/child/games" />}
        right={<KidLock />}
        foot={<KidButton label="Okay" onPress={() => router.replace('/child/games' as Href)} />}>
        <KidBody>{error || messageFor('offline')}</KidBody>
      </KidScreen>
    );
  }

  if (phase === 'done') {
    const played = (needsQuiz ? questions.length : 0) + (needsOrder ? 1 : 0);
    return (
      <LessonDone
        earned={earned}
        games={Math.max(played, 1)}
        coins={jarTotal ?? jar.data?.coins ?? 0}
        score={shownScore}
        online={online}
        onDone={() => router.replace((itemId !== 0 ? '/child/day' : '/child/games') as Href)}
        onAgain={questions.length > 0 ? startQuiz : undefined}
      />
    );
  }

  if (phase === 'order' && needsOrder) {
    return (
      <SequenceRound
        title={title}
        steps={steps}
        placed={placed}
        shake={orderWrong}
        hint={orderHint}
        score={points.score}
        burst={points.burst}
        onBack={() => setPhase('watch')}
        onPlace={placeStep}
        onLift={liftStep}
        onCheck={checkOrder}
        onHint={() => void showOrderHint()}
      />
    );
  }

  if (phase === 'quiz' && currentQ) {
    const kind = questionKind(currentQ);
    const choice = isChoiceQuestion(kind);
    const last = qIndex >= questions.length - 1;
    return (
      <KidScreen
        bg="warm"
        left={<KidBack onPress={() => setPhase('watch')} />}
        right={<KidLock />}
        scroll
        start
        foot={
          rightOption != null ? (
            <KidButton label={last ? 'Finish' : 'Next'} onPress={nextQuestion} />
          ) : currentQ.has_hint ? (
            <HintButton
              used={Boolean(hintText)}
              coins={false}
              onPress={() => void showHint(currentQ)}
            />
          ) : undefined
        }>
        {!online ? <OfflineLine /> : null}
        <QuizScene
          key={currentQ.id}
          question={currentQ}
          index={qIndex}
          total={questions.length}
          hintText={hintText}
          glowOption={glowOption}
          wrongOption={wrongOption}
          rightOption={rightOption}
          wrongTick={wrongTick}
          score={points.score}
          burst={points.burst}
          onPick={choice ? (optionId) => void accept(currentQ, { option_id: optionId }) : undefined}
          onText={choice || kind === 'DRAWING' ? undefined : (text) => void accept(currentQ, { text })}
          onDrawDone={kind === 'DRAWING' ? () => acceptDrawing(currentQ) : undefined}
        />
      </KidScreen>
    );
  }

  if (ready && !lessonVideo && steps.length === 0 && questions.length === 0) {
    return (
      <KidScreen left={<KidBack to="/child/games" />} right={<KidLock />} foot={<BackGames />}>
        <KidDisplay size={34}>{title}</KidDisplay>
        <KidBody>This lesson has no video or quiz yet.</KidBody>
      </KidScreen>
    );
  }

  return (
    <WatchLesson
      title={title}
      videoUrl={lessonVideo}
      poster={lessonPoster}
      watched={watched}
      quizDone={quizFinished}
      orderDone={orderDone}
      hasQuiz={needsQuiz}
      hasOrder={needsOrder}
      quizLoading={gamePending}
      online={online}
      onWatched={() => setSawVideo(true)}
      onQuiz={startQuiz}
      onOrder={startOrder}
      onDone={enterDone}
    />
  );
}

function WatchLesson({
  title,
  videoUrl,
  poster,
  watched,
  quizDone,
  orderDone,
  hasQuiz,
  hasOrder,
  quizLoading,
  online,
  onWatched,
  onQuiz,
  onOrder,
  onDone,
}: {
  title: string;
  videoUrl: string | null;
  poster: string | null;
  watched: boolean;
  quizDone: boolean;
  orderDone: boolean;
  hasQuiz: boolean;
  hasOrder: boolean;
  quizLoading: boolean;
  online: boolean;
  onWatched: () => void;
  onQuiz: () => void;
  onOrder: () => void;
  onDone: () => void;
}) {
  const px = usePx();
  return (
    <KidScreen bg="warm" left={<KidBack to="/child/games" />} right={<KidLock />} scroll start>
      {!online ? <OfflineLine /> : null}
      <View style={{ width: '100%', gap: px(14), paddingTop: px(4) }}>
        <KidTitle size={28}>{title}</KidTitle>
        <View
          style={{
            width: '100%',
            height: px(280),
            borderRadius: px(28),
            overflow: 'hidden',
            backgroundColor: '#1B1815',
          }}>
          {videoUrl ? (
            <LessonVideo uri={videoUrl} poster={poster} autoPlay fit="contain" onEnded={onWatched} />
          ) : poster ? (
            <Image source={{ uri: poster }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Image source={sprite.jump} style={{ width: px(120), height: px(120) }} contentFit="contain" />
            </View>
          )}
        </View>
        <KidBody size={17}>{watched ? 'Now play the quiz or put the steps in order.' : 'Watch the video first.'}</KidBody>
        {hasQuiz ? (
          <KidButton
            label={quizDone ? 'Play quiz again' : 'Quiz'}
            disabled={!watched}
            loading={quizLoading}
            onPress={onQuiz}
          />
        ) : null}
        {hasOrder ? (
          <KidButton
            label={orderDone ? 'Order done' : 'Put in order'}
            tone="gold"
            disabled={!watched || orderDone}
            onPress={onOrder}
          />
        ) : null}
        {!hasQuiz && !hasOrder ? (
          <KidButton label="Done" disabled={!watched} onPress={onDone} />
        ) : null}
      </View>
    </KidScreen>
  );
}

function SequenceRound({
  title,
  steps,
  placed,
  shake,
  hint,
  score,
  burst,
  onBack,
  onPlace,
  onLift,
  onCheck,
  onHint,
}: {
  title: string;
  steps: SkillStep[];
  placed: number[];
  shake: number;
  hint: string | null;
  score: number;
  burst: number;
  onBack: () => void;
  onPlace: (index: number) => void;
  onLift: (slot: number) => void;
  onCheck: () => void;
  onHint: () => void;
}) {
  const px = usePx();
  const cards = useMemo(
    () => mixOrder(steps.map((step, index) => ({ step, index })), steps.length + (steps[0]?.id ?? 1)),
    [steps],
  );
  const left = cards.filter((card) => !placed.includes(card.index));
  const filled = placed.length >= steps.length;
  const prompt = filled ? 'Check your order' : placed.length === 0 ? 'What comes first?' : 'What comes next?';
  useEffect(() => {
    speak(prompt);
  }, [prompt]);
  return (
    <KidScreen
      bg="warm"
      left={<KidBack onPress={onBack} />}
      center={<KidTitle size={20}>{title}</KidTitle>}
      right={<KidLock />}
      scroll
      start
      foot={
        filled ? (
          <KidButton label="Check" onPress={onCheck} />
        ) : (
          <HintButton used={Boolean(hint)} onPress={onHint} />
        )
      }>
      <View style={{ width: '100%', gap: px(12), paddingTop: px(2) }}>
        <View style={{ width: '100%', alignItems: 'flex-end' }}>
          <ScorePill score={score} burst={burst} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Read aloud" onPress={() => speak(prompt)}>
          <KidDisplay size={32}>{prompt}</KidDisplay>
        </Pressable>
        {hint ? <KidBody size={17}>{hint}</KidBody> : null}
        <ShakeBox token={shake} style={{ width: '100%' }}>
          <View style={{ width: '100%', flexDirection: 'row', gap: px(8) }}>
            {steps.map((_, slot) => {
              const stepIndex = placed[slot];
              const step = stepIndex == null ? null : steps[stepIndex];
              const picture = mediaUrl(step?.thumbnail_url);
              const active = slot === placed.length;
              return (
                <Pressable
                  key={`slot-${slot}`}
                  accessibilityRole="button"
                  accessibilityLabel={step ? `Step ${slot + 1}, ${stepTitle(step)}. Tap to change from here.` : `Step ${slot + 1}`}
                  disabled={!step}
                  onPress={() => onLift(slot)}
                  style={{
                    flex: 1,
                    aspectRatio: 1,
                    borderRadius: px(16),
                    overflow: 'hidden',
                    backgroundColor: step ? '#FFFFFF' : '#FFFDF8',
                    borderWidth: active ? 3 : 1.5,
                    borderColor: active ? kidAcc : step ? '#B7E0CC' : '#E6DDD0',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {picture ? (
                    <Image source={{ uri: picture }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
                  ) : (
                    <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: active ? kidAcc : '#B3A99D' }}>
                      {slot + 1}
                    </Text>
                  )}
                  {step ? (
                    <View
                      style={{
                        position: 'absolute',
                        top: px(4),
                        left: px(4),
                        width: px(20),
                        height: px(20),
                        borderRadius: px(10),
                        backgroundColor: 'rgba(255,253,248,0.94)',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(12), color: kidInk }}>{slot + 1}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </ShakeBox>
        {filled ? (
          <KidBody size={16}>Tap a picture in the row to change it.</KidBody>
        ) : (
          <View style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: px(10), justifyContent: 'center' }}>
            {left.map(({ step, index }) => {
              const picture = mediaUrl(step.thumbnail_url);
              const hot = Boolean(hint) && stepTitle(step) === hint;
              return (
                <Pressable
                  key={step.id}
                  accessibilityRole="button"
                  accessibilityLabel={stepTitle(step)}
                  onPress={() => onPlace(index)}
                  style={{
                    width: '47%',
                    flexGrow: 1,
                    borderRadius: px(22),
                    backgroundColor: '#FFFFFF',
                    padding: px(8),
                    gap: px(6),
                    borderWidth: hot ? 3 : 0,
                    borderColor: kidAcc,
                    boxShadow: '0px 12px 24px -18px rgba(70,50,30,0.28)',
                  }}>
                  <View
                    style={{
                      width: '100%',
                      height: px(108),
                      borderRadius: px(16),
                      overflow: 'hidden',
                      backgroundColor: '#FFF6EA',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    {picture ? (
                      <Image source={{ uri: picture }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
                    ) : (
                      <Image source={sprite.jump} style={{ width: px(56), height: px(56) }} contentFit="contain" />
                    )}
                  </View>
                  <Text
                    style={{
                      fontFamily: fontFamily.nunito,
                      fontWeight: '800',
                      fontSize: px(15),
                      lineHeight: px(19),
                      color: kidInk,
                      textAlign: 'center',
                    }}>
                    {stepTitle(step)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </KidScreen>
  );
}

function BackGames() {
  const router = useRouter();
  return <KidButton label="Yay!" onPress={() => router.replace('/child/games' as Href)} />;
}

