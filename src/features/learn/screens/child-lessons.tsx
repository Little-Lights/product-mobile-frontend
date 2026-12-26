import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { getChildPin } from '@/api/endpoints/auth';
import { deleteSchedule, listCategories, listLibrary, patchSchedule } from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import type { ScheduleRead, SkillRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { IconButton } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { linesFor } from '@/utils/child-lines';
import { byPosition, categoryTileColor, learnArt, whenLine } from '@/features/learn/lib/catalog';
import { LessonMark } from '@/features/learn/lib/lesson-art';
import { LearnDock, LearnEnter, LearnFade, LearnPop, LearnPress, useLearnPresence } from '@/features/learn/components/motion';
import { pausedOn, readPaused, writePaused, type PausedLesson } from '@/features/learn/stores/pause-store';
import { ALL_DAYS, WEEK } from '@/constants/profile-catalog';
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

export function ChildLessons() {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const online = useOnline();
  const layout = useLayout();
  const { activeChild, children } = useSession();
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = linesFor(activeChild?.pronouns, name || 'your child');
  const who =
    words.subject === 'he' || words.subject === 'she' || words.subject === 'they'
      ? words.subject.charAt(0).toUpperCase() + words.subject.slice(1)
      : name || 'They';
  const verb = words.subject === 'they' ? 'play' : 'plays';

  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [daysOpen, setDaysOpen] = useState(false);
  const [days, setDays] = useState<string[]>([...ALL_DAYS]);
  const [busy, setBusy] = useState(false);
  const [handing, setHanding] = useState(false);
  const [paused, setPaused] = useState<PausedLesson[]>([]);

  const schedule = useSchedule(childId);
  const library = useQuery({
    queryKey: keys.library,
    queryFn: ({ signal }) => listLibrary(signal),
  });
  const categories = useQuery({
    queryKey: keys.categories,
    queryFn: ({ signal }) => listCategories(signal),
  });

  const refetchSchedule = schedule.refetch;
  useFocusEffect(
    useCallback(() => {
      if (childId > 0) void refetchSchedule();
    }, [childId, refetchSchedule]),
  );

  const skills = useMemo(() => library.data?.skills ?? [], [library.data?.skills]);
  const skillById = useMemo(() => new Map(skills.map((row) => [row.id, row])), [skills]);
  const categoryById = useMemo(
    () => new Map((categories.data?.categories ?? []).map((row) => [row.id, row.name])),
    [categories.data?.categories],
  );
  const rows = byPosition(schedule.data?.schedule ?? []);
  const pausedIds = useMemo(() => new Set(paused.map((row) => row.scheduleId)), [paused]);
  const activeRows = rows.filter((row) => !pausedIds.has(row.id));
  const pausedRows = rows.filter((row) => pausedIds.has(row.id));

  useEffect(() => {
    if (!childId || !schedule.data) return;
    let live = true;
    const liveIds = new Set(schedule.data.schedule.map((row) => row.id));
    void readPaused(childId).then((stored) => {
      if (!live) return;
      const kept = stored.filter((row) => liveIds.has(row.scheduleId));
      setPaused(kept);
      if (kept.length !== stored.length) void writePaused(childId, kept);
    });
    return () => {
      live = false;
    };
  }, [childId, schedule.data]);

  const ready = !!schedule.data;
  const loading = schedule.isLoading && !ready;
  const failed = schedule.isError && !ready;

  function back() {
    if (selecting) {
      setSelecting(false);
      setPicked([]);
      setDaysOpen(false);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/learn' as Href);
  }

  function startSelect() {
    setSelecting(true);
    setPicked([]);
  }

  function togglePick(id: number) {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function openDays() {
    if (!picked.length) return;
    const selected = rows.filter((row) => picked.includes(row.id));
    const first = selected[0]?.days ?? [...ALL_DAYS];
    const same = selected.every((row) => {
      const a = [...(row.days ?? [])].sort().join(',');
      const b = [...first].sort().join(',');
      return a === b;
    });
    setDays(same && first.length ? [...first] : [...ALL_DAYS]);
    setDaysOpen(true);
  }

  function toggleDay(api: string) {
    setDays((current) => {
      if (current.includes(api)) {
        if (current.length === 1) return current;
        return current.filter((day) => day !== api);
      }
      return [...current, api];
    });
  }

  async function saveDays() {
    if (!picked.length || !days.length || busy) return;
    if (!online) {
      toast.show({ title: messageFor('offline') });
      return;
    }
    setBusy(true);
    try {
      await Promise.all(picked.map((id) => patchSchedule(id, { days })));
      refreshChildPlans(client, childId);
      setDaysOpen(false);
      setSelecting(false);
      setPicked([]);
      toast.show({ title: picked.length === 1 ? 'Days updated' : 'Days updated for lessons' });
    } catch (caught) {
      toast.show({
        title: caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function removePicked() {
    if (!picked.length || busy) return;
    if (!online) {
      toast.show({ title: messageFor('offline') });
      return;
    }
    setBusy(true);
    try {
      await Promise.all(picked.map((id) => deleteSchedule(id)));
      refreshChildPlans(client, childId);
      const count = picked.length;
      setSelecting(false);
      setPicked([]);
      toast.show({ title: count === 1 ? '1 lesson removed' : `${count} lessons removed` });
    } catch (caught) {
      toast.show({
        title: caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function pausePicked() {
    if (!picked.length || busy) return;
    const now = new Date().toISOString();
    const byId = new Map(rows.map((row) => [row.id, row.skill_id]));
    const extra = picked.flatMap((id) => {
      const skillId = byId.get(id);
      return skillId ? [{ scheduleId: id, skillId, at: now }] : [];
    });
    const next = [...paused.filter((row) => !picked.includes(row.scheduleId)), ...extra];
    setPaused(next);
    await writePaused(childId, next);
    refreshChildPlans(client, childId);
    const count = picked.length;
    setSelecting(false);
    setPicked([]);
    toast.show({ title: count === 1 ? 'Lesson paused' : 'Lessons paused' });
  }

  async function resume(scheduleId: number) {
    const next = paused.filter((row) => row.scheduleId !== scheduleId);
    setPaused(next);
    await writePaused(childId, next);
    refreshChildPlans(client, childId);
  }

  function handOver() {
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

  const title = selecting ? 'Pick lessons' : name ? `${name}'s lessons` : 'Lessons';
  const emptyBody = name
    ? `Pick a few from the library. ${name} will see them next time ${words.subject} ${verb}.`
    : 'Pick a few from the library.';
  const dockOpen = selecting && picked.length > 0;
  const dockMounted = useLearnPresence(dockOpen);
  const handMounted = useLearnPresence(!selecting && rows.length > 0);

  if (failed) {
    return (
      <Screen>
        <TopBar title={title} onBack={back} />
        <ErrorState
          title="Lessons didn't load"
          body={
            name
              ? `Check your internet. ${name}'s lessons that are already on this phone still play.`
              : 'Check your internet. Lessons that are already on this phone still play.'
          }
          onRetry={() => void schedule.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        dockMounted ? (
          <LearnDock show={dockOpen}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingVertical: 7,
              paddingLeft: 4,
              paddingRight: 7,
              borderRadius: 24,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              ...shadow('e3'),
              maxWidth: layout.device === 'tablet' ? 520 : undefined,
              alignSelf: 'center',
              width: '100%',
            }}>
            <Text style={{ flex: 1, paddingLeft: 8, ...geist('600'), fontSize: 14 }} numberOfLines={1}>
              {picked.length === 1 ? '1 picked' : `${picked.length} picked`}
            </Text>
            <FooterBtn icon="calendar" label="Days" onPress={openDays} disabled={busy} />
            <FooterBtn icon="pause-filled" label="Pause" onPress={() => void pausePicked()} disabled={busy} />
            <FooterBtn
              icon="remove-minus-circle-red"
              label="Remove"
              danger
              onPress={() => void removePicked()}
              disabled={busy}
            />
          </View>
          </LearnDock>
        ) : undefined
      }>
      <TopBar
        title={title}
        onBack={selecting ? undefined : back}
        right={
          selecting ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Done" onPress={() => back()} hitSlop={8}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Done</Text>
            </Pressable>
          ) : rows.length ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Select" onPress={startSelect} hitSlop={8}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Select</Text>
            </Pressable>
          ) : (
            <View style={{ width: 44 }} />
          )
        }
      />

      {!online ? <OfflineBanner onRetry={() => void schedule.refetch()} /> : null}

      {loading ? (
        <View style={{ marginTop: 14 }}>
          <SkeletonRows rows={5} />
        </View>
      ) : null}

      {!loading && !rows.length ? (
        <View style={{ alignItems: 'center', marginTop: 90, paddingHorizontal: 8 }}>
          <Image source={learnArt.play} style={{ width: 130, height: 130 }} contentFit="contain" />
          <Text style={{ marginTop: 14, ...geist('600'), fontSize: 21, letterSpacing: -0.5, color: parent.color.ink }}>
            No lessons yet
          </Text>
          <Text
            style={{
              marginTop: 8,
              textAlign: 'center',
              maxWidth: 300,
              ...geist('400'),
              fontSize: 16,
              lineHeight: 23,
              letterSpacing: -0.1,
              color: parent.color.ink2,
            }}>
            {emptyBody}
          </Text>
          <View style={{ width: '100%', marginTop: 24 }}>
            <Button
              label="Pick lessons"
              icon="plus"
              onPress={() => router.push('/learn/browse' as Href)}
            />
          </View>
        </View>
      ) : null}

      {!loading && rows.length ? (
        <>
          <Text style={{ marginTop: 4, marginHorizontal: 2, ...geist('400'), fontSize: 15, lineHeight: 22, color: parent.color.ink2 }}>
            {selecting
              ? 'Pick the lessons you want to change.'
              : `${who} ${verb} them in this order. Tap Select to change days or remove.`}
          </Text>

          {handMounted ? (
            <LearnFade show={!selecting}>
            <LearnPress
              accessibilityRole="button"
              accessibilityLabel={name ? `Hand to ${name}` : 'Hand to child'}
              disabled={!activeChild || handing}
              onPress={handOver}
              style={{
                marginTop: 10,
                height: 56,
                borderRadius: 28,
                backgroundColor: parent.color.ink,
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: 6,
                paddingRight: 20,
                gap: 12,
                ...shadow('e2'),
              }}>
              <Avatar uri={mediaUrl(activeChild?.avatar_url)} name={name} size={44} />
              <Text style={{ flex: 1, ...geist('600'), fontSize: 16.5, letterSpacing: -0.2, color: '#FFFFFF' }} numberOfLines={1}>
                {name ? `Hand to ${name}` : 'Hand to child'}
              </Text>
              <Text style={{ ...geist('500'), fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>Child mode</Text>
              <Icon name="chevron-right" size={18} color="#FFFFFF" />
            </LearnPress>
            </LearnFade>
          ) : null}

          {activeRows.length ? (
            <Text
              style={{
                marginTop: 16,
                marginHorizontal: 4,
                marginBottom: 10,
                ...geist('600'),
                fontSize: 13,
                letterSpacing: 0.78,
                textTransform: 'uppercase',
                color: parent.color.ink3,
              }}>
              Coming up
            </Text>
          ) : null}

          {activeRows.length ? (
            <View
              style={{
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                borderRadius: 22,
                overflow: 'hidden',
                ...shadow('e1'),
              }}>
              {activeRows.map((row, index) => (
                <LearnEnter key={row.id} delay={Math.min(index, 8) * 35}>
                <LessonRow
                  row={row}
                  index={index}
                  skill={skillById.get(row.skill_id)}
                  categoryName={categoryById.get(skillById.get(row.skill_id)?.category_id ?? -1) ?? ''}
                  selecting={selecting}
                  selected={picked.includes(row.id)}
                  onToggle={() => togglePick(row.id)}
                  onOpen={() =>
                    router.push({ pathname: '/learn/lesson/[id]', params: { id: String(row.skill_id) } } as Href)
                  }
                />
                </LearnEnter>
              ))}
            </View>
          ) : null}

          {!selecting && pausedRows.length ? (
            <>
              <Text
                style={{
                  marginTop: 22,
                  marginHorizontal: 4,
                  marginBottom: 10,
                  ...geist('600'),
                  fontSize: 13,
                  letterSpacing: 0.78,
                  textTransform: 'uppercase',
                  color: parent.color.ink3,
                }}>
                Paused
              </Text>
              <View
                style={{
                  backgroundColor: parent.color.surface,
                  borderWidth: 1,
                  borderColor: parent.color.border,
                  borderRadius: 22,
                  overflow: 'hidden',
                  ...shadow('e1'),
                }}>
                {pausedRows.map((row, index) => (
                  <LearnEnter key={row.id} delay={Math.min(index, 6) * 35}>
                  <PausedRow
                    row={row}
                    index={index}
                    skill={skillById.get(row.skill_id)}
                    categoryName={categoryById.get(skillById.get(row.skill_id)?.category_id ?? -1) ?? ''}
                    when={pausedOn(paused.find((item) => item.scheduleId === row.id)?.at ?? '')}
                    onResume={() => void resume(row.id)}
                  />
                  </LearnEnter>
                ))}
              </View>
            </>
          ) : null}

          {!selecting ? (
            <LearnPress
              accessibilityRole="button"
              accessibilityLabel="Add lessons"
              onPress={() => router.push('/learn/browse' as Href)}
              style={{
                marginTop: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                paddingVertical: 14,
                paddingHorizontal: 16,
                borderRadius: 20,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: '#CFC6B6',
              }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: parent.color.surface,
                  borderWidth: 1,
                  borderColor: parent.color.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Icon name="plus-2" size={18} color={parent.color.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink }}>Add lessons</Text>
                <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13.5, lineHeight: 18, color: parent.color.ink2 }}>
                  From the library
                </Text>
              </View>
            </LearnPress>
          ) : null}
        </>
      ) : null}

      <BottomSheet visible={daysOpen} onClose={() => setDaysOpen(false)}>
        <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.5, color: parent.color.ink }}>Days</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 8 }}>
          <Text variant="label">Which days</Text>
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
        <View style={{ marginTop: 20 }}>
          <Button label="Save days" loading={busy} disabled={busy || !days.length} onPress={() => void saveDays()} />
        </View>
      </BottomSheet>
    </Screen>
  );
}

function TopBar({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {onBack ? (
        <IconButton name="back-chevron-left" label="Back" onPress={onBack} />
      ) : (
        <View style={{ width: 44 }} />
      )}
      <Text style={{ flex: 1, textAlign: 'center', ...geist('600'), fontSize: 16, color: parent.color.ink }} numberOfLines={1}>
        {title}
      </Text>
      <View style={{ minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' }}>{right ?? <View style={{ width: 44 }} />}</View>
    </View>
  );
}

function FooterBtn({
  icon,
  label,
  onPress,
  disabled,
  danger,
}: {
  icon: 'calendar' | 'pause-filled' | 'remove-minus-circle-red';
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        height: 44,
        borderRadius: 999,
        paddingHorizontal: 9,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: danger ? '#FBE3DE' : parent.color.surface,
        borderWidth: danger ? 0 : 1,
        borderColor: parent.color.border2,
        opacity: disabled ? 0.45 : 1,
      }}>
      <Icon name={icon} size={15} color={danger ? '#A3321F' : parent.color.ink} />
      <Text style={{ ...geist('600'), fontSize: 14, color: danger ? '#A3321F' : parent.color.ink }}>{label}</Text>
    </Pressable>
  );
}

function LessonRow({
  row,
  index,
  skill,
  categoryName,
  selecting,
  selected,
  onToggle,
  onOpen,
}: {
  row: ScheduleRead;
  index: number;
  skill?: SkillRead;
  categoryName: string;
  selecting: boolean;
  selected: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const title = row.skill_title || skill?.title || 'Lesson';
  const color = categoryTileColor(skill?.title ?? title, index);
  return (
    <LearnPress
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={selecting ? { selected } : undefined}
      onPress={selecting ? onToggle : onOpen}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        paddingVertical: 10,
        paddingHorizontal: 14,
        minHeight: 72,
        borderTopWidth: index ? 1 : 0,
        borderTopColor: parent.color.border,
      }}>
      <View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
        <LearnFade show={!selecting}>
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: index === 0 ? parent.color.ink : parent.color.surface2,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 13, color: index === 0 ? '#FFFFFF' : parent.color.ink2 }}>{index + 1}</Text>
          </View>
        </LearnFade>
        <LearnFade show={selecting} style={{ position: 'absolute' }}>
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              borderWidth: selected ? 0 : 1.5,
              borderColor: parent.color.border2,
              backgroundColor: selected ? parent.color.ink : '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <LearnPop show={selected}>
              <Icon name="tick" size={14} color="#FFFFFF" />
            </LearnPop>
          </View>
        </LearnFade>
      </View>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}>
        <LessonMark
          title={title}
          categoryName={categoryName}
          uri={mediaUrl(skill?.thumbnail_url)}
          size={41}
          letter={<Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>{title.slice(0, 1)}</Text>}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2 }} numberOfLines={1}>
          {title}
        </Text>
        <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }} numberOfLines={1}>
          {whenLine(row.days, row.time_of_day)}
        </Text>
      </View>
    </LearnPress>
  );
}

function PausedRow({
  row,
  index,
  skill,
  categoryName,
  when,
  onResume,
}: {
  row: ScheduleRead;
  index: number;
  skill?: SkillRead;
  categoryName: string;
  when: string;
  onResume: () => void;
}) {
  const title = row.skill_title || skill?.title || 'Lesson';
  const color = categoryTileColor(skill?.title ?? title, index);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        paddingVertical: 10,
        paddingHorizontal: 14,
        minHeight: 72,
        borderTopWidth: index ? 1 : 0,
        borderTopColor: parent.color.border,
      }}>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}>
        <LessonMark
          title={title}
          categoryName={categoryName}
          uri={mediaUrl(skill?.thumbnail_url)}
          size={41}
          letter={<Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>{title.slice(0, 1)}</Text>}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2 }} numberOfLines={1}>
          {title}
        </Text>
        <Text style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }} numberOfLines={1}>
          {when}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Resume ${title}`}
        onPress={onResume}
        style={{
          height: 34,
          borderRadius: 999,
          paddingHorizontal: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border2,
        }}>
        <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink }}>Resume</Text>
      </Pressable>
    </View>
  );
}
