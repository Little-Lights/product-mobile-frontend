import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';

import { deleteSchedule, listSchedule, patchSchedule, type TimeOfDay } from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import type { ScheduleRead } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { readPaused, writePaused } from '@/features/learn/stores/pause-store';
import { DAY_LETTERS, WEEK } from '@/features/routines/lib/shared';
import { itemArt } from '@/features/today/lib/art';
import { clock, formatDays, localIsoDate } from '@/features/today/lib/format';
import { readLessonMarks, setLessonMark, type LessonMarkState } from '@/features/today/lib/lesson-marks';
import { useDay } from '@/queries/use-day';
import { keys } from '@/queries/keys';
import { useRefreshPlans } from '@/queries/use-week';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

const SLOTS: { id: TimeOfDay; label: string; time: string }[] = [
  { id: 'MORNING', label: 'Morning', time: '08:00' },
  { id: 'AFTER_DINNER', label: 'After dinner', time: '18:00' },
  { id: 'BEDTIME', label: 'Bedtime', time: '20:00' },
];

function slotOf(row: ScheduleRead): TimeOfDay {
  if (row.time_of_day === 'AFTER_DINNER' || row.time_of_day === 'BEDTIME') return row.time_of_day;
  return 'MORNING';
}

function Tile({
  icon,
  label,
  sub,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  sub: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${sub}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 84,
        borderRadius: 20,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
        ...shadow('e1'),
      })}>
      <Icon name={icon} size={22} color={parent.color.ink} />
      <Text style={{ ...geist('600'), fontSize: 14, letterSpacing: -0.2, color: parent.color.ink }}>{label}</Text>
      <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{sub}</Text>
    </Pressable>
  );
}

