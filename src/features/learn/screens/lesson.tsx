import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { getChildPin } from '@/api/endpoints/auth';
import { getGame } from '@/api/endpoints/games';
import {
  createSchedule,
  getSkill,
  listLibrary,
  scheduleLessonsBulk,
  type TimeOfDay,
} from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { IconButton } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { linesFor } from '@/utils/child-lines';
import { practiseHeading, TILES } from '@/features/learn/lib/catalog';
import { lessonArt } from '@/features/learn/lib/lesson-art';
import { LessonVideo } from '@/features/learn/components/lesson-video';
import { LearnEnter, LearnPress } from '@/features/learn/components/motion';
import { ALL_DAYS, TIMES, WEEK, type TimeId } from '@/constants/profile-catalog';
import { keys } from '@/queries/keys';
import { refreshChildPlans } from '@/queries/refresh-plans';
import { useSchedule } from '@/queries/use-kid';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';
import { shareContent, shareCopiedToast, shareFailedToast } from '@/utils/share';

function paramOne(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function LearnLesson() {
  const params = useLocalSearchParams<{ id?: string }>();
  const skillId = Number(paramOne(params.id) ?? 0);
  if (!Number.isInteger(skillId) || skillId < 1) {
    return (
      <Screen>
        <TopBack title="Lesson" />
        <ErrorState title="Lesson not found" body="This lesson is not available." />
      </Screen>
    );
  }
  return <LessonBody skillId={skillId} />;
}

function LessonBody({ skillId }: { skillId: number }) {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const online = useOnline();
  const layout = useLayout();
  const { activeChild, children } = useSession();
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = linesFor(activeChild?.pronouns, name || 'your child');

  const skill = useQuery({
    queryKey: keys.skill(skillId),
    queryFn: ({ signal }) => getSkill(skillId, signal),
  });
  const game = useQuery({
    queryKey: keys.game(skillId),
    queryFn: ({ signal }) => getGame(skillId, signal),
  });
  const library = useQuery({
    queryKey: keys.library,
    queryFn: ({ signal }) => listLibrary(signal),
  });
  const schedule = useSchedule(childId);

  const [sheet, setSheet] = useState(false);
  const [days, setDays] = useState<string[]>([...ALL_DAYS]);
  const [time, setTime] = useState<TimeId>('AFTER_DINNER');
  const [saving, setSaving] = useState(false);
  const [handing, setHanding] = useState(false);

  const saved = (schedule.data?.schedule ?? []).find((row) => row.skill_id === skillId);
  const lesson = useMemo(() => {
    if (!skill.data) return skill.data;
    return { ...skill.data, title: saved?.skill_title?.trim() || skill.data.title };
  }, [saved?.skill_title, skill.data]);
  const categoryName = lesson?.categories?.[0] ?? '';
  const practise = useMemo(() => {
    const steps = lesson?.steps ?? [];
    const lines = steps
      .map((step) => step.description?.trim() || step.title?.trim() || '')
      .filter(Boolean);
    if (lines.length) return lines;
    if (lesson?.summary?.trim()) return [lesson.summary.trim()];
    return [];
  }, [lesson]);

  const stepCount = lesson?.steps?.length ?? 0;
  const gameCount = game.data?.questions?.length ?? 0;
  const listedCount =
    lesson?.question_count ||
    library.data?.skills.find((row) => row.id === skillId)?.question_count ||
    0;
  const quizCount = gameCount || listedCount;
  const hasQuiz = Boolean(lesson?.has_game) || gameCount > 0 || listedCount > 0 || stepCount > 0;

  const lessonVideo =
    mediaUrl(lesson?.video_url) ?? mediaUrl(lesson?.steps?.find((step) => step.video_url)?.video_url);
  const lessonPoster =
    mediaUrl(lesson?.thumbnail_url) ??
    mediaUrl(lesson?.steps?.find((step) => step.thumbnail_url)?.thumbnail_url);
  const lessonStill = lessonArt(lesson?.title ?? '', categoryName);

  const ageLine =
    lesson?.age_min != null && lesson?.age_max != null
      ? `Ages ${lesson.age_min} to ${lesson.age_max}`
      : lesson?.age_min != null
        ? `Ages ${lesson.age_min}+`
        : '';

  function toggleDay(api: string) {
    setDays((current) => {
      if (current.includes(api)) {
        if (current.length === 1) return current;
        return current.filter((day) => day !== api);
      }
      return [...current, api];
    });
  }

  async function addLesson() {
    if (!activeChild || saved) {
      setSheet(false);
      return;
    }
    if (!online) {
      toast.show({ title: messageFor('offline') });
      return;
    }
    setSaving(true);
    try {
      await createSchedule({
        child_id: activeChild.id,
        skill_id: skillId,
        days,
        time_of_day: time as TimeOfDay,
      });
      refreshChildPlans(client, activeChild.id);
      setSheet(false);
      toast.show({
        title: name ? `Added to ${name}` : 'Lesson added',
        tick: true,
        dock: 'screen',
      });
    } catch (caught) {
      // Bulk fallback if single create is unavailable.
      try {
        await scheduleLessonsBulk({
          child_id: activeChild.id,
          skill_ids: [skillId],
          days,
          time_of_day: time as TimeOfDay,
        });
        refreshChildPlans(client, activeChild.id);
        setSheet(false);
        toast.show({ title: name ? `Added to ${name}` : 'Lesson added', tick: true, dock: 'screen' });
      } catch {
        toast.show({
          title: caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'),
        });
      }
    } finally {
      setSaving(false);
    }
  }

  function preview() {
    if (!activeChild || handing) return;
    if (children.length > 1) {
      router.push('/handover/who' as Href);
      return;
    }
    setHanding(true);
    void getChildPin(activeChild.id)
      .then((status) => {
        const params = { childId: String(activeChild.id) };
        if (status.pin_set) router.push({ pathname: '/handover/give', params });
        else router.push({ pathname: '/handover/pin', params: { ...params, intent: 'set' } });
      })
      .catch((caught: unknown) => {
        toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
      })
      .finally(() => setHanding(false));
  }

  if (skill.isPending && !lesson) {
    return (
      <Screen>
        <TopBack title="Lesson" />
        <SkeletonRows rows={5} />
      </Screen>
    );
  }

  if ((skill.isError || !lesson) && !skill.isPending) {
    return (
      <Screen>
        <TopBack title="Lesson" />
        {!online ? <OfflineBanner onRetry={() => void skill.refetch()} /> : null}
        <ErrorState
          title="Lessons didn't load"
          body={
            name
              ? `Check your internet. ${name}'s lessons that are already on this phone still play.`
              : undefined
          }
          onRetry={() => void skill.refetch()}
        />
      </Screen>
    );
  }

  if (!lesson) return null;

  const overview =
    lesson.overview?.trim() ||
    (name
      ? `Pip shows ${name} this lesson, then ${words.subject} plays short games.`
      : 'Pip shows this lesson, then short games.');

  return (
    <Screen
      padded={false}
      safeTop={false}
      footer={
        <View
          style={{
            width: '100%',
            maxWidth: layout.device === 'tablet' ? 520 : undefined,
            alignSelf: 'center',
            gap: 10,
          }}>
          <Button
            label="Do it together"
            icon="help-hand-heart"
            variant="white"
            onPress={() => router.push(`/learn/together/${skillId}` as Href)}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <IconButton name="eye-preview" label={name ? `See what ${name} sees` : 'Preview'} size={56} iconSize={22} onPress={preview} />
            <Button
              label={saved ? 'Added' : name ? `Add to ${name}` : 'Add'}
              icon={saved ? undefined : 'plus-2'}
              disabled={!!saved || saving}
              loading={saving}
              onPress={() => (saved ? undefined : setSheet(true))}
              style={{ flex: 1, alignSelf: 'stretch' }}
            />
          </View>
        </View>
      }>
      <View style={{ height: 348 + layout.insets.top, backgroundColor: '#F4DFC2', overflow: 'hidden' }}>
        {lessonVideo ? (
          <LessonVideo
            uri={lessonVideo}
            poster={lessonPoster}
            autoPlay={false}
            fit="cover"
            controlsBottom={64}
          />
        ) : lessonPoster ? (
          <Image source={{ uri: lessonPoster }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : lessonStill ? (
          <Image source={lessonStill} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : (
          <View style={{ flex: 1, backgroundColor: TILES[0] }} />
        )}
        <View
          style={{
            position: 'absolute',
            top: layout.insets.top + 10,
            left: 20,
            right: 20,
            flexDirection: 'row',
            alignItems: 'center',
          }}>
          <IconButton
            name="back-chevron-left"
            label="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/learn' as Href))}
          />
          <View style={{ flex: 1 }} />
          <IconButton
            name="share"
            label="Share"
            onPress={() => {
              void shareContent({
                title: lesson.title,
                message: [lesson.title, overview].filter(Boolean).join('\n\n') + '\n\nShared from Little Lights',
              }).then((outcome) => {
                if (outcome === 'copied') toast.show(shareCopiedToast());
                if (outcome === 'failed') toast.show(shareFailedToast());
              });
            }}
          />
        </View>
      </View>

      <LearnEnter>
      <View
        style={{
          marginTop: -40,
          backgroundColor: parent.color.bg,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingHorizontal: layout.pad,
          paddingTop: 20,
          paddingBottom: 24,
          minHeight: 420,
        }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {categoryName ? (
            <Pill label={categoryName} bg={parent.pill.accent.bg} color={parent.pill.accent.fg} />
          ) : null}
          {lesson.minutes ? <Pill label={`About ${lesson.minutes} min`} bg="#EFEBE3" color={parent.color.ink2} /> : null}
          {ageLine ? <Pill label={ageLine} bg="#EFEBE3" color={parent.color.ink2} /> : null}
        </View>

        <Text
          accessibilityRole="header"
          style={{ marginTop: 10, ...geist('600'), fontSize: 29, lineHeight: 36, letterSpacing: -1, color: parent.color.ink }}>
          {lesson.title}
        </Text>
        <Text style={{ marginTop: 2, ...geist('400'), fontSize: 15, lineHeight: 22, color: parent.color.ink2 }}>
          {overview}
        </Text>

        {practise.length ? (
          <>
            <Text
              style={{
                marginTop: 16,
                marginHorizontal: 2,
                marginBottom: 6,
                ...geist('600'),
                fontSize: 13,
                letterSpacing: 0.78,
                textTransform: 'uppercase',
                color: parent.color.ink3,
              }}>
              {practiseHeading(words)}
            </Text>
            {practise.map((line, index) => (
              <LearnEnter key={line} delay={80 + Math.min(index, 6) * 40}>
              <View style={{ flexDirection: 'row', gap: 10, paddingVertical: 5, alignItems: 'flex-start' }}>
                <Icon name="tick-circle-green-2" size={19} color={parent.color.success} />
                <Text style={{ flex: 1, ...geist('400'), fontSize: 15, lineHeight: 20, color: parent.color.ink }}>{line}</Text>
              </View>
              </LearnEnter>
            ))}
          </>
        ) : null}

        {hasQuiz ? (
          <>
            <Text
              style={{
                marginTop: 16,
                marginHorizontal: 2,
                marginBottom: 10,
                ...geist('600'),
                fontSize: 13,
                letterSpacing: 0.78,
                textTransform: 'uppercase',
                color: parent.color.ink3,
              }}>
              1 game inside
            </Text>
            <LearnPress
              accessibilityRole="button"
              accessibilityLabel="Play quiz"
              onPress={() => router.push(`/learn/quiz/${skillId}` as Href)}
              style={{
                width: '48%',
                flexGrow: 1,
                height: 62,
                borderRadius: 18,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                paddingLeft: 8,
                paddingRight: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                ...shadow('e1'),
              }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: parent.tile.butter,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink2 }}>Q</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ ...geist('600'), fontSize: 14.5, letterSpacing: -0.2 }} numberOfLines={1}>
                  Quiz
                </Text>
                <Text style={{ marginTop: 1, ...geist('400'), fontSize: 12.5, color: parent.color.ink3 }}>
                  {quizCount === 1 ? '1 question' : quizCount > 1 ? `${quizCount} questions` : 'Mixed questions'}
                </Text>
              </View>
            </LearnPress>
          </>
        ) : null}
      </View>
      </LearnEnter>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <Text style={{ ...geist('600'), fontSize: 24, lineHeight: 29, letterSpacing: -0.7, color: parent.color.ink }}>
          {`When should ${words.subject} play it?`}
        </Text>
        <Text style={{ marginTop: 4, ...geist('400'), fontSize: 15, color: parent.color.ink2 }}>{lesson.title}</Text>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 8 }}>
          <Text variant="label">Days</Text>
          {days.length >= WEEK.length ? (
            <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink3 }}>Every day</Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {WEEK.map((day) => {
            const on = days.includes(day.api);
            return (
              <LearnPress
                key={day.api}
                accessibilityRole="button"
                accessibilityLabel={day.name}
                accessibilityState={{ selected: on }}
                onPress={() => toggleDay(day.api)}
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? parent.color.ink : parent.color.surface,
                  borderWidth: 1,
                  borderColor: on ? parent.color.ink : parent.color.border2,
                }}>
                <Text style={{ ...geist('600'), fontSize: 14, color: on ? '#FFFFFF' : parent.color.ink2 }}>{day.letter}</Text>
              </LearnPress>
            );
          })}
        </View>

        <Text variant="label" style={{ marginTop: 16, marginBottom: 8 }}>
          Time of day
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TIMES.map((item) => {
            const on = time === item.id;
            return (
              <LearnPress
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setTime(item.id)}
                style={{
                  height: 38,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: on ? parent.color.ink : parent.color.border2,
                  backgroundColor: on ? parent.color.ink : parent.color.surface,
                  paddingHorizontal: 15,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('500'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink }}>{item.label}</Text>
              </LearnPress>
            );
          })}
        </View>

        <View style={{ marginTop: 20 }}>
          <Button
            label={name ? `Add to ${name}` : 'Add lesson'}
            loading={saving}
            disabled={saving}
            onPress={() => void addLesson()}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

function TopBack({ title }: { title: string }) {
  const router = useRouter();
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 0 }}>
      <IconButton
        name="back-chevron-left"
        label="Back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/learn' as Href))}
      />
      <Text style={{ flex: 1, textAlign: 'center', ...geist('600'), fontSize: 16 }}>{title}</Text>
      <View style={{ width: 44 }} />
    </View>
  );
}

function Pill({ label, bg, color }: { label: string; bg: string; color: string }) {
  return (
    <View style={{ height: 24, borderRadius: 999, paddingHorizontal: 9, backgroundColor: bg, justifyContent: 'center' }}>
      <Text style={{ ...geist('600'), fontSize: 12, color }}>{label}</Text>
    </View>
  );
}
