import { speak, stopSpeaking } from '@/shared/speech';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardStickyView, useKeyboardState } from 'react-native-keyboard-controller';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { getStep } from '@/api/endpoints/games';
import { getSkill } from '@/api/endpoints/learning';
import { createNote } from '@/api/endpoints/notes';
import { ApiError, isOffline, messageFor } from '@/api/errors';
import type { SkillStep } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { IconButton } from '@/components/ui/top-bar';
import { LessonVideo } from '@/features/learn/components/lesson-video';
import { LearnEnter, LearnPop, useLearnPresence, useLearnSheetMotion } from '@/features/learn/components/motion';
import { LessonQuiz } from '@/features/learn/screens/lesson-quiz';
import { helpChoiceArt } from '@/features/today/lib/art';
import { himselfLabel, localIsoDate } from '@/features/today/lib/format';
import { Toggle } from '@/features/together/components/together-toggle';
import { enqueue, queuedAt } from '@/offline/queue';
import { useSession } from '@/providers/session-provider';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { fontFamily, geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';

const HELP_ART = [helpChoiceArt.self, helpChoiceArt.little, helpChoiceArt.together, helpChoiceArt.notToday] as const;

function stepName(step: SkillStep): string {
  return step.title?.trim() || step.description?.trim() || 'this step';
}

function stepSay(step: SkillStep): string {
  const title = step.title?.trim() || '';
  const description = step.description?.trim() || '';
  if (description && description !== title) return description;
  return title || description;
}

function orderedSteps(steps: SkillStep[]): SkillStep[] {
  return [...steps].sort((a, b) => a.id - b.id);
}

function StepDot({ on, idle, active }: { on: boolean; idle: number; active: number }) {
  const reduced = useReducedMotion();
  const width = useSharedValue(on ? active : idle);
  useEffect(() => {
    const next = on ? active : idle;
    width.value = reduced ? next : withTiming(next, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [active, idle, on, reduced, width]);
  const style = useAnimatedStyle(() => ({ width: width.value }));
  return (
    <Animated.View
      style={[
        {
          height: idle,
          borderRadius: 4,
          backgroundColor: on ? parent.color.ink : '#DCD3C5',
        },
        style,
      ]}
    />
  );
}

function Dots({ count, index, maxWidth }: { count: number; index: number; maxWidth: number }) {
  const gap = count > 14 ? 4 : 6;
  const active = count > 14 ? 16 : 26;
  const idle = count > 14 ? 6 : 8;
  const natural = count <= 0 ? 0 : active + Math.max(0, count - 1) * (idle + gap);
  const scale = natural > maxWidth && natural > 0 ? maxWidth / natural : 1;
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`Step ${index + 1} of ${count}`}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: gap * scale, maxWidth }}>
      {Array.from({ length: count }, (_, dot) => (
        <StepDot key={dot} on={dot === index} idle={idle * scale} active={active * scale} />
      ))}
    </View>
  );
}

function LoadingCard() {
  const shine = useSharedValue(0.55);
  useEffect(() => {
    shine.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [shine]);
  const anim = useAnimatedStyle(() => ({ opacity: shine.value }));
  const bone = '#EEE6DA';
  return (
    <View
      style={{
        marginTop: 8,
        backgroundColor: parent.color.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: parent.color.border,
        overflow: 'hidden',
      }}>
      {[0, 1, 2].map((row) => (
        <View
          key={row}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 14,
            paddingHorizontal: 14,
            borderBottomWidth: row === 2 ? 0 : 1,
            borderBottomColor: parent.color.border,
          }}>
          <Animated.View style={[{ width: 48, height: 48, borderRadius: 14, backgroundColor: bone }, anim]} />
          <View style={{ flex: 1, gap: 8 }}>
            <Animated.View style={[{ height: 12, width: '72%', borderRadius: 8, backgroundColor: bone }, anim]} />
            <Animated.View style={[{ height: 12, width: '46%', borderRadius: 8, backgroundColor: bone }, anim]} />
          </View>
        </View>
      ))}
    </View>
  );
}