export function LessonSheet({ itemId, onDate }: { itemId: number; onDate?: string }) {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const scheduleId = Math.abs(itemId);
  const day = useDay(childId, onDate);
  const refreshPlans = useRefreshPlans(childId);
  const schedule = useQuery({
    queryKey: keys.schedule(childId),
    queryFn: ({ signal }) => listSchedule(childId, signal),
    enabled: childId > 0,
  });
  const row = schedule.data?.schedule.find((item) => item.id === scheduleId);
  const activeDate = onDate ?? day.data?.date ?? localIsoDate();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href));

  const [paused, setPaused] = useState(false);
  const [mark, setMark] = useState<LessonMarkState | null>(null);
  const [editing, setEditing] = useState(false);
  const [editDays, setEditDays] = useState<string[]>([...WEEK]);
  const [editSlot, setEditSlot] = useState<TimeOfDay>('MORNING');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editError, setEditError] = useState('');
  const [localReady, setLocalReady] = useState(false);

  useEffect(() => {
    let live = true;
    if (childId < 1 || scheduleId < 1) return;
    void Promise.all([readPaused(childId), readLessonMarks(childId)]).then(([pausedRows, marks]) => {
      if (!live) return;
      setPaused(pausedRows.some((item) => item.scheduleId === scheduleId));
      setMark(marks.find((item) => item.scheduleId === scheduleId && item.onDate === activeDate)?.state ?? null);
      setLocalReady(true);
    });
    return () => {
      live = false;
    };
  }, [childId, scheduleId, activeDate]);

  const fail = (error: unknown) => {
    toast.show({ title: error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error') });
  };

  const title = row?.skill_title?.trim() || 'Lesson';
  const days = row?.days ?? [];
  const slot = row ? slotOf(row) : 'MORNING';
  const time = SLOTS.find((item) => item.id === slot)?.time ?? '08:00';
  const daysLabel = formatDays(days.length ? days : [...WEEK], 'short');
  const art = itemArt('play');
  const tablet = layout.device === 'tablet';
  const done = mark === 'DONE';
  const skipped = mark === 'SKIPPED';

  function openEditor() {
    if (!row) return;
    setEditDays(days.length ? [...days] : [...WEEK]);
    setEditSlot(slot);
    setEditError('');
    setConfirmDelete(false);
    setEditing(true);
  }

  function toggleDay(dayKey: string) {
    setEditDays((current) => (current.includes(dayKey) ? current.filter((item) => item !== dayKey) : [...current, dayKey]));
  }

  async function saveEdit() {
    if (!row || saving) return;
    if (editDays.length === 0) {
      setEditError('Pick at least one day.');
      return;
    }
    setSaving(true);
    setEditError('');
    try {
      await patchSchedule(row.id, { days: editDays, time_of_day: editSlot });
      refreshPlans();
      toast.show({ title: 'Lesson schedule updated', place: 'bottom', tick: true });
      setEditing(false);
      close();
    } catch (error) {
      setEditError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error'));
    } finally {
      setSaving(false);
    }
  }

  async function removeLesson() {
    if (!row || saving) return;
    setSaving(true);
    try {
      await deleteSchedule(row.id);
      refreshPlans();
      toast.show({ title: 'Removed from the schedule', place: 'bottom' });
      close();
    } catch (error) {
      setEditError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error'));
      setSaving(false);
    }
  }

  async function writeMark(next: LessonMarkState | null, message: string) {
    if (childId < 1 || scheduleId < 1) return;
    try {
      await setLessonMark(childId, scheduleId, activeDate, next);
      setMark(next);
      refreshPlans();
      toast.show({ title: message, place: 'bottom', tick: next === 'DONE' });
      close();
    } catch (error) {
      fail(error);
    }
  }

  async function togglePause() {
    if (!row || childId < 1) return;
    try {
      const current = await readPaused(childId);
      const nextPaused = !paused;
      const next = nextPaused
        ? [...current.filter((item) => item.scheduleId !== row.id), { scheduleId: row.id, skillId: row.skill_id, at: new Date().toISOString() }]
        : current.filter((item) => item.scheduleId !== row.id);
      await writePaused(childId, next);
      refreshPlans();
      toast.show({ title: nextPaused ? 'Paused until you resume' : 'Back on Today' });
      close();
    } catch (error) {
      fail(error);
    }
  }

  const loading = (schedule.isPending && !schedule.data) || !localReady;

  return (
    <View style={{ flex: 1, justifyContent: tablet ? 'center' : 'flex-end', alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={close}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: parent.color.overlay }}
      />
      <View
        style={{
          width: tablet ? Math.min(540, layout.width - 48) : '100%',
          maxHeight: layout.height * 0.88,
          backgroundColor: parent.color.bg,
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          borderBottomLeftRadius: tablet ? 32 : 0,
          borderBottomRightRadius: tablet ? 32 : 0,
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 24,
          ...shadow('e2'),
        }}>
        <View style={{ alignItems: 'center', marginBottom: 12 }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: parent.color.border2 }} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {loading ? <SkeletonRows rows={3} /> : null}
          {!loading && !row ? (
            <ErrorState
              title="Lesson didn't load"
              body="We could not find this lesson on the schedule."
              onRetry={() => void schedule.refetch()}
            />
          ) : null}

          {row && editing ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={{ ...geist('600'), fontSize: 19, letterSpacing: -0.4, color: parent.color.ink }}>Edit lesson</Text>
                <Pressable onPress={() => setEditing(false)} accessibilityRole="button">
                  <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink2 }}>Cancel</Text>
                </Pressable>
              </View>

              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2, marginBottom: 6 }}>Time of day</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {SLOTS.map((option) => {
                  const on = editSlot === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => setEditSlot(option.id)}
                      style={{
                        flex: 1,
                        minHeight: 44,
                        borderRadius: 14,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? parent.color.ink : parent.color.surface,
                        borderWidth: 1,
                        borderColor: on ? parent.color.ink : parent.color.border2,
                        paddingHorizontal: 4,
                      }}>
                      <Text style={{ ...geist('600'), fontSize: 12.5, color: on ? '#FFFFFF' : parent.color.ink2, textAlign: 'center' }}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2, marginTop: 14, marginBottom: 6 }}>Days</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {WEEK.map((dayKey, index) => {
                  const on = editDays.includes(dayKey);
                  return (
                    <Pressable
                      key={dayKey}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => toggleDay(dayKey)}
                      style={{
                        flex: 1,
                        height: 40,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? parent.color.ink : parent.color.surface,
                        borderWidth: 1,
                        borderColor: on ? parent.color.ink : parent.color.border2,
                      }}>
                      <Text style={{ ...geist('600'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink2 }}>{DAY_LETTERS[index]}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {editError ? (
                <Text style={{ marginTop: 10, ...geist('500'), fontSize: 13, color: parent.color.dangerInk, textAlign: 'center' }}>{editError}</Text>
              ) : null}

              <View style={{ marginTop: 16 }}>
                <Button label="Save changes" loading={saving} onPress={() => void saveEdit()} />
              </View>

              {!confirmDelete ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setConfirmDelete(true)}
                  style={{ marginTop: 12, minHeight: 36, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ ...geist('600'), fontSize: 13.5, color: parent.color.dangerInk }}>Remove from schedule</Text>
                </Pressable>
              ) : (
                <View style={{ marginTop: 12, flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setConfirmDelete(false)}
                    style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: parent.color.surface2 }}>
                    <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2 }}>Keep</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void removeLesson()}
                    style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: parent.color.dangerInk }}>
                    <Text style={{ ...geist('600'), fontSize: 13, color: '#FFFFFF' }}>Confirm remove</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : null}

          {row && !editing ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 18,
                    backgroundColor: art.fill,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {art.source ? <Image source={art.source} style={{ width: 52, height: 52 }} contentFit="contain" /> : null}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ ...geist('600'), fontSize: 21, lineHeight: 26, letterSpacing: -0.5, color: parent.color.ink }}>{title}</Text>
                  <Text variant="t2" style={{ marginTop: 2 }}>
                    {clock(time, true)}
                    {daysLabel ? ` · ${daysLabel}` : ''}
                    {' · Lesson'}
                    {skipped ? ' · Skipped' : ''}
                    {done ? ' · Done' : ''}
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 14 }}>
                <Button
                  label="Do it together"
                  icon="help-hand-heart"
                  onPress={() => {
                    if (!row.skill_id) return;
                    router.push({ pathname: '/learn/lesson/[id]', params: { id: String(row.skill_id) } } as Href);
                  }}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Tile
                  icon="skip-today-forward"
                  label={skipped ? 'Unskip' : 'Skip day'}
                  sub={skipped ? 'Show it again' : 'Nothing is marked done'}
                  onPress={() => void writeMark(skipped ? null : 'SKIPPED', skipped ? 'Lesson is back on this day' : 'Skipped for this day')}
                />
                <Tile icon="edit-pencil" label="Edit" sub="Time and days" onPress={openEditor} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Tile
                  icon="pause"
                  label={paused ? 'Resume' : 'Pause'}
                  sub={paused ? 'Show on Today' : 'Hide from Today'}
                  onPress={() => void togglePause()}
                />
                <Tile
                  icon="play"
                  label="Open lesson"
                  sub="Videos and games"
                  onPress={() => {
                    if (!row.skill_id) return;
                    router.push({ pathname: '/learn/lesson/[id]', params: { id: String(row.skill_id) } } as Href);
                  }}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={done ? 'Mark as not done' : 'Mark as done'}
                onPress={() => void writeMark(done ? null : 'DONE', done ? 'Marked as not done' : 'Marked as done')}
                style={{ marginTop: 14, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Icon name="tick-circle-filled" size={18} color={parent.color.success} />
                <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink2 }}>{done ? 'Marked as done · tap to undo' : 'Mark as done'}</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}
