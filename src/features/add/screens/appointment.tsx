import { useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import DateTimePicker from '@/components/ui/date-time-picker';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { createDayItem } from '@/api/endpoints/routine';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { EmptyState, ErrorState, OfflineBanner, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { addArt } from '@/features/add/lib/art';
import { itemArt, weekArt } from '@/features/today/lib/art';
import {
  clockToDate,
  dateToClock,
  deviceTimeZone,
  localIsoDate,
  parseIsoDate,
  shortVisitWhen,
} from '@/features/today/lib/format';
import { explain, prettyTime } from '@/features/routines/lib/shared';
import { keys } from '@/queries/keys';
import { usePeople } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useRefreshPlans } from '@/queries/use-week';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

type Remind = 'off' | 'hour' | 'day';

const REMIND: { id: Remind; label: string; minutes: number | null }[] = [
  { id: 'off', label: 'Off', minutes: null },
  { id: 'hour', label: '1 hour before', minutes: 60 },
  { id: 'day', label: 'The day before', minutes: 24 * 60 },
];

function nextHalfHour(now = new Date()): string {
  const total = now.getHours() * 60 + now.getMinutes();
  const next = Math.ceil((total + 1) / 30) * 30;
  const wrapped = next % (24 * 60);
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
}

function shiftDate(iso: string, days: number): string {
  const date = parseIsoDate(iso) ?? new Date();
  date.setDate(date.getDate() + days);
  return localIsoDate(date);
}

function shiftClock(hhmm: string, hours: number, minutesDelta: number): string {
  const [hour, minute] = hhmm.split(':').map((part) => Number(part) || 0);
  const total = (((hour + hours) * 60 + minute + minutesDelta) % (24 * 60) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function FieldLabel({ children, aside, top = 14 }: { children: string; aside?: string; top?: number }) {
  return (
    <View style={{ marginTop: top, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ ...geist('600'), fontSize: 13, lineHeight: 18, color: parent.color.ink2 }}>{children}</Text>
      {aside ? <Text style={{ ...geist('500'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>{aside}</Text> : null}
    </View>
  );
}

function LineField({
  label,
  value,
  onChangeText,
  icon,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  icon?: ReactNode;
  maxLength: number;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View
      style={{
        height: 54,
        borderRadius: 16,
        backgroundColor: parent.color.surface,
        borderWidth: focus ? 1.5 : 1,
        borderColor: focus ? parent.color.ink : parent.color.border2,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        boxShadow: focus ? '0px 0px 0px 4px rgba(27,24,21,0.06)' : undefined,
      }}>
      {icon}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        maxLength={maxLength}
        accessibilityLabel={label}
        placeholderTextColor={parent.color.ink3}
        selectionColor={parent.color.accent}
        cursorColor={parent.color.accent}
        style={{
          flex: 1,
          ...geist('500'),
          fontSize: 16,
          color: parent.color.ink,
          paddingVertical: 0,
          outlineWidth: 0,
          ...(Platform.OS === 'android' ? { includeFontPadding: false, textAlignVertical: 'center' as const } : null),
        }}
      />
    </View>
  );
}

function ChoiceField({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 54,
        borderRadius: 16,
        backgroundColor: pressed ? parent.color.surface2 : parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border2,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      })}>
      {icon}
      <Text numberOfLines={1} style={{ flex: 1, ...geist('500'), fontSize: 16, color: parent.color.ink }}>
        {value}
      </Text>
    </Pressable>
  );
}

function Stepper({ label, value, onUp, onDown }: { label: string; value: string; onUp: () => void; onDown: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} later`}
        onPress={onUp}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: parent.color.surface }}>
        <Text style={{ ...geist('600'), fontSize: 20, color: parent.color.ink }}>+</Text>
      </Pressable>
      <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.4, color: parent.color.ink }}>{value}</Text>
      <Text style={{ ...geist('400'), fontSize: 12, color: parent.color.ink3 }}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} earlier`}
        onPress={onDown}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: parent.color.surface }}>
        <Text style={{ ...geist('600'), fontSize: 20, color: parent.color.ink }}>−</Text>
      </Pressable>
    </View>
  );
}

