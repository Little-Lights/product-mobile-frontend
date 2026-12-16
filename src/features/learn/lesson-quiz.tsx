import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { checkAnswer, getGame, recordHint, spendHint, submitPlay, type WireAnswer } from '@/api/endpoints/games';
import { getSkill } from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import type { GameQuestion, SkillStep } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/top-bar';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { GameShake } from '@/features/kid/game-stage';
import { speak, stopSpeaking } from '@/features/kid/speech';
import { ScorePill, mixOrder, useAnswerPoints } from '@/features/kid/play-games';
import { keys } from '@/queries/keys';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

type Phase = 'order' | 'ask' | 'done';

export function LessonQuiz({ skillId }: { skillId: number }) {
  const router = useRouter();
  const session = useSession();
  const client = useQueryClient();
  const childId = session.activeChild?.id ?? 0;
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
  const title = skill.data?.title?.trim() || 'Quiz';
  const [phase, setPhase] = useState<Phase>('order');
  const [placed, setPlaced] = useState<number[]>([]);
  const [miss, setMiss] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, WireAnswer>>({});
  const [hinted, setHinted] = useState<Record<number, boolean>>({});
  const [glow, setGlow] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const [right, setRight] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [coins, setCoins] = useState(0);
  const [busy, setBusy] = useState(false);
  const [missTick, setMissTick] = useState(0);
  const [wrongTick, setWrongTick] = useState(0);
  const lock = useRef(false);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const points = useAnswerPoints('quiz');

  useEffect(() => {
    return () => {
      if (wait.current) clearTimeout(wait.current);
    };
  }, []);

  const showOrder = steps.length >= 2 && phase === 'order';
  const question = questions[qIndex];

  async function pay(ref: string) {
    if (childId <= 0) {
      setNote('Choose a child first. A hint uses one coin from their jar.');
      return false;
    }
    try {
      await spendHint({ child_id: childId, game_key: 'quiz', ref_id: ref.slice(0, 36) });
      void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
      setNote(null);
      return true;
    } catch (caught) {
      setNote(caught instanceof ApiError && caught.code === 'not_enough_coins' ? 'You need a coin for a hint.' : messageFor('offline'));
      return false;
    }
  }

  function startQuestions() {
    if (questions.length === 0) {
      setPhase('done');
      return;
    }
    if (childId <= 0) {
      setNote('Choose a child on Today, then open this quiz again.');
      return;
    }
    setHint(null);
    setNote(null);
    setPhase('ask');
    setQIndex(0);
  }

  function tapStep(index: number) {
    if (placed.includes(index)) return;
    if (index !== placed.length) {
      setMiss(index);
      setMissTick((value) => value + 1);
      speak('Try again');
      return;
    }
    const next = [...placed, index];
    setPlaced(next);
    setMiss(null);
    setHint(null);
    void points.award(`step-${index}`);
    speak('Yes! One point.');
    if (next.length >= steps.length) startQuestions();
  }

  async function hintStep() {
    const next = steps[placed.length];
    if (!next) return;
    const paid = await pay(`o${childId}s${skillId}n${placed.length}`);
    if (!paid) return;
    const line = next.title?.trim() || 'the next step';
    setHint(line);
    speak(line);
  }

  async function finish(nextAnswers: Record<number, WireAnswer>) {
    if (lock.current || childId <= 0) return;
    const list = questions.map((row) => nextAnswers[row.id] ?? { question_id: row.id, used_hint: Boolean(hinted[row.id]) });
    lock.current = true;
    setBusy(true);
    try {
      const result = await submitPlay({ child_id: childId, skill_id: skillId, answers: list });
      setCoins(result.coins_earned ?? 0);
      void client.invalidateQueries({ queryKey: keys.coinJar(childId) });
      setPhase('done');
    } catch (caught) {
      setNote(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function pick(row: GameQuestion, optionId: number) {
    if (lock.current || childId <= 0 || right != null) return;
    lock.current = true;
    setBusy(true);
    let handed = false;
    try {
      const check = await checkAnswer(row.id, { child_id: childId, option_id: optionId });
      if (!check.correct) {
        setWrong(optionId);
        setWrongTick((value) => value + 1);
        speak('Try again');
        return;
      }
      const next = {
        ...answers,
        [row.id]: { question_id: row.id, option_id: optionId, used_hint: Boolean(hinted[row.id]) },
      };
      setAnswers(next);
      setWrong(null);
      setGlow(null);
      setRight(optionId);
      void points.award(`q-${row.id}`);
      speak('Yes! Great job!');
      handed = true;
      if (wait.current) clearTimeout(wait.current);
      const last = qIndex >= questions.length - 1;
      wait.current = setTimeout(() => {
        setRight(null);
        setHint(null);
        lock.current = false;
        setBusy(false);
        if (last) {
          void finish(next);
          return;
        }
        setQIndex((value) => value + 1);
      }, 800);
    } catch (caught) {
      setNote(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    } finally {
      if (!handed) {
        lock.current = false;
        setBusy(false);
      }
    }
  }

  async function hintQuestion(row: GameQuestion) {
    if (!row.has_hint || hinted[row.id]) return;
    const paid = await pay(`h${childId}q${row.id}`);
    if (!paid) return;
    try {
      const result = await recordHint(row.id, childId);
      setHinted((current) => ({ ...current, [row.id]: true }));
      setHint(result.hint ?? null);
      if (result.show_option_id) setGlow(result.show_option_id);
      if (result.hint) speak(result.hint);
    } catch (caught) {
      setNote(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
    }
  }

  if (skillId <= 0) {
    return (
      <Screen>
        <BackRow title="Quiz" onBack={() => router.back()} />
        <ErrorState title="This quiz is missing" onRetry={() => router.back()} />
      </Screen>
    );
  }

  if ((skill.isPending && !skill.data) || (game.isPending && !game.data)) {
    return (
      <Screen>
        <BackRow title="Quiz" onBack={() => router.back()} />
        <SkeletonRows rows={4} />
      </Screen>
    );
  }

  if (skill.isError && !skill.data) {
    return (
      <Screen>
        <BackRow title="Quiz" onBack={() => router.back()} />
        <ErrorState title="Quiz didn't load" onRetry={() => void skill.refetch()} />
      </Screen>
    );
  }

  if (phase === 'done') {
    return (
      <Screen footer={<Button label="Back to the lesson" onPress={() => router.back()} />}>
        <BackRow title={title} onBack={() => router.back()} />
        <Text style={{ ...geist('600'), fontSize: 28, lineHeight: 34, color: parent.color.ink }}>All done</Text>
        <Text style={{ marginTop: 8, ...geist('400'), fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>
          {points.score > 0
            ? `${points.score} ${points.score === 1 ? 'point' : 'points'} went into the jar.`
            : 'You put the steps in order.'}
        </Text>
        {coins > 0 ? (
          <Text style={{ marginTop: 6, ...geist('400'), fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>
            {`+${coins} coins for finishing.`}
          </Text>
        ) : null}
      </Screen>
    );
  }

  if (!showOrder && phase === 'order') {
    if (questions.length === 0) {
      return (
        <Screen footer={<Button label="Back" onPress={() => router.back()} />}>
          <BackRow title={title} onBack={() => router.back()} />
          <Text style={{ ...geist('400'), fontSize: 16, color: parent.color.ink2 }}>This lesson has no quiz yet.</Text>
        </Screen>
      );
    }
    if (childId <= 0 || !question) {
      return (
        <Screen footer={<Button label="Back" onPress={() => router.back()} />}>
          <BackRow title={title} onBack={() => router.back()} />
          <Text style={{ ...geist('400'), fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>
            {childId <= 0 ? 'Choose a child on Today, then open this quiz again.' : 'This question is missing.'}
          </Text>
        </Screen>
      );
    }
    return (
      <Ask
        question={question}
        title={title}
        index={qIndex}
        total={questions.length}
        hint={hint}
        glow={glow}
        wrong={wrong}
        wrongTick={wrongTick}
        right={right}
        note={note}
        busy={busy}
        score={points.score}
        burst={points.burst}
        onBack={() => router.back()}
        onPick={(id) => void pick(question, id)}
        onHint={() => void hintQuestion(question)}
      />
    );
  }

  if (phase === 'ask' && question) {
    return (
      <Ask
        question={question}
        title={title}
        index={qIndex}
        total={questions.length}
        hint={hint}
        glow={glow}
        wrong={wrong}
        wrongTick={wrongTick}
        right={right}
        note={note}
        busy={busy}
        score={points.score}
        burst={points.burst}
        onBack={() => router.back()}
        onPick={(id) => void pick(question, id)}
        onHint={() => void hintQuestion(question)}
      />
    );
  }

  return (
    <OrderAsk
      title={title}
      steps={steps}
      placed={placed}
      miss={miss}
      hint={hint}
      note={note}
      missTick={missTick}
      score={points.score}
      burst={points.burst}
      onBack={() => router.back()}
      onTap={tapStep}
      onHint={() => void hintStep()}
    />
  );
}

function BackRow({ title, onBack, score, burst }: { title: string; onBack: () => void; score?: number; burst?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
      <IconButton name="back-chevron-left" label="Back" onPress={onBack} />
      <Text style={{ flex: 1, ...geist('600'), fontSize: 18, color: parent.color.ink }} numberOfLines={1}>
        {title}
      </Text>
      {score != null ? <ScorePill score={score} burst={burst ?? 0} /> : null}
    </View>
  );
}

function OrderAsk({
  title,
  steps,
  placed,
  miss,
  hint,
  note,
  missTick,
  score,
  burst,
  onBack,
  onTap,
  onHint,
}: {
  title: string;
  steps: SkillStep[];
  placed: number[];
  miss: number | null;
  hint: string | null;
  note: string | null;
  missTick: number;
  score: number;
  burst: number;
  onBack: () => void;
  onTap: (index: number) => void;
  onHint: () => void;
}) {
  const cards = useMemo(
    () => mixOrder(steps.map((step, index) => ({ step, index })), steps.length + (steps[0]?.id ?? 1)),
    [steps],
  );
  useEffect(() => {
    speak('What comes next?');
    return () => stopSpeaking();
  }, []);
  return (
    <Screen>
      <BackRow title={title} onBack={onBack} score={score} burst={burst} />
      <Pressable accessibilityRole="button" accessibilityLabel="Read aloud" onPress={() => speak('What comes next?')}>
        <Text style={{ ...geist('600'), fontSize: 28, lineHeight: 34, color: parent.color.ink }}>What comes next?</Text>
      </Pressable>
      <ParentProgress index={placed.length - 1} total={steps.length} />
      <Text style={{ marginTop: 8, marginBottom: 14, ...geist('400'), fontSize: 15, color: parent.color.ink3 }}>
        {`${placed.length} of ${steps.length}. Tap the steps in order.`}
      </Text>
      {miss != null ? (
        <Text accessibilityLiveRegion="polite" style={{ marginBottom: 10, ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>
          Try again.
        </Text>
      ) : null}
      <View style={{ gap: 10 }}>
        {cards.map(({ step, index }) => {
          const done = placed.includes(index);
          return (
            <GameShake key={step.id ?? index} token={miss === index ? missTick : 0}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={step.title?.trim() || 'Step'}
                disabled={done}
                onPress={() => onTap(index)}
                style={({ pressed }) => ({
                  minHeight: 64,
                  borderRadius: 18,
                  paddingHorizontal: 16,
                  justifyContent: 'center',
                  backgroundColor: done ? parent.color.successSoft : miss === index ? parent.color.dangerSoft : parent.color.surface,
                  borderWidth: 1.5,
                  borderColor: done ? parent.color.success : miss === index ? parent.color.danger : parent.color.border,
                  transform: [{ scale: pressed && !done ? 0.985 : 1 }],
                  ...shadow('e1'),
                })}>
                <Text style={{ ...geist('600'), fontSize: 17, color: parent.color.ink }}>
                  {step.title?.trim() || step.description?.trim() || 'Step'}
                </Text>
              </Pressable>
            </GameShake>
          );
        })}
      </View>
      {hint ? <Text style={{ marginTop: 12, ...geist('500'), fontSize: 15, color: parent.color.ink2 }}>{hint}</Text> : null}
      {note ? <Text style={{ marginTop: 8, ...geist('400'), fontSize: 14, color: parent.color.ink3 }}>{note}</Text> : null}
      <View style={{ marginTop: 16 }}>
        <Button
          label={hint || placed.length >= steps.length ? 'Hint used' : 'Hint · 1 coin'}
          variant="secondary"
          disabled={Boolean(hint) || placed.length >= steps.length}
          onPress={onHint}
        />
      </View>
    </Screen>
  );
}

function ParentProgress({ index, total }: { index: number; total: number }) {
  const ratio = total <= 0 ? 0 : Math.max(0, Math.min(1, (index + 1) / total));
  return (
    <View style={{ marginTop: 12, height: 8, borderRadius: 4, backgroundColor: parent.color.surface2, overflow: 'hidden' }}>
      <View style={{ width: `${ratio * 100}%`, height: '100%', borderRadius: 4, backgroundColor: parent.color.accent }} />
    </View>
  );
}

function Ask({
  question,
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
  onPick,
  onHint,
}: {
  question: GameQuestion | undefined;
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
  onPick: (optionId: number) => void;
  onHint: () => void;
}) {
  const router = useRouter();
  const line = question?.text?.trim() || 'Which one?';
  useEffect(() => {
    if (!question) return;
    speak(line);
    return () => stopSpeaking();
  }, [line, question]);
  if (!question) {
    return (
      <Screen footer={<Button label="Back" onPress={() => router.replace('/learn/browse' as Href)} />}>
        <BackRow title={title} onBack={onBack} />
        <Text style={{ ...geist('400'), fontSize: 16, color: parent.color.ink2 }}>This question is missing.</Text>
      </Screen>
    );
  }
  const options = question.options ?? [];
  return (
    <Screen>
      <BackRow title={title} onBack={onBack} score={score} burst={burst} />
      <Text style={{ ...geist('500'), fontSize: 13, letterSpacing: 0.8, color: parent.color.ink3 }}>{`QUESTION ${index + 1} OF ${total}`}</Text>
      <ParentProgress index={index} total={total} />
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
      {right != null ? (
        <Text accessibilityLiveRegion="polite" style={{ marginTop: 12, ...geist('600'), fontSize: 18, color: parent.color.success }}>
          Yes! Great job!
        </Text>
      ) : wrong != null ? (
        <Text accessibilityLiveRegion="polite" style={{ marginTop: 12, ...geist('600'), fontSize: 18, color: parent.color.ink2 }}>
          Try again.
        </Text>
      ) : null}
      {hint ? <Text style={{ marginTop: 10, ...geist('500'), fontSize: 15, color: parent.color.ink2 }}>{hint}</Text> : null}
      <View style={{ marginTop: 16, gap: 10 }}>
        {options.map((option) => {
          const hot = glow === option.id;
          const bad = wrong === option.id;
          const good = right === option.id;
          return (
            <GameShake key={option.id} token={bad ? wrongTick : 0}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={option.text}
                disabled={busy || right != null}
                onPress={() => onPick(option.id)}
                style={({ pressed }) => ({
                  minHeight: 64,
                  borderRadius: 20,
                  paddingHorizontal: 16,
                  justifyContent: 'center',
                  backgroundColor: good ? parent.color.successSoft : bad ? parent.color.dangerSoft : hot ? parent.color.goldSoft : parent.color.surface,
                  borderWidth: 1.5,
                  borderColor: good ? parent.color.success : bad ? parent.color.danger : hot ? parent.color.gold : parent.color.border,
                  opacity: right != null && !good ? 0.55 : 1,
                  transform: [{ scale: pressed && right == null ? 0.985 : 1 }],
                  ...shadow('e1'),
                })}>
                <Text style={{ ...geist('600'), fontSize: 17, color: parent.color.ink }}>{option.text}</Text>
              </Pressable>
            </GameShake>
          );
        })}
      </View>
      {note ? <Text style={{ marginTop: 10, ...geist('400'), fontSize: 14, color: parent.color.ink3 }}>{note}</Text> : null}
      {question.has_hint ? (
        <View style={{ marginTop: 16 }}>
          <Button label={hint ? 'Hint used' : 'Hint · 1 coin'} variant="secondary" disabled={Boolean(hint) || busy} onPress={onHint} />
        </View>
      ) : null}
    </Screen>
  );
}
