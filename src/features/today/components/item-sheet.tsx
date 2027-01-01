import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { deleteDayItem, patchDayItem, postOccurrence } from '@/api/endpoints/routine';
import { ApiError, isOffline, messageFor } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { DAY_LETTERS, WEEK, parseClock, prettyTime } from '@/features/routines/lib/shared';
import { LessonSheet } from '@/features/today/components/lesson-sheet';
import { itemArt } from '@/features/today/lib/art';
import {
  addIsoDays,
  clock,
  deviceTimeZone,
  formatDays,
  laterTime,
  localIsoDate,
  shortVisitWhen,
  weekdayLong,
  withLine,
} from '@/features/today/lib/format';
import { enqueue, queuedAt } from '@/offline/queue';
import { useSession } from '@/providers/session-provider';
import { useDay, useDayItem, useItemHistory, usePeople } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useRefreshPlans } from '@/queries/use-week';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

type ScheduleMode = 'every' | 'days' | 'date';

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

export function ItemSheet({ itemId, onDate }: { itemId: number; onDate?: string }) {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const online = useOnline();
  const { me, activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const day = useDay(childId, onDate);
  const directItem = useDayItem(itemId);
  const history = useItemHistory(itemId);
  const people = usePeople(childId);
  const refreshPlans = useRefreshPlans(childId);
  const item = day.data?.items.find((row) => row.id === itemId) ?? directItem.data;
  const activeDate = onDate ?? day.data?.date ?? localIsoDate();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href));

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editMode, setEditMode] = useState<ScheduleMode>('every');
  const [editDays, setEditDays] = useState<string[]>([...WEEK]);
  const [editDate, setEditDate] = useState(activeDate);
  const [editTime, setEditTime] = useState('07:30');
  const [editPaused, setEditPaused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editError, setEditError] = useState('');



  function openEditor() {
    if (!item) return;
    setEditTitle(item.title);
    if (item.on_date) {
      setEditMode('date');
      setEditDate(item.on_date);
      setEditDays([...WEEK]);
    } else if ((item.days?.length ?? 0) >= 7) {
      setEditMode('every');
      setEditDays([...WEEK]);
      setEditDate(activeDate);
    } else {
      setEditMode('days');
      setEditDays(item.days?.length ? [...item.days] : [...WEEK]);
      setEditDate(activeDate);
    }
    setEditTime(prettyTime(item.time_local));
    setEditPaused(Boolean(item.paused));
    setEditError('');
    setConfirmDelete(false);
    setEditing(true);
  }

  function toggleEditDay(d: string) {
    setEditDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  }

  async function saveEdit() {
    if (!item || saving) return;
    const title = editTitle.trim();
    if (!title) {
      setEditError('Enter a name.');
      return;
    }
    const parsedTime = parseClock(editTime);
    if (!parsedTime) {
      setEditError('Use a time like 7:30 am or 4:45 pm.');
      return;
    }
    if (editMode === 'days' && editDays.length === 0) {
      setEditError('Pick at least one day.');
      return;
    }
    setSaving(true);
    setEditError('');
    try {
      await patchDayItem(item.id, {
        title,
        time_local: parsedTime,
        timezone: deviceTimeZone(),
        paused: editPaused,
        on_date: editMode === 'date' ? editDate : null,
        days: editMode === 'date' ? [] : editMode === 'every' ? [...WEEK] : editDays,
      });
      refreshPlans(item.id);
      toast.show({ title: 'Schedule updated', place: 'bottom', tick: true });
      setEditing(false);
      close();
    } catch (error) {
      setEditError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error'));
    } finally {
      setSaving(false);
    }
  }

  async function removeItem() {
    if (!item || saving) return;
    setSaving(true);
    try {
      await deleteDayItem(item.id);
      refreshPlans(item.id);
      toast.show({ title: 'Removed from schedule', place: 'bottom' });
      close();
    } catch (error) {
      setEditError(error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error'));
      setSaving(false);
    }
  }

  if (itemId < 0) return <LessonSheet itemId={itemId} onDate={onDate} />;

  const tablet = layout.device === 'tablet';

  const whoNames = (item?.who ?? []).flatMap((id) => {
    if (id === me?.user.id) return ['you'];
    const person = people.data?.people.find((row) => row.user_id === id);
    const name = firstWord(person?.name);
    return name ? [name] : [];
  });

  const fail = (error: unknown) => {
    const title = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
    toast.show({ title });
  };

  const mark = async (state: 'DONE' | 'SKIPPED', title: string) => {
    if (!item || childId < 1) return;
    const body = {
      child_id: childId,
      day_item_id: item.id,
      on_date: activeDate,
      state,
      help: state === 'SKIPPED' ? ('NOT_TODAY' as const) : ('TOGETHER' as const),
      win: false,
    };
    try {
      await postOccurrence(body);
      refreshPlans(item.id);
      toast.show({ title });
      close();
    } catch (error) {
      if (isOffline(error)) {
        await enqueue({
          kind: 'occurrence',
          id: `occ-${item.id}-${activeDate}-${state}`,
          childId,
          dayItemId: item.id,
          onDate: activeDate,
          state,
          help: body.help,
          win: false,
          createdAt: queuedAt(),
        });
        toast.show({ title: "You're offline. We'll keep trying." });
        close();
        return;
      }
      fail(error);
    }
  };

  const togglePause = async () => {
    if (!item) return;
    try {
      const nextPaused = !item.paused;
      await patchDayItem(item.id, { paused: nextPaused });
      refreshPlans(item.id);
      toast.show({ title: nextPaused ? 'Paused until you resume' : 'Back on Today' });
      close();
    } catch (error) {
      fail(error);
    }
  };

  const moveLater = async () => {
    if (!item) return;
    try {
      await patchDayItem(item.id, { time_local: laterTime(item.time_local) });
      refreshPlans(item.id);
      toast.show({ title: 'Moved 1 hour later' });
      close();
    } catch (error) {
      fail(error);
    }
  };

  const last = history.data?.last_done;
  const lastNote = history.data?.notes[0]?.body;
  const lastDay = last ? weekdayLong(last.on_date) : '';
  const art = itemArt(item?.icon);
  const scheduleLabel = item
    ? item.on_date
      ? shortVisitWhen(item.on_date)
      : formatDays(item.days ?? [], 'short')
    : '';
  const meta = item
    ? [scheduleLabel, withLine(whoNames)].filter(Boolean).join(' · ') || item.detail || ''
    : '';
  const todayIso = localIsoDate();
  const tomorrowIso = addIsoDays(todayIso, 1);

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
          {day.isPending && directItem.isPending && !item ? <SkeletonRows rows={3} /> : null}
          {!item && !day.isPending && !directItem.isPending ? (
            <ErrorState
              title="Item didn't load"
              body={online ? 'We could not find this item.' : "You're offline."}
              onRetry={() => {
                void day.refetch();
                void directItem.refetch();
              }}
            />
          ) : null}

          {item && editing ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={{ ...geist('600'), fontSize: 19, letterSpacing: -0.4, color: parent.color.ink }}>
                  Edit schedule
                </Text>
                <Pressable onPress={() => setEditing(false)} accessibilityRole="button">
                  <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink2 }}>Cancel</Text>
                </Pressable>
              </View>

              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2, marginBottom: 6 }}>Name</Text>
              <TextInput
                value={editTitle}
                onChangeText={setEditTitle}
                maxLength={80}
                style={{
                  height: 48,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: parent.color.border2,
                  backgroundColor: parent.color.surface,
                  paddingHorizontal: 14,
                  ...geist('500'),
                  fontSize: 15.5,
                  color: parent.color.ink,
                }}
              />

              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2, marginTop: 14, marginBottom: 6 }}>
                When it shows on Today
              </Text>
              <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999, backgroundColor: '#EAE5DB' }}>
                {(
                  [
                    { id: 'every', label: 'Every day' },
                    { id: 'days', label: 'Specific days' },
                    { id: 'date', label: 'One date' },
                  ] as const
                ).map((opt) => {
                  const on = editMode === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="button"
                      onPress={() => setEditMode(opt.id)}
                      style={{
                        flex: 1,
                        height: 36,
                        borderRadius: 999,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? parent.color.surface : 'transparent',
                        ...(on ? shadow('e1') : null),
                      }}>
                      <Text style={{ ...geist('600'), fontSize: 13, color: on ? parent.color.ink : parent.color.ink2 }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {editMode === 'days' ? (
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
                  {WEEK.map((d, idx) => {
                    const on = editDays.includes(d);
                    return (
                      <Pressable
                        key={d}
                        accessibilityRole="button"
                        onPress={() => toggleEditDay(d)}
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
                        <Text style={{ ...geist('600'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink2 }}>
                          {DAY_LETTERS[idx]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {editMode === 'date' ? (
                <View style={{ marginTop: 10, gap: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[
                      { label: 'Today', iso: todayIso },
                      { label: 'Tomorrow', iso: tomorrowIso },
                    ].map((quick) => {
                      const on = editDate === quick.iso;
                      return (
                        <Pressable
                          key={quick.label}
                          accessibilityRole="button"
                          onPress={() => setEditDate(quick.iso)}
                          style={{
                            height: 34,
                            paddingHorizontal: 14,
                            borderRadius: 999,
                            backgroundColor: on ? parent.color.ink : parent.color.surface,
                            borderWidth: 1,
                            borderColor: on ? parent.color.ink : parent.color.border2,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}>
                          <Text style={{ ...geist('600'), fontSize: 13, color: on ? '#FFFFFF' : parent.color.ink2 }}>
                            {quick.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      height: 48,
                      borderRadius: 14,
                      backgroundColor: parent.color.surface,
                      borderWidth: 1,
                      borderColor: parent.color.border2,
                      paddingHorizontal: 8,
                    }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Previous day"
                      onPress={() => setEditDate((cur) => addIsoDays(cur, -1))}
                      style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="chevron-left-thin" size={18} color={parent.color.ink} />
                    </Pressable>
                    <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{shortVisitWhen(editDate)}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Next day"
                      onPress={() => setEditDate((cur) => addIsoDays(cur, 1))}
                      style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="chevron-right-thin" size={18} color={parent.color.ink} />
                    </Pressable>
                  </View>
                </View>
              ) : null}

              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2, marginTop: 14, marginBottom: 6 }}>Time</Text>
              <TextInput
                value={editTime}
                onChangeText={setEditTime}
                placeholder="7:30 am"
                style={{
                  height: 48,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: parent.color.border2,
                  backgroundColor: parent.color.surface,
                  paddingHorizontal: 14,
                  ...geist('500'),
                  fontSize: 15.5,
                  color: parent.color.ink,
                }}
              />

              <Pressable
                accessibilityRole="button"
                onPress={() => setEditPaused((p) => !p)}
                style={{
                  marginTop: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderRadius: 14,
                  backgroundColor: parent.color.surface,
                  borderWidth: 1,
                  borderColor: parent.color.border,
                }}>
                <View>
                  <Text style={{ ...geist('600'), fontSize: 14.5, color: parent.color.ink }}>Show on Today</Text>
                  <Text style={{ ...geist('400'), fontSize: 12.5, color: parent.color.ink2 }}>
                    {editPaused ? 'Hidden until you turn this back on' : 'Visible on scheduled days'}
                  </Text>
                </View>
                <View
                  style={{
                    height: 28,
                    paddingHorizontal: 12,
                    borderRadius: 999,
                    backgroundColor: editPaused ? parent.color.surface2 : parent.color.ink,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ ...geist('600'), fontSize: 12, color: editPaused ? parent.color.ink2 : '#FFFFFF' }}>
                    {editPaused ? 'Off' : 'On'}
                  </Text>
                </View>
              </Pressable>

              {item.routine_id ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    close();
                    router.push(`/(tabs)/today/routine/${item.routine_id}` as Href);
                  }}
                  style={{
                    marginTop: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderRadius: 14,
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                  }}>
                  <Text style={{ ...geist('600'), fontSize: 14.5, color: parent.color.ink }}>Edit routine steps</Text>
                  <Icon name="chevron-right" size={16} color={parent.color.ink3} />
                </Pressable>
              ) : null}

              {editError ? (
                <Text style={{ marginTop: 10, ...geist('500'), fontSize: 13, color: parent.color.dangerInk, textAlign: 'center' }}>
                  {editError}
                </Text>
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
                    onPress={() => void removeItem()}
                    style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: parent.color.dangerInk }}>
                    <Text style={{ ...geist('600'), fontSize: 13, color: '#FFFFFF' }}>Confirm remove</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : null}

          {item && !editing ? (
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
                  {art.source ? (
                    <Image source={art.source} style={{ width: 52, height: 52 }} contentFit="contain" />
                  ) : (
                    <Text style={{ ...geist('600'), fontSize: 20, color: parent.color.ink2 }}>
                      {(item.title.slice(0, 1) || '').toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ ...geist('600'), fontSize: 21, lineHeight: 26, letterSpacing: -0.5, color: parent.color.ink }}>
                    {item.title}
                  </Text>
                  <Text variant="t2" style={{ marginTop: 2 }}>
                    {clock(item.time_local, true)}
                    {meta ? ` · ${meta}` : ''}
                  </Text>
                </View>
              </View>

              {last ? (
                <View
                  style={{
                    marginTop: 14,
                    padding: 14,
                    borderRadius: 18,
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                    flexDirection: 'row',
                    gap: 10,
                  }}>
                  <Icon name="history-last-time" size={18} color={parent.color.ink3} />
                  <Text variant="t2" style={{ flex: 1 }}>
                    Last done {lastDay}
                    {last.note ? `: ${last.note}` : ''}
                    {lastNote && lastNote !== last.note ? ` Your note: ${lastNote}` : ''}
                  </Text>
                </View>
              ) : null}

              {item.routine_id ? (
                <View style={{ marginTop: 14 }}>
                  <Button
                    label="Do it together"
                    icon="help-hand-heart"
                    onPress={() => router.push(`/together/${item.id}?on=${activeDate}` as Href)}
                  />
                </View>
                ) : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Tile icon="skip-today-forward" label="Skip day" sub="Nothing is marked" onPress={() => void mark('SKIPPED', 'Skipped for this day')} />
                <Tile icon="move-later-clock-arrow" label="Move" sub="1 hour later" onPress={() => void moveLater()} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Tile icon="edit-pencil" label="Edit" sub="Time, days, date" onPress={openEditor} />
                <Tile
                  icon="pause"
                  label={item.paused ? 'Resume' : 'Pause'}
                  sub={item.paused ? 'Show on Today' : 'Hide from Today'}
                  onPress={() => void togglePause()}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mark as done"
                onPress={() => void mark('DONE', 'Marked as done')}
                style={{ marginTop: 14, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Icon name="tick-circle-filled" size={18} color={parent.color.success} />
                <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink2 }}>Mark as done</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}
