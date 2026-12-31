import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { checkAnswer, getPlay, recordHint, submitPlay, type WireAnswer } from '@/api/endpoints/games';
import { getSkill } from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import type { FeedSkill, GameQuestion } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/top-bar';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { GameShake, ScorePill, useAnswerPoints } from '@/shared/lesson-quiz-ui';
import { LearnEnter } from '@/features/learn/components/motion';
import { hintedMap, isChoiceQuestion, questionKind, readPlayScore, type QuestionKind } from '@/features/learn/lib/question-kind';
import { speak, stopSpeaking } from '@/shared/speech';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

type QuizOption = {
  id: number;
  text: string;
};

type QuizItem = {
  id: number;
  kind: QuestionKind;
  text: string;
  image: string | null;
  options: QuizOption[];
  letters: string[];
  hasHint: boolean;
  apiQuestion: GameQuestion;
};

function apiItems(questions: GameQuestion[]): QuizItem[] {
  return questions.map((question) => {
    const kind = questionKind(question);
    return {
      id: question.id,
      kind,
      text: question.text?.trim() || 'Which one is right?',
      image: kind === 'IMAGE_GUESS' ? mediaUrl(question.image_url) : null,
      options: (question.options ?? []).map((option) => ({ id: option.id, text: option.text })),
      letters: question.letters ?? [],
      hasHint: Boolean(question.has_hint),
      apiQuestion: question,
    };
  });
}

