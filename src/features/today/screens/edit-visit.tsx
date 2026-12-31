import { useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import DateTimePicker from '@/components/ui/date-time-picker';
import { useRouter, type Href } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import type { DayItem } from '@/api/schemas';
import { deleteDayItem, patchDayItem, type DayItemPatch } from '@/api/endpoints/routine';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, MissingState, SkeletonRows } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { ConfirmDeleteDialog } from '@/features/care/components/confirm-dialog';
import { itemArt, weekArt } from '@/features/today/lib/art';
import {
  cadenceText,
  clock,
  clockToDate,
  dateToClock,
  dayKeyFromIso,
  deviceTimeZone,
  localIsoDate,
  monthDayLabel,
  parseIsoDate,
  reminderLabel,
  shortVisitWhen,
  weekdayName,
} from '@/features/today/lib/format';
import { useDayItem } from '@/queries/use-day';
import { useRefreshPlans } from '@/queries/use-week';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

const DAY_KEYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const REMINDERS: { label: string; minutes: number | null }[] = [
  { label: 'No reminder', minutes: null },
  { label: '15 minutes before', minutes: 15 },
  { label: '1 hour before', minutes: 60 },
  { label: '1 day before', minutes: 24 * 60 },
];

function replaceDay(days: string[], fromIso: string, toIso: string): string[] {
  const from = dayKeyFromIso(fromIso);
  const to = dayKeyFromIso(toIso);
  const next = new Set(days.filter((day) => day !== from));
  if (from !== to) next.add(to);
  else next.add(from);
  return DAY_KEYS.filter((day) => next.has(day));
}

function Choice({
  on,
  title,
  detail,
  onPress,
}: {
  on: boolean;
  title: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={{
        marginTop: 8,
        flexDirection: 'row',
        gap: 14,
        alignItems: 'flex-start',
        paddingVertical: on ? 14.5 : 15,
        paddingHorizontal: on ? 15.5 : 16,
        borderRadius: 20,
        backgroundColor: parent.color.surface,
        borderWidth: on ? 1.5 : 1,
        borderColor: on ? parent.color.ink : parent.color.border,
        ...(on ? shadow('e2') : shadow('e1')),
      }}>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          backgroundColor: '#FFFFFF',
          borderWidth: on ? 7 : 1.5,
          borderColor: on ? parent.color.ink : parent.color.border2,
        }}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ ...geist('600'), fontSize: 16, lineHeight: 21, letterSpacing: -0.3, color: parent.color.ink }}>{title}</Text>
        <Text style={{ marginTop: 3, ...geist('400'), fontSize: 14, lineHeight: 19, color: parent.color.ink2 }}>{detail}</Text>
      </View>
    </Pressable>
  );
}

function addDays(date: Date, delta: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + delta);
  return next;
}