function OfflineLine() {
  return (
    <View
      accessibilityRole="text"
      style={{
        marginTop: 4,
        marginBottom: 12,
        borderRadius: 14,
        paddingVertical: 10,
        paddingHorizontal: 14,
        backgroundColor: '#EFEAE2',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        width: '100%',
        minHeight: 44,
      }}>
      <Icon name="offline-wifi-off" size={18} color={parent.color.ink2} />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, color: parent.color.ink2 }}>
        You&apos;re offline. Showing what was saved.
      </Text>
    </View>
  );
}

export function LessonTogether({ skillId }: { skillId: number }) {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const online = useOnline();
  const client = useQueryClient();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const keyboardHeight = useKeyboardState((state) => state.height);
  const skill = useQuery({
    queryKey: keys.skill(skillId),
    queryFn: ({ signal }) => getSkill(skillId, signal),
    enabled: skillId > 0,
  });
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<'step' | 'break' | 'quiz' | 'finish' | 'how'>('step');
  const [helpIndex, setHelpIndex] = useState(1);
  const [win, setWin] = useState(true);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [talking, setTalking] = useState(false);
  const [failedStills, setFailedStills] = useState<string[]>([]);
  const posted = useRef({ note: false, win: false });
  const howOpen = view === 'how';
  const howMounted = useLearnPresence(howOpen);
  const howMotion = useLearnSheetMotion(howOpen);

  const lesson = skill.data;
  const steps = orderedSteps(lesson?.steps ?? []);
  const safeIndex = steps.length === 0 ? 0 : Math.min(index, steps.length - 1);
  const listed = steps[safeIndex];
  const detail = useQuery({
    queryKey: keys.step(listed?.id ?? 0),
    queryFn: ({ signal }) => getStep(listed?.id ?? 0, signal),
    enabled: (listed?.id ?? 0) > 0,
  });
  const step = detail.data ?? listed;
  const last = steps.length > 0 && safeIndex === steps.length - 1;
  const spokenLine = step
    ? [stepName(step), stepSay(step)].filter((part, index, parts) => Boolean(part) && parts.indexOf(part) === index).join('. ')
    : '';

  useEffect(() => {
    if (view !== 'step' || !spokenLine) {
      stopSpeaking();
      return;
    }
    speak(spokenLine, {
      onStart: () => setTalking(true),
      onDone: () => setTalking(false),
      onStopped: () => setTalking(false),
      onError: () => setTalking(false),
    });
    return () => stopSpeaking();
  }, [spokenLine, view]);
  const blocked = skillId < 1;
  const waiting = !lesson && !skill.isError && skill.isPending;
  const showSkeleton = !blocked && waiting && online && skill.fetchStatus !== 'paused';
  const showError = blocked || (!lesson && !showSkeleton);
  const labels = [
    himselfLabel(activeChild?.pronouns),
    'With a little help',
    'We did it together',
    'Not today, and that\u2019s ok',
  ];

  const leave = () => {
    stopSpeaking();
    setTalking(false);
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/learn' as Href);
  };

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (view !== 'how' && view !== 'quiz') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setView(view === 'how' ? 'finish' : 'step');
      return true;
    });
    return () => sub.remove();
  }, [view]);

  const frameMax = layout.device === 'tablet' ? 600 : undefined;
  const footMax = layout.device === 'tablet' ? 480 : undefined;
  const cardW = Math.min(Math.max(layout.column - layout.pad, 200), 420);
  const cardH = Math.min(cardW * (410 / 350), Math.max(180, layout.height * 0.42));

  const frame = (children: ReactNode, foot?: ReactNode) => (
    <View style={{ flex: 1, backgroundColor: parent.color.bg }}>
      <View
        style={{
          flex: 1,
          paddingTop: layout.insets.top + 7,
          width: '100%',
          maxWidth: frameMax,
          alignSelf: 'center',
          paddingHorizontal: layout.pad,
        }}>
        {children}
      </View>
      {foot ? (
        <View
          style={{
            paddingHorizontal: layout.pad,
            paddingTop: 12,
            paddingBottom: Math.max(layout.insets.bottom, 16),
            width: '100%',
            maxWidth: footMax,
            alignSelf: 'center',
            gap: 10,
          }}>
          {foot}
        </View>
      ) : null}
    </View>
  );

  const save = async () => {
    if (saving) return;
    if (childId < 1) {
      toast.show({ title: 'Choose a child first' });
      return;
    }
    const written = note.trim();
    const keepWin = win && helpIndex !== 3;
    const winBody = written || labels[helpIndex] || lesson?.title || '';
    const today = localIsoDate();
    if (!written && !keepWin) {
      leave();
      return;
    }
    setSaving(true);
    const queueMissed = async () => {
      if (written && !posted.current.note) {
        await enqueue({
          kind: 'note',
          id: `lesson-note-${skillId}-${today}`,
          childId,
          skillId,
          noteKind: 'note',
          body: written,
          happenedOn: today,
          createdAt: queuedAt(),
        });
      }
      if (keepWin && winBody && !posted.current.win) {
        await enqueue({
          kind: 'note',
          id: `lesson-win-${skillId}-${today}`,
          childId,
          skillId,
          noteKind: 'win',
          body: winBody,
          happenedOn: today,
          createdAt: queuedAt(),
        });
      }
    };
    try {
      if (written && !posted.current.note) {
        await createNote({
          child_id: childId,
          kind: 'note',
          body: written,
          skill_id: skillId,
          happened_on: today,
          visible_to_family: true,
        });
        posted.current.note = true;
      }
      if (keepWin && winBody && !posted.current.win) {
        await createNote({
          child_id: childId,
          kind: 'win',
          body: winBody,
          skill_id: skillId,
          happened_on: today,
          visible_to_family: true,
        });
        posted.current.win = true;
      }
      void client.invalidateQueries({ queryKey: keys.notes(childId) });
      toast.show({ title: keepWin ? 'Little win saved' : 'Saved' });
      leave();
    } catch (error) {
      if (isOffline(error)) {
        await queueMissed();
        toast.show({ title: "You're offline. We'll keep trying." });
        leave();
        return;
      }
      const title = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
      toast.show({ title });
      setSaving(false);
    }
  };

  if (showSkeleton) {
    return frame(
      <>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        <LoadingCard />
      </>,
    );
  }

  if (showError || !lesson) {
    return frame(
      <>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ErrorState
            title="This didn't load"
            body="Check your internet and try again."
            onRetry={() => {
              if (skillId > 0) void skill.refetch();
            }}
          />
        </View>
      </>,
    );
  }

  if (steps.length === 0) {
    const picture = mediaUrl(lesson.thumbnail_url);
    return frame(
      <>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 24 }}>
          <View
            style={{
              width: 148,
              height: 148,
              borderRadius: 74,
              overflow: 'hidden',
              backgroundColor: '#E7F0F8',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {picture ? (
              <Image
                source={{ uri: picture }}
                style={{ width: 148, height: 148 }}
                contentFit="cover"
                accessibilityLabel={lesson.title}
              />
            ) : null}
          </View>
          <Text
            accessibilityRole="header"
            style={{
              marginTop: 22,
              textAlign: 'center',
              ...geist('600'),
              fontSize: 28,
              lineHeight: 34,
              letterSpacing: -0.8,
              color: parent.color.ink,
            }}>
            {lesson.title}
          </Text>
          <Text style={{ marginTop: 8, textAlign: 'center', fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>
            This one has no steps yet.
          </Text>
        </View>
      </>,
      <Button label="Back" variant="secondary" onPress={leave} />,
    );
  }

  if (view === 'quiz') {
    return (
      <LessonQuiz
        skillId={skillId}
        onBack={() => setView('step')}
        onComplete={() => setView('finish')}
      />
    );
  }

  if (view === 'break' && step) {
    const name = stepName(step);
    return frame(
      <>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        <LearnEnter style={{ flex: 1 }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 12 }}>
          <View style={{ width: 230, height: 230, alignItems: 'center', justifyContent: 'center' }}>
            <View
              style={{
                position: 'absolute',
                width: 220,
                height: 220,
                borderRadius: 110,
                backgroundColor: '#F3E6D2',
              }}
            />
            <Image
              source={helpChoiceArt.notToday}
              style={{ width: 188, height: 188 }}
              contentFit="contain"
              accessibilityLabel="Take a break"
            />
          </View>
          <Text
            accessibilityRole="header"
            style={{
              marginTop: 26,
              textAlign: 'center',
              ...geist('600'),
              fontSize: layout.s(31),
              lineHeight: layout.s(36),
              letterSpacing: -1,
              color: parent.color.ink,
            }}>
            Take a break
          </Text>
          <Text style={{ marginTop: 8, textAlign: 'center', fontSize: 16, lineHeight: 23, color: parent.color.ink2 }}>
            We&apos;ll wait here. When you&apos;re both ready, you&apos;ll start again at{' '}
            <Text style={{ ...geist('600'), fontSize: 16, lineHeight: 23, color: parent.color.ink }}>{name}</Text>.
          </Text>
        </View>
        </LearnEnter>
      </>,
      <>
        <Button label="Carry on" onPress={() => setView('step')} />
        <Button
          label="Stop for today"
          variant="secondary"
          onPress={() => {
            toast.show({ title: 'Stopped for today' });
            leave();
          }}
        />
        <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Icon name="heart" size={14} color={parent.color.ink3} />
          <Text style={{ textAlign: 'center', fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
            Stopping is fine. Nothing is marked as missed.
          </Text>
        </View>
      </>,
    );
  }

  const picture = mediaUrl(lesson.thumbnail_url);
  const finish = frame(
    <LearnEnter style={{ flex: 1 }}>
    <View style={{ flex: 1 }}>
      <View style={{ height: 56, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', zIndex: 2 }}>
        <IconButton name="close-x" label="Close" onPress={leave} />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}
        keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', height: Math.min(320, Math.max(160, layout.height * 0.34)), alignItems: 'center', justifyContent: 'center' }}>
          {picture ? (
            <Image
              source={{ uri: picture }}
              style={{ width: '86%', height: '100%' }}
              contentFit="contain"
              accessibilityLabel={lesson.title}
            />
          ) : (
            <View style={{ width: 180, height: 180, borderRadius: 28, backgroundColor: '#E7F0F8' }} />
          )}
        </View>
        <View style={{ flexGrow: 1, minHeight: 12 }} />
        <Text
          accessibilityRole="header"
          style={{
            textAlign: 'center',
            ...geist('600'),
            fontSize: layout.s(32),
            lineHeight: layout.s(37),
            letterSpacing: -1,
            color: parent.color.ink,
          }}>
          {lesson.title}
        </Text>
        <Text
          style={{
            marginTop: 6,
            textAlign: 'center',
            fontFamily: fontFamily.serifItalic,
            fontSize: layout.s(25),
            lineHeight: layout.s(30),
            color: parent.color.accent,
          }}>
          Lovely work, you two.
        </Text>
        <Text style={{ marginTop: 8, marginBottom: 8, textAlign: 'center', fontSize: 16, lineHeight: 23, color: parent.color.ink2 }}>
          Take a moment together first. There&apos;s no rush.
        </Text>
      </ScrollView>
    </View>
    </LearnEnter>,
    <>
      <Button label="How did it go?" onPress={() => setView('how')} />
      <Button label="Not now" variant="ghost" onPress={leave} />
    </>,
  );

  if (view === 'finish' || view === 'how') {
    const sheetMax =
      keyboardHeight > 0
        ? Math.min(layout.height * 0.64, layout.height - layout.insets.top - 8)
        : layout.height * (layout.device === 'tablet' ? 0.88 : 0.92);
    const scrollMax = Math.max(88, sheetMax - 248);
    return (
      <View style={{ flex: 1 }}>
        {finish}
        {howMounted ? (
          <View style={StyleSheet.absoluteFill} pointerEvents={howOpen ? 'box-none' : 'none'}>
            <Animated.View style={[StyleSheet.absoluteFill, howMotion.overlay]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => setView('finish')}
                style={[StyleSheet.absoluteFill, { backgroundColor: parent.color.overlay }]}
              />
            </Animated.View>
            <KeyboardStickyView
              accessibilityViewIsModal
              offset={{ closed: 0, opened: 0 }}
              style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
              <Animated.View
                style={[
                  {
                    width: layout.device === 'tablet' ? Math.min(540, layout.width - 48) : '100%',
                    maxHeight: sheetMax,
                    backgroundColor: parent.color.bg,
                    borderTopLeftRadius: 32,
                    borderTopRightRadius: 32,
                    borderBottomLeftRadius: layout.device === 'tablet' ? 32 : 0,
                    borderBottomRightRadius: layout.device === 'tablet' ? 32 : 0,
                    paddingHorizontal: 20,
                    paddingTop: 10,
                    paddingBottom: keyboardHeight > 0 ? 12 : Math.max(layout.insets.bottom, 16) + 8,
                    ...shadow('e3'),
                  },
                  howMotion.sheet,
                ]}>
                <View
                  style={{
                    width: 40,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: parent.color.border2,
                    alignSelf: 'center',
                    marginBottom: 12,
                  }}
                />
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: scrollMax }}
                  contentContainerStyle={{ paddingBottom: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                    <View style={{ flex: 1, paddingTop: 6 }}>
                      <Text
                        accessibilityRole="header"
                        style={{ ...geist('600'), fontSize: 24, lineHeight: 29, letterSpacing: -0.6, color: parent.color.ink }}>
                        How did it go?
                      </Text>
                      <Text style={{ marginTop: 4, fontSize: 14, lineHeight: 19, color: parent.color.ink3 }}>
                        {lesson.title} · just now
                      </Text>
                    </View>
                    <IconButton name="close-x" label="Close" onPress={() => setView('finish')} />
                  </View>
                  <View style={{ marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {labels.map((label, choice) => {
                      const on = helpIndex === choice;
                      const art = HELP_ART[choice] ?? helpChoiceArt.together;
                      return (
                        <Pressable
                          key={label}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: on }}
                          accessibilityLabel={label}
                          onPress={() => setHelpIndex(choice)}
                          style={{
                            width: '48%',
                            flexGrow: 1,
                            minHeight: 118,
                            borderRadius: 20,
                            backgroundColor: on ? '#FFFDF8' : parent.color.surface,
                            borderWidth: on ? 1.5 : 1,
                            borderColor: on ? parent.color.ink : parent.color.border,
                            paddingVertical: 10,
                            paddingHorizontal: 12,
                            justifyContent: 'space-between',
                            ...shadow('e1'),
                          }}>
                          <Image source={art} style={{ width: 52, height: 52 }} contentFit="contain" accessible={false} />
                          <Text style={{ ...geist('600'), fontSize: 14.5, lineHeight: 18, letterSpacing: -0.2, color: parent.color.ink }}>
                            {label}
                          </Text>
                          <LearnPop show={on} style={{ position: 'absolute', right: 10, top: 10 }}>
                            <View
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: 11,
                                backgroundColor: parent.color.ink,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}>
                              <Icon name="tick" size={12} color="#FFFFFF" />
                            </View>
                          </LearnPop>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
                <View style={{ marginTop: 12 }}>
                  <TextField
                    accessibilityLabel="Add a note, if you like"
                    value={note}
                    onChangeText={setNote}
                    placeholder="Add a note, if you like"
                    maxLength={300}
                    right={
                      <View
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="microphone" size={20} color={parent.color.ink2} />
                      </View>
                    }
                  />
                </View>
                <View
                  style={{
                    marginTop: 10,
                    minHeight: 60,
                    borderRadius: 22,
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingHorizontal: 14,
                    ...shadow('e1'),
                  }}>
                  <Icon name="star-soft" size={22} color={parent.color.gold} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>
                      Save as a little win
                    </Text>
                    <Text variant="t2">Family can cheer it</Text>
                  </View>
                  <Toggle label="Save as a little win" value={win && helpIndex !== 3} onChange={setWin} />
                </View>
                <View style={{ marginTop: 14 }}>
                  <Button label="Save" loading={saving} onPress={() => void save()} />
                </View>
              </Animated.View>
            </KeyboardStickyView>
          </View>
        ) : null}
      </View>
    );
  }

  if (!step) return null;
  const line = stepName(step);
  const spoken = stepSay(step);
  const photo = mediaUrl(step.thumbnail_url);
  const still = [photo, picture].find((uri) => uri && !failedStills.includes(uri));
  const clip = still ? null : mediaUrl(step.video_url);
  return frame(
    <>
      <View style={{ height: 56, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: 0 }}>
          <IconButton name="close-x" label="Stop" onPress={leave} />
        </View>
        <Dots count={steps.length} index={safeIndex} maxWidth={Math.max(80, layout.column - layout.pad * 2 - 56)} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center', paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
        {!online ? <OfflineLine /> : null}
        <LearnEnter key={step.id} style={{ width: '100%', alignItems: 'center' }}>
        <View
          style={{
            marginTop: !online ? 0 : 12,
            width: cardW,
            height: cardH,
            borderRadius: 36,
            overflow: 'hidden',
            backgroundColor: '#E7F0F8',
            ...shadow('e2'),
          }}>
          {still ? (
            <Image
              source={{ uri: still }}
              onError={() => setFailedStills((current) => still ? [...current, still] : current)}
              style={{ width: '100%', height: '100%' }}
              contentFit="contain"
              accessibilityLabel={line || lesson.title}
            />
          ) : clip ? (
            <LessonVideo key={clip} uri={clip} autoPlay controls={false} loop fit="contain" paused={talking} />
          ) : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}><Text variant="small">Picture unavailable</Text></View>}
        </View>
        <Text
          accessibilityRole="header"
          style={{
            marginTop: 22,
            width: '100%',
            textAlign: 'center',
            ...geist('600'),
            fontSize: layout.s(32),
            lineHeight: layout.s(37),
            letterSpacing: -1,
            color: parent.color.ink,
          }}>
          {line}
        </Text>
        {spoken ? (
          <Text
            style={{
              marginTop: 10,
              width: '100%',
              textAlign: 'center',
              fontFamily: fontFamily.serifItalic,
              fontSize: layout.s(23),
              lineHeight: layout.s(28),
              color: parent.color.ink2,
            }}>
            {`Say \u201C${spoken}\u201D`}
          </Text>
        ) : null}
        </LearnEnter>
      </ScrollView>
    </>,
    <>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        {safeIndex > 0 ? (
          <IconButton
            name="back-chevron-left"
            label="Back a step"
            size={56}
            iconSize={22}
            onPress={() => {
              stopSpeaking();
              setTalking(false);
              setIndex(safeIndex - 1);
            }}
          />
        ) : null}
        <Button
          label={last ? 'All done' : 'Next'}
          iconEnd={last ? 'tick' : 'chevron-right'}
          onPress={() => {
            stopSpeaking();
            setTalking(false);
            if (last) setView('quiz');
            else setIndex(safeIndex + 1);
          }}
          style={{ flex: 1 }}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="We need a break"
        onPress={() => {
          stopSpeaking();
          setTalking(false);
          setView('break');
        }}
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <Icon name="pause-circle" size={19} color={parent.color.ink2} />
        <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink2 }}>We need a break</Text>
      </Pressable>
    </>,
  );
}