export function NewAppointment() {
  const router = useRouter();
  const layout = useLayout();
  const online = useOnline();
  const queryClient = useQueryClient();
  const { ready, me, activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const people = usePeople(childId);
  const refresh = useRefreshPlans(childId);
  const meId = me?.user.id ?? 0;
  const childName = activeChild?.name?.trim() ?? '';
  const speech = itemArt('speech');

  const [what, setWhat] = useState('');
  const [whatFocus, setWhatFocus] = useState(false);
  const params = useLocalSearchParams<{ date?: string }>();
  const initialDate = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : localIsoDate();
  const [dateIso, setDateIso] = useState(initialDate);
  const [time, setTime] = useState(nextHalfHour);
  const [where, setWhere] = useState('');
  const [withName, setWithName] = useState('');
  const [picked, setPicked] = useState<number[] | null>(null);
  const [remind, setRemind] = useState<Remind>('hour');
  const [sheet, setSheet] = useState<'date' | 'time' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href));
  const selected = picked ?? (meId > 0 ? [meId] : []);

  const family = (people.data?.people ?? []).flatMap((person) => {
    if (typeof person.user_id !== 'number' || person.user_id === meId) return [];
    const name = person.name?.trim() ?? '';
    if (!name) return [];
    return [{ id: person.user_id, name, avatar: mediaUrl(person.avatar_url) }];
  });

  function toggleWho(id: number) {
    setPicked((current) => {
      const base = current ?? (meId > 0 ? [meId] : []);
      return base.includes(id) ? base.filter((item) => item !== id) : [...base, id];
    });
  }

  async function save() {
    const title = what.trim();
    if (!title || busy) return;
    if (childId < 1) {
      setError('Add a child, then you can save an appointment.');
      return;
    }
    setBusy(true);
    setError('');
    const choice = REMIND.find((option) => option.id === remind);
    try {
      const created = await createDayItem({
        child_id: childId,
        kind: 'APPOINTMENT',
        title,
        icon: 'speech',
        on_date: dateIso,
        time_local: time,
        timezone: deviceTimeZone(),
        remind: choice?.minutes != null,
        remind_before_min: choice?.minutes ?? null,
        location: where.trim() || null,
        with_name: withName.trim() || null,
        who: selected,
      });
      queryClient.setQueryData(keys.dayItem(created.id), created);
      refresh(created.id);
      router.replace(`/visit/${created.id}?on=${dateIso}` as Href);
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <Screen>
        <TopBar title="New appointment" close onBack={close} />
        <SkeletonRows rows={4} />
      </Screen>
    );
  }

  if (!activeChild) {
    return (
      <Screen>
        <TopBar title="New appointment" close onBack={close} />
        <EmptyState
          title="No child yet"
          body="Add a child, then you can save an appointment."
          actionLabel="Back"
          onAction={close}
        />
      </Screen>
    );
  }

  return (
    <Screen
      keyboard
      footer={
        <View style={{ gap: 10 }}>
          {error ? (
            <Text style={{ ...geist('500'), fontSize: 13, lineHeight: 18, color: parent.color.dangerInk, textAlign: 'center' }}>{error}</Text>
          ) : null}
          <Button label="Save appointment" disabled={!what.trim()} loading={busy} onPress={() => void save()} />
        </View>
      }>
      <TopBar title="New appointment" close onBack={close} />
      {!online ? (
        <View style={{ marginBottom: 8 }}>
          <OfflineBanner onRetry={() => void people.refetch()} />
        </View>
      ) : null}

      <FieldLabel top={6}>What</FieldLabel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 54,
            height: 54,
            borderRadius: 16,
            backgroundColor: parent.tile.sky,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {speech.source ? <Image source={speech.source} style={{ width: 49, height: 49 }} contentFit="contain" /> : null}
        </View>
        <View
          style={{
            flex: 1,
            height: 54,
            borderRadius: 16,
            backgroundColor: parent.color.surface,
            borderWidth: whatFocus ? 1.5 : 1,
            borderColor: whatFocus ? parent.color.ink : parent.color.border2,
            paddingHorizontal: 16,
            justifyContent: 'center',
            boxShadow: whatFocus ? '0px 0px 0px 4px rgba(27,24,21,0.06)' : undefined,
          }}>
          <TextInput
            value={what}
            onChangeText={setWhat}
            onFocus={() => setWhatFocus(true)}
            onBlur={() => setWhatFocus(false)}
            maxLength={120}
            accessibilityLabel="What"
            placeholderTextColor={parent.color.ink3}
            selectionColor={parent.color.accent}
            cursorColor={parent.color.accent}
            style={{
              ...geist('500'),
              fontSize: 16,
              color: parent.color.ink,
              paddingVertical: 0,
              outlineWidth: 0,
              ...(Platform.OS === 'android' ? { includeFontPadding: false, textAlignVertical: 'center' as const } : null),
            }}
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <View style={{ flex: 1.25 }}>
          <FieldLabel top={0}>Date</FieldLabel>
          <ChoiceField
            label="Date"
            value={shortVisitWhen(dateIso)}
            onPress={() => setSheet('date')}
            icon={<Icon name="calendar" size={19} color={parent.color.ink2} />}
          />
        </View>
        <View style={{ flex: 1 }}>
          <FieldLabel top={0}>Time</FieldLabel>
          <ChoiceField
            label="Time"
            value={prettyTime(time)}
            onPress={() => setSheet('time')}
            icon={<Icon name="clock-time" size={19} color={parent.color.ink2} />}
          />
        </View>
      </View>

      <FieldLabel aside="Optional">Where</FieldLabel>
      <LineField
        label="Where"
        value={where}
        onChangeText={setWhere}
        maxLength={200}
        icon={<Image source={weekArt.pin} style={{ width: 26, height: 26 }} contentFit="contain" />}
      />

      <FieldLabel aside="Optional">With</FieldLabel>
      <LineField
        label="With"
        value={withName}
        onChangeText={setWithName}
        maxLength={120}
        icon={<Image source={addArt.doctor} style={{ width: 30, height: 30 }} contentFit="contain" />}
      />

      <FieldLabel>Who's going</FieldLabel>
      {people.isPending && !people.data ? <SkeletonRows rows={1} /> : null}
      {people.isError ? (
        <ErrorState title="Family didn't load" body="Check your internet and try again." onRetry={() => void people.refetch()} />
      ) : null}
      {people.isPending && !people.data ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: people.isError ? 12 : 0 }}>
          {childName ? (
            <PersonChip name={childName} label={firstWord(childName)} avatar={mediaUrl(activeChild.avatar_url)} on />
          ) : null}
          {meId > 0 ? (
            <PersonChip
              name={me?.profile.name}
              label="You"
              avatar={mediaUrl(me?.profile.avatar_url)}
              on={selected.includes(meId)}
              onPress={() => toggleWho(meId)}
            />
          ) : null}
          {family.map((person) => (
            <PersonChip
              key={person.id}
              name={person.name}
              label={firstWord(person.name)}
              avatar={person.avatar}
              on={selected.includes(person.id)}
              onPress={() => toggleWho(person.id)}
            />
          ))}
        </View>
      )}

      <FieldLabel>Remind me</FieldLabel>
      <View
        accessibilityRole="radiogroup"
        style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999, backgroundColor: parent.color.segTrack }}>
        {REMIND.map((option) => {
          const on = remind === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={option.label}
              onPress={() => setRemind(option.id)}
              style={{
                flex: 1,
                height: 38,
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 6,
                backgroundColor: on ? parent.color.surface : 'transparent',
                boxShadow: on ? '0px 1px 3px rgba(48,32,16,0.12)' : undefined,
              }}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{ ...geist('600'), fontSize: 14, color: on ? parent.color.ink : parent.color.ink2 }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Modal visible={sheet !== null} transparent animationType="fade" onRequestClose={() => setSheet(null)}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable
            accessibilityLabel="Close"
            onPress={() => setSheet(null)}
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: parent.color.overlay }}
          />
          <View
            style={{
              backgroundColor: parent.color.bg,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: Math.max(layout.insets.bottom, 16) + 8,
              alignSelf: 'center',
              width: '100%',
              maxWidth: layout.device === 'tablet' ? 480 : undefined,
            }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: parent.color.border2, alignSelf: 'center', marginBottom: 14 }} />
            <Text variant="titleM" style={{ marginBottom: 8 }}>
              {sheet === 'time' ? 'Time' : 'Date'}
            </Text>
            {Platform.OS === 'web' ? (
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28, paddingVertical: 8 }}>
                {sheet === 'time' ? (
                  <>
                    <Stepper label="Hour" value={prettyTime(time).split(':')[0] ?? ''} onUp={() => setTime(shiftClock(time, 1, 0))} onDown={() => setTime(shiftClock(time, -1, 0))} />
                    <Stepper label="Minute" value={time.slice(3, 5)} onUp={() => setTime(shiftClock(time, 0, 1))} onDown={() => setTime(shiftClock(time, 0, -1))} />
                  </>
                ) : (
                  <Stepper label="Date" value={shortVisitWhen(dateIso)} onUp={() => setDateIso(shiftDate(dateIso, 1))} onDown={() => setDateIso(shiftDate(dateIso, -1))} />
                )}
              </View>
            ) : (
              <DateTimePicker
                value={sheet === 'time' ? clockToDate(time) : (parseIsoDate(dateIso) ?? new Date())}
                mode={sheet === 'time' ? 'time' : 'date'}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(_, selectedDate) => {
                  if (!selectedDate) {
                    if (Platform.OS === 'android') setSheet(null);
                    return;
                  }
                  if (sheet === 'time') {
                    setTime(dateToClock(selectedDate));
                    if (Platform.OS === 'android') setSheet(null);
                  } else {
                    setDateIso(localIsoDate(selectedDate));
                    if (Platform.OS === 'android') setSheet(null);
                  }
                }}
              />
            )}
            {Platform.OS === 'ios' || Platform.OS === 'web' ? (
              <Button label="Done" onPress={() => setSheet(null)} />
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function PersonChip({
  name,
  label,
  avatar,
  on,
  onPress,
}: {
  name?: string | null;
  label: string;
  avatar?: string | null;
  on: boolean;
  onPress?: () => void;
}) {
  const style = {
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: on ? parent.color.ink : parent.color.border2,
    backgroundColor: on ? parent.color.ink : parent.color.surface,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 7,
    paddingLeft: 4,
    paddingRight: 13,
  };
  const body = (
    <>
      <Avatar uri={avatar} name={name} size={30} />
      <Text style={{ ...geist('500'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink }}>{label}</Text>
    </>
  );
  if (!onPress) {
    return (
      <View accessibilityLabel={label} style={style}>
        {body}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={style}>
      {body}
    </Pressable>
  );
}