export function LessonQuiz({
  skillId,
  onBack,
  onComplete,
  locked = false,
}: {
  skillId: number;
  onBack?: () => void;
  onComplete?: () => void;
  /** Hand to Rick: no leave, back asks a grown-up. */
  locked?: boolean;
}) {
  const router = useRouter();
  const leave = onBack ?? (() => router.back());
  const session = useSession();
  const client = useQueryClient();
  const childId = session.activeChild?.id ?? 0;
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

  const questions = play.data?.game?.questions;
  const title = skill.data?.title?.trim() || 'Quiz';
  const items = useMemo(() => apiItems(questions ?? []), [questions]);
  const alreadyDone = Boolean(play.data?.done);

  const [done, setDone] = useState(false);
  const [finishedScore, setFinishedScore] = useState<number | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, WireAnswer>>({});
  const [hinted, setHinted] = useState<Record<number, boolean>>({});
  const [hint, setHint] = useState<string | null>(null);
  const [glow, setGlow] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const [right, setRight] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [coins, setCoins] = useState(0);
  const [nextSkills, setNextSkills] = useState<FeedSkill[]>([]);
  const [busy, setBusy] = useState(false);
  const [wrongTick, setWrongTick] = useState(0);
  const lock = useRef(false);
  const points = useAnswerPoints('quiz');
  const item = items[qIndex];
  const hintedNow = { ...hintedMap(play.data?.hinted_question_ids), ...hinted };
  const finished = done || alreadyDone;

  async function finish(nextAnswers: Record<number, WireAnswer>) {
    if (lock.current) return;
    if (alreadyDone) {
      setDone(true);
      setFinishedScore(readPlayScore(play.data?.score));
      return;
    }
    if (items.length === 0) {
      setDone(true);
      return;
    }
    if (childId <= 0) {
      setNote('Choose a child on Today, then open this quiz again.');
      return;
    }
    const list = items.map((row) => nextAnswers[row.id] ?? { question_id: row.id, used_hint: Boolean(hintedNow[row.id]) });
    const incomplete = list.some((row, index) => {
      const current = items[index];
      if (!current) return true;
      if (isChoiceQuestion(current.kind)) return row.option_id == null;
      return !row.text?.trim();
    });
    if (incomplete) {
      setNote(messageFor('bad_response'));
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const result = await submitPlay({ child_id: childId, skill_id: skillId, answers: list });
      setCoins(result.coins_earned ?? 0);
      setFinishedScore(result.points_earned ?? result.score ?? null);
      setNextSkills(result.next_skills ?? []);
      void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
      void client.invalidateQueries({ queryKey: keys.play(skillId, childId) });
      void client.invalidateQueries({ queryKey: keys.feed(childId) });
      setDone(true);
    } catch (caught) {
      setNote(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function markRight(optionId: number, nextAnswers: Record<number, WireAnswer>) {
    setAnswers(nextAnswers);
    setWrong(null);
    setGlow(null);
    setRight(optionId);
    speak('Yes! Great job!');
  }

  async function accept(row: QuizItem, answer: { option_id?: number; text?: string }) {
    if (lock.current || right != null) return;
    if (childId <= 0) {
      setNote('Choose a child on Today, then open this quiz again.');
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const check = await checkAnswer(row.id, { child_id: childId, ...answer });
      if (!check.correct) {
        setWrong(answer.option_id ?? -1);
        setWrongTick((value) => value + 1);
        speak('Try again');
        return;
      }
      const next = {
        ...answers,
        [row.id]: { question_id: row.id, ...answer, used_hint: Boolean(hintedNow[row.id]) },
      };
      markRight(answer.option_id ?? 0, next);
      void points.award(`q-${row.id}`);
    } catch (caught) {
      setNote(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function hintQuestion(row: QuizItem) {
    if (!row.hasHint) return;
    if (childId <= 0) {
      setNote('Choose a child on Today, then open this quiz again.');
      return;
    }
    const alreadyHinted = Boolean(hintedNow[row.id]);
    try {
      const result = await recordHint(row.id, childId);
      if (!alreadyHinted) setHinted((current) => ({ ...current, [row.id]: true }));
      setHint(result.hint ?? null);
      if (result.show_option_id) setGlow(result.show_option_id);
      if (result.hint) speak(result.hint);
    } catch (caught) {
      setNote(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    }
  }

  function goNext() {
    if (right == null || busy) return;
    setRight(null);
    setWrong(null);
    setHint(null);
    setGlow(null);
    setNote(null);
    if (qIndex >= items.length - 1) {
      void finish(answers);
      return;
    }
    setQIndex((value) => value + 1);
  }

  if (skillId <= 0) {
    return (
      <Screen>
        <BackRow title="Quiz" onBack={leave} locked={locked} />
        <ErrorState title="This quiz is missing" onRetry={locked ? undefined : leave} />
      </Screen>
    );
  }

  if (childId <= 0) {
    return (
      <Screen>
        <BackRow title="Quiz" onBack={leave} locked={locked} />
        <ErrorState title="Choose a child first" body="Open Today, pick a child, then start this quiz again." onRetry={locked ? undefined : leave} />
      </Screen>
    );
  }

  if ((skill.isPending && !skill.data) || (play.isPending && !play.data)) {
    return (
      <Screen>
        <BackRow title="Quiz" onBack={leave} locked={locked} />
        <SkeletonRows rows={4} />
      </Screen>
    );
  }

  if ((skill.isError && !skill.data) || (play.isError && !play.data)) {
    return (
      <Screen>
        <BackRow title="Quiz" onBack={leave} locked={locked} />
        <ErrorState
          title="Quiz didn't load"
          onRetry={() => {
            void skill.refetch();
            void play.refetch();
          }}
        />
      </Screen>
    );
  }

  if (finished) {
    const score = finishedScore ?? readPlayScore(play.data?.score) ?? points.score;
    return (
      <Screen
        footer={
          locked ? undefined : (
          <Button
            label={onComplete ? 'Continue' : 'Back to the lesson'}
            onPress={() => (onComplete ? onComplete() : leave())}
          />
          )
        }>
        <BackRow title={title} onBack={locked ? leave : (onComplete ?? leave)} locked={locked} />
        <LearnEnter>
          <Text style={{ ...geist('600'), fontSize: 28, lineHeight: 34, color: parent.color.ink }}>All done</Text>
          <Text style={{ marginTop: 8, ...geist('400'), fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>
            {alreadyDone
              ? score != null
                ? `This quiz is already finished. Score: ${score}.`
                : 'This quiz is already finished.'
              : score > 0
                ? `${score} ${score === 1 ? 'point' : 'points'}.`
                : 'You finished the quiz.'}
          </Text>
          {coins > 0 ? (
            <Text style={{ marginTop: 6, ...geist('400'), fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>
              {`+${coins} coins for finishing.`}
            </Text>
          ) : null}
          {!locked && nextSkills.length ? (
            <View style={{ marginTop: 22, gap: 8 }}>
              <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>Next lesson</Text>
              {nextSkills.slice(0, 2).map((row) => (
                <Pressable
                  key={row.id}
                  accessibilityRole="button"
                  accessibilityLabel={row.title}
                  onPress={() => router.push({ pathname: '/learn/lesson/[id]', params: { id: String(row.id) } } as Href)}
                  style={{
                    paddingVertical: 12,
                    paddingHorizontal: 14,
                    borderRadius: 18,
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                  }}>
                  <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{row.title}</Text>
                  {row.reason ? (
                    <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }}>
                      {row.reason}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}
        </LearnEnter>
      </Screen>
    );
  }

  if (!item) {
    return (
      <Screen footer={locked ? undefined : <Button label={onComplete ? 'Continue' : 'Back'} onPress={onComplete ?? leave} />}>
        <BackRow title={title} onBack={locked ? leave : (onComplete ?? leave)} locked={locked} />
        <Text style={{ ...geist('400'), fontSize: 16, color: parent.color.ink2 }}>This lesson has no quiz yet.</Text>
      </Screen>
    );
  }

  return (
    <Ask
      item={item}
      title={title}
      index={qIndex}
      total={items.length}
      hint={hint}
      glow={glow}
      wrong={wrong}
      wrongTick={wrongTick}
      right={right}
      note={note}
      busy={busy}
      score={points.score}
      burst={points.burst}
      onBack={leave}
      locked={locked}
      onPick={(id) => void accept(item, { option_id: id })}
      onText={(text) => void accept(item, { text })}
      onHint={() => void hintQuestion(item)}
      onNext={goNext}
    />
  );
}

function BackRow({
  title,
  onBack,
  score,
  burst,
  locked = false,
}: {
  title: string;
  onBack: () => void;
  score?: number;
  burst?: number;
  locked?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
      <IconButton name={locked ? 'lock-outline' : 'back-chevron-left'} label={locked ? 'Grown-up' : 'Back'} onPress={onBack} />
      <Text style={{ flex: 1, ...geist('600'), fontSize: 18, color: parent.color.ink }} numberOfLines={1}>
        {title}
      </Text>
      {score != null ? <ScorePill score={score} burst={burst ?? 0} /> : null}
    </View>
  );
}

function ParentProgress({ index, total }: { index: number; total: number }) {
  const reduced = useReducedMotion();
  const ratio = total <= 0 ? 0 : Math.max(0, Math.min(1, (index + 1) / total));
  const fill = useSharedValue(ratio);
  useEffect(() => {
    fill.value = reduced ? ratio : withTiming(ratio, { duration: 280, easing: Easing.out(Easing.cubic) });
  }, [fill, ratio, reduced]);
  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={{ marginTop: 12, height: 8, borderRadius: 4, backgroundColor: parent.color.surface2, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: 4, backgroundColor: parent.color.accent }, style]} />
    </View>
  );
}

function QuizChoice({
  option,
  hot,
  bad,
  good,
  dim,
  busy,
  locked,
  wrongTick,
  delay,
  onPick,
}: {
  option: QuizOption;
  hot: boolean;
  bad: boolean;
  good: boolean;
  dim: boolean;
  busy: boolean;
  locked: boolean;
  wrongTick: number;
  delay: number;
  onPick: (optionId: number) => void;
}) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const fade = useSharedValue(dim ? 0.5 : 1);
  useEffect(() => {
    if (!good || reduced) return;
    scale.value = withSequence(withTiming(1.03, { duration: 140 }), withTiming(1, { duration: 180 }));
  }, [good, reduced, scale]);
  useEffect(() => {
    const next = dim ? 0.5 : 1;
    fade.value = reduced ? next : withTiming(next, { duration: 180, easing: Easing.out(Easing.cubic) });
  }, [dim, fade, reduced]);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: fade.value }));
  return (
    <Animated.View
      entering={
        reduced || Platform.OS === 'web'
          ? undefined
          : FadeInDown.duration(240).delay(delay).easing(Easing.out(Easing.cubic))
      }>
      <GameShake token={bad ? wrongTick : 0}>
        <Animated.View style={pulse}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={option.text}
            disabled={busy || locked}
            onPress={() => onPick(option.id)}
            style={({ pressed }) => ({
              minHeight: 56,
              borderRadius: 20,
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: good ? parent.color.successSoft : bad ? parent.color.dangerSoft : hot ? parent.color.goldSoft : parent.color.surface,
              borderWidth: 1.5,
              borderColor: good ? parent.color.success : bad ? parent.color.danger : hot ? parent.color.gold : parent.color.border,
              opacity: pressed && !locked ? 0.92 : 1,
              ...shadow('e1'),
            })}>
            <Text style={{ flex: 1, ...geist('600'), fontSize: 17, color: parent.color.ink }}>{option.text}</Text>
          </Pressable>
        </Animated.View>
      </GameShake>
    </Animated.View>
  );
}

function Ask({
  item,
  title,
  index,
  total,
  hint,
  glow,
  wrong,
  wrongTick,
  right,
  note,
  busy,
  score,
  burst,
  onBack,
  locked = false,
  onPick,
  onText,
  onHint,
  onNext,
}: {
  item: QuizItem;
  title: string;
  index: number;
  total: number;
  hint: string | null;
  glow: number | null;
  wrong: number | null;
  wrongTick: number;
  right: number | null;
  note: string | null;
  busy: boolean;
  score: number;
  burst: number;
  onBack: () => void;
  locked?: boolean;
  onPick: (optionId: number) => void;
  onText: (text: string) => void;
  onHint: () => void;
  onNext: () => void;
}) {
  const line = item.text;
  const [typed, setTyped] = useState('');
  const [typedId, setTypedId] = useState(item.id);
  if (typedId !== item.id) {
    setTypedId(item.id);
    setTyped('');
  }
  useEffect(() => {
    speak(line);
    return () => stopSpeaking();
  }, [line]);
  const options = item.options;
  const letters = item.letters;
  const choice = isChoiceQuestion(item.kind);
  const last = index >= total - 1;
  return (
    <Screen
      footer={
        right != null ? (
          <LearnEnter from="up">
            <Button label={last ? 'Finish' : 'Next'} disabled={busy} onPress={onNext} />
          </LearnEnter>
        ) : item.hasHint ? (
          <Button label={hint ? 'Hint used' : 'Hint'} variant="secondary" disabled={Boolean(hint) || busy} onPress={onHint} />
        ) : undefined
      }>
      <BackRow title={title} onBack={onBack} score={score} burst={burst} locked={locked} />
      <Text style={{ ...geist('500'), fontSize: 13, letterSpacing: 0.8, color: parent.color.ink3 }}>{`QUESTION ${index + 1} OF ${total}`}</Text>
      <ParentProgress index={index} total={total} />
      <LearnEnter key={item.id}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Read question"
          onPress={() => speak(line)}
          style={{
            marginTop: 14,
            borderRadius: 20,
            backgroundColor: parent.color.surface,
            padding: 16,
            ...shadow('e1'),
          }}>
          <Text style={{ ...geist('600'), fontSize: 24, lineHeight: 30, color: parent.color.ink }}>{line}</Text>
          <Text style={{ marginTop: 8, ...geist('500'), fontSize: 14, color: parent.color.accent }}>Tap to hear it again</Text>
        </Pressable>
      </LearnEnter>
      {item.image ? (
        <LearnEnter key={`pic-${item.id}`}>
          <View
            style={{
              marginTop: 12,
              height: 168,
              borderRadius: 20,
              overflow: 'hidden',
              backgroundColor: parent.color.surface,
              ...shadow('e1'),
            }}>
            <Image source={{ uri: item.image }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
          </View>
        </LearnEnter>
      ) : null}
      {right != null ? (
        <LearnEnter>
          <Text accessibilityLiveRegion="polite" style={{ marginTop: 12, ...geist('600'), fontSize: 18, color: parent.color.success }}>
            {last ? 'Yes! Great job! Tap Finish to continue.' : 'Yes! Great job! Tap Next to continue.'}
          </Text>
        </LearnEnter>
      ) : wrong != null ? (
        <LearnEnter>
          <Text accessibilityLiveRegion="polite" style={{ marginTop: 12, ...geist('600'), fontSize: 18, color: parent.color.ink2 }}>
            Try again.
          </Text>
        </LearnEnter>
      ) : null}
      {hint ? (
        <LearnEnter>
          <Text style={{ marginTop: 10, ...geist('500'), fontSize: 15, color: parent.color.ink2 }}>{hint}</Text>
        </LearnEnter>
      ) : null}
      {choice ? (
        <View key={`choices-${item.id}`} style={{ marginTop: 16, gap: 10 }}>
          {options.map((option, slot) => (
            <QuizChoice
              key={`${item.id}-${option.id}`}
              option={option}
              hot={glow === option.id}
              bad={wrong === option.id}
              good={right === option.id}
              dim={right != null && right !== option.id}
              busy={busy}
              locked={right != null}
              wrongTick={wrongTick}
              delay={Math.min(slot, 4) * 50}
              onPick={onPick}
            />
          ))}
        </View>
      ) : item.kind === 'SPELLING' && letters.length > 0 ? (
        <LearnEnter key={`spell-${item.id}`}>
        <View style={{ marginTop: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
            {Array.from({ length: Math.max(typed.length, 1) }, (_, slot) => (
              <View
                key={slot}
                style={{
                  width: 42,
                  height: 52,
                  borderRadius: 12,
                  backgroundColor: parent.color.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1.5,
                  borderColor: parent.color.border,
                }}>
                <Text style={{ ...geist('600'), fontSize: 22, color: parent.color.ink }}>{typed[slot] ?? ''}</Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {letters.map((letter, slot) => (
              <Pressable
                key={`${letter}-${slot}`}
                accessibilityRole="button"
                accessibilityLabel={letter}
                disabled={busy || right != null}
                onPress={() => setTyped((value) => value + letter)}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  backgroundColor: parent.color.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: parent.color.border,
                }}>
                <Text style={{ ...geist('600'), fontSize: 20, color: parent.color.ink }}>{letter}</Text>
              </Pressable>
            ))}
          </View>
          <Button label="Check" disabled={!typed.trim() || busy || right != null} onPress={() => onText(typed.trim())} />
        </View>
        </LearnEnter>
      ) : (
        <LearnEnter>
          <View style={{ marginTop: 16, gap: 12 }}>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              editable={!busy && right == null}
              placeholder="Write the answer"
              placeholderTextColor={parent.color.ink3}
              autoCapitalize="none"
              autoCorrect={false}
              style={{
                minHeight: 56,
                borderRadius: 16,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                paddingHorizontal: 16,
                ...geist('500'),
                fontSize: 17,
                color: parent.color.ink,
              }}
            />
            <Button label="Check" disabled={!typed.trim() || busy || right != null} onPress={() => onText(typed.trim())} />
          </View>
        </LearnEnter>
      )}
      {note ? <Text style={{ marginTop: 10, ...geist('400'), fontSize: 14, color: parent.color.ink3 }}>{note}</Text> : null}
    </Screen>
  );
}