function WebSteps({ parts }: { parts: { label: string; value: string; onUp: () => void; onDown: () => void }[] }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28, paddingVertical: 8 }}>
      {parts.map((part) => (
        <View key={part.label} style={{ alignItems: 'center', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${part.label} later`}
            onPress={part.onUp}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: parent.color.surface }}>
            <Text style={{ ...geist('600'), fontSize: 20, color: parent.color.ink }}>+</Text>
          </Pressable>
          <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.4, color: parent.color.ink }}>{part.value}</Text>
          <Text style={{ ...geist('400'), fontSize: 12, color: parent.color.ink3 }}>{part.label}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${part.label} earlier`}
            onPress={part.onDown}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: parent.color.surface }}>
            <Text style={{ ...geist('600'), fontSize: 20, color: parent.color.ink }}>−</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export function EditVisit({ itemId, onDate }: { itemId: number; onDate: string }) {
  const router = useRouter();
  const itemQuery = useDayItem(itemId);
  const item = itemQuery.data;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today/week' as Href));

  if (itemId < 1) {
    return (
      <Screen>
        <TopBar title="Edit visit" close onBack={close} />
        <MissingState title="This visit is missing" body="Open the visit from Today or Week." />
      </Screen>
    );
  }

  if (!item) {
    return (
      <Screen>
        <TopBar title="Edit visit" close onBack={close} />
        {itemQuery.isError ? (
          <ErrorState title="This visit didn't load" body="Check your internet and try again." onRetry={() => void itemQuery.refetch()} />
        ) : (
          <SkeletonRows rows={4} />
        )}
      </Screen>
    );
  }

  return <EditVisitForm item={item} onDate={onDate || item.on_date || localIsoDate()} />;
}

function EditVisitForm({ item, onDate }: { item: DayItem; onDate: string }) {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const { activeChild } = useSession();
  const refresh = useRefreshPlans(activeChild?.id ?? 0);
  const [dateIso, setDateIso] = useState(onDate);
  const [time, setTime] = useState(item.time_local);
  const [place, setPlace] = useState(item.location ?? '');
  const [minutes, setMinutes] = useState<number | null>(item.remind ? (item.remind_before_min ?? 0) : null);
  const [scope, setScope] = useState<'once' | 'series'>('once');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sheet, setSheet] = useState<'day' | 'time' | 'place' | 'remind' | null>(null);
  const [draftDate, setDraftDate] = useState(() => parseIsoDate(onDate) ?? new Date());

  const removeVisit = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteDayItem(item.id);
      refresh(item.id);
      setConfirmDelete(false);
      toast.show({ title: 'Visit deleted', place: 'top' });
      router.replace('/(tabs)/today' as Href);
    } catch (error) {
      setConfirmDelete(false);
      const title = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
      toast.show({ title, place: 'top' });
    } finally {
      setDeleting(false);
    }
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today/week' as Href));
  const shiftClock = (hours: number, minutesDelta: number) => {
    const [hour, minute] = time.split(':').map((part) => Number(part) || 0);
    const total = (((hour + hours) * 60 + minute + minutesDelta) % (24 * 60) + 24 * 60) % (24 * 60);
    setTime(`${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`);
  };
  const weekday = weekdayName(dateIso);
  const art = itemArt(item.icon ?? 'speech');
  const timeChanged = time !== item.time_local;
  const days = item.days ?? [];
  const intro =
    days.length === 0
      ? `${item.title} is on ${shortVisitWhen(dateIso)}.`
      : days.length === 1
        ? `${item.title} is every ${weekday}.`
        : days.length >= 7
          ? `${item.title} is every day.`
          : `${item.title} is on ${cadenceText(days)}.`;

  const save = async () => {
    if (busy) return;
    const oneOff = Boolean(item.on_date) || item.kind === 'APPOINTMENT';
    if (scope === 'once' && !oneOff) {
      setNotice(`Just this ${weekday} isn't available yet. Nothing was saved.`);
      return;
    }
    setNotice('');
    const body: DayItemPatch = {};
    if (time !== item.time_local) {
      body.time_local = time;
      body.timezone = deviceTimeZone();
    }
    if (dateIso !== onDate) {
      if (item.on_date || item.kind === 'APPOINTMENT') body.on_date = dateIso;
      else body.days = replaceDay(item.days ?? [], onDate, dateIso);
    }
    if (place.trim() !== (item.location ?? '')) body.location = place.trim() ? place.trim() : null;
    const currentMinutes = item.remind ? (item.remind_before_min ?? 0) : null;
    if (minutes !== currentMinutes) {
      body.remind = minutes !== null;
      body.remind_before_min = minutes;
    }
    if (Object.keys(body).length === 0) {
      close();
      return;
    }
    setBusy(true);
    try {
      await patchDayItem(item.id, body);
      refresh(item.id);
      toast.show({ title: 'Saved', place: 'top' });
      close();
    } catch (error) {
      const title = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
      toast.show({ title, place: 'top' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      keyboard
      footer={
        <Button label="Save change" loading={busy} onPress={() => void save()} style={layout.device === 'tablet' ? { maxWidth: 480, alignSelf: 'center', width: '100%' } : undefined} />
      }>
      <TopBar title="Edit visit" close onBack={close} rightLabel="Save" onRight={() => void save()} />
      <View>
          <View
            style={{
              marginTop: 4,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              borderRadius: 22,
              overflow: 'hidden',
              ...shadow('e1'),
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 14 }}>
              {art.source ? (
                <Image source={art.source} style={{ width: 30, height: 30 }} contentFit="contain" />
              ) : (
                <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>{item.title.slice(0, 1).toUpperCase()}</Text>
              )}
              <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>{item.title}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Day, ${shortVisitWhen(dateIso)}`} onPress={() => setSheet('day')} style={{ borderTopWidth: 1, borderTopColor: parent.color.border }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 14 }}>
                <Icon name="calendar" size={20} color={parent.color.ink2} />
                <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>Day</Text>
                <Text style={{ ...geist('400'), fontSize: 15, color: parent.color.ink2 }}>{shortVisitWhen(dateIso)}</Text>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Time, ${clock(time, false)}`}
              onPress={() => setSheet('time')}
              style={{ borderTopWidth: 1, borderTopColor: parent.color.border, backgroundColor: timeChanged ? '#FFF8EA' : 'transparent' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 14 }}>
                <Icon name="clock-time-3" size={20} color={parent.color.ink2} />
                <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>Time</Text>
                {timeChanged ? (
                  <Text style={{ ...geist('400'), fontSize: 15, color: parent.color.ink3, textDecorationLine: 'line-through', marginRight: 6 }}>
                    {clock(item.time_local, false)}
                  </Text>
                ) : null}
                <Text style={{ ...geist(timeChanged ? '600' : '400'), fontSize: 15, color: timeChanged ? parent.color.ink : parent.color.ink2 }}>
                  {clock(time, false)}
                </Text>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={place || 'Place'} onPress={() => setSheet('place')} style={{ borderTopWidth: 1, borderTopColor: parent.color.border }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 14 }}>
                <Image source={weekArt.pin} style={{ width: 26, height: 26 }} contentFit="contain" />
                <Text numberOfLines={1} style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: place ? parent.color.ink : parent.color.ink3 }}>
                  {place || 'Place'}
                </Text>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Reminder, ${reminderLabel(minutes)}`}
              onPress={() => setSheet('remind')}
              style={{ borderTopWidth: 1, borderTopColor: parent.color.border }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 14 }}>
                <Icon name="bell-reminder" size={20} color={parent.color.ink2} />
                <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>Reminder</Text>
                <Text style={{ ...geist('400'), fontSize: 15, color: parent.color.ink2 }}>{reminderLabel(minutes)}</Text>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </View>
            </Pressable>
          </View>

          <Text accessibilityRole="header" style={{ marginTop: 22, marginBottom: 4, marginHorizontal: 2, ...geist('600'), fontSize: 20, letterSpacing: -0.5, color: parent.color.ink }}>
            Change which visits?
          </Text>
          <Text style={{ marginHorizontal: 2, marginBottom: 2, ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>{intro}</Text>
          <Choice
            on={scope === 'once'}
            title={`Just this ${weekday}`}
            detail={`${monthDayLabel(dateIso)} only. The others stay at ${clock(item.time_local, false)}.`}
            onPress={() => {
              setScope('once');
              setNotice('');
            }}
          />
          <Choice
            on={scope === 'series'}
            title={`This and every ${weekday} after`}
            detail={`From ${monthDayLabel(dateIso)} on.`}
            onPress={() => {
              setScope('series');
              setNotice('');
            }}
          />
          {notice ? (
            <Text style={{ marginTop: 12, marginHorizontal: 2, fontSize: 14, lineHeight: 20, color: parent.color.ink2 }}>{notice}</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete visit"
            disabled={deleting}
            onPress={() => setConfirmDelete(true)}
            style={{
              marginTop: 20,
              height: 46,
              borderRadius: 16,
              backgroundColor: '#FDF1EE',
              borderWidth: 1,
              borderColor: parent.color.dangerSoft,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: deleting ? 0.6 : 1,
            }}>
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.danger }}>
              {deleting ? 'Deleting…' : 'Delete visit'}
            </Text>
          </Pressable>
        </View>

      <Modal visible={sheet === 'day' || sheet === 'time'} transparent animationType="fade" onRequestClose={() => setSheet(null)}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable accessibilityLabel="Close" onPress={() => setSheet(null)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: parent.color.overlay }} />
          <View
            style={{
              backgroundColor: parent.color.bg,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: Math.max(layout.insets.bottom, 16) + 8,
            }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: parent.color.border2, alignSelf: 'center', marginBottom: 14 }} />
            <Text variant="titleM" style={{ marginBottom: 8 }}>
              {sheet === 'time' ? 'Time' : 'Day'}
            </Text>
            {Platform.OS === 'web' ? (
              sheet === 'time' ? (
                <WebSteps
                  parts={[
                    { label: 'Hour', value: time.slice(0, 2), onUp: () => shiftClock(1, 0), onDown: () => shiftClock(-1, 0) },
                    { label: 'Minute', value: time.slice(3, 5), onUp: () => shiftClock(0, 1), onDown: () => shiftClock(0, -1) },
                  ]}
                />
              ) : (
                <WebSteps
                  parts={[
                    {
                      label: 'Day',
                      value: shortVisitWhen(localIsoDate(draftDate)),
                      onUp: () => setDraftDate(addDays(draftDate, 1)),
                      onDown: () => setDraftDate(addDays(draftDate, -1)),
                    },
                  ]}
                />
              )
            ) : (
              <DateTimePicker
                value={sheet === 'time' ? clockToDate(time) : draftDate}
                mode={sheet === 'time' ? 'time' : 'date'}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(_, selected) => {
                  if (!selected) {
                    if (Platform.OS === 'android') setSheet(null);
                    return;
                  }
                  if (sheet === 'time') {
                    setTime(dateToClock(selected));
                    if (Platform.OS === 'android') setSheet(null);
                  } else {
                    setDraftDate(selected);
                    if (Platform.OS === 'android') {
                      setDateIso(localIsoDate(selected));
                      setSheet(null);
                    }
                  }
                }}
              />
            )}
            {Platform.OS === 'ios' || Platform.OS === 'web' ? (
              <Button
                label="Done"
                onPress={() => {
                  if (sheet === 'time') setTime(dateToClock(clockToDate(time)));
                  else setDateIso(localIsoDate(draftDate));
                  setTimeout(() => setSheet(null), 0);
                }}
              />
            ) : null}
          </View>
        </View>
      </Modal>

      <BottomSheet visible={sheet === 'place'} onClose={() => setSheet(null)}>
        <TextField label="Place" value={place} onChangeText={setPlace} autoFocus maxLength={200} />
        <View style={{ height: 16 }} />
        <Button label="Done" onPress={() => setSheet(null)} />
      </BottomSheet>

      <BottomSheet visible={sheet === 'remind'} onClose={() => setSheet(null)}>
        <Text variant="titleM" style={{ marginBottom: 8 }}>
          Reminder
        </Text>
        {REMINDERS.map((option) => {
          const on = option.minutes === minutes;
          return (
            <Pressable
              key={option.label}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                setMinutes(option.minutes);
                setSheet(null);
              }}
              style={{
                minHeight: 52,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                borderTopWidth: 1,
                borderTopColor: parent.color.border,
              }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: on ? 7 : 1.5,
                  borderColor: on ? parent.color.ink : parent.color.border2,
                  backgroundColor: '#FFFFFF',
                }}
              />
              <Text style={{ ...geist(on ? '600' : '500'), fontSize: 16, color: parent.color.ink }}>{option.label}</Text>
            </Pressable>
          );
        })}
      </BottomSheet>
      <ConfirmDeleteDialog
        visible={confirmDelete}
        title={`Delete ${item.title}?`}
        body="This removes the visit from the schedule."
        keepLabel="Keep visit"
        deleteLabel="Delete visit"
        onKeep={() => setConfirmDelete(false)}
        onDelete={() => void removeVisit()}
      />
    </Screen>
  );
}
