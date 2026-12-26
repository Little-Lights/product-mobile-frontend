import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { createDayItem, createRoutine } from '@/api/endpoints/routine';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { OfflineBanner } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { addArt } from '@/features/add/lib/art';
import { itemArt } from '@/features/today/lib/art';
import {
  addIsoDays,
  clock,
  deviceTimeZone,
  formatDays,
  localIsoDate,
  shortVisitWhen,
} from '@/features/today/lib/format';
import { DAY_LETTERS, PARTS, WEEK, explain, parseClock, picFor, prettyTime, thisHour, type PartId } from '@/features/routines/lib/shared';
import { usePeople } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { keys } from '@/queries/keys';
import { refreshChildPlans } from '@/queries/refresh-plans';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

type Kind = 'routine' | 'reminder';
type WhenMode = 'every' | 'days' | 'date';

export function RoutineForm() {
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const paramDate = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : '';
  const todayIso = localIsoDate();
  const tomorrowIso = addIsoDays(todayIso, 1);

  const toast = useToast();
  const queryClient = useQueryClient();
  const online = useOnline();
  const { me, activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const people = usePeople(childId);
  const meId = me?.user.id ?? 0;
  const [kind, setKind] = useState<Kind>('routine');
  const [name, setName] = useState('');
  const [focused, setFocused] = useState(false);
  const [whenMode, setWhenMode] = useState<WhenMode>(paramDate && paramDate !== todayIso ? 'date' : 'every');
  const [days, setDays] = useState<string[]>([...WEEK]);
  const [dateIso, setDateIso] = useState(paramDate || todayIso);
  const [part, setPart] = useState<PartId>('morning');
  const [exact, setExact] = useState(thisHour);
  const [timeText, setTimeText] = useState<string | null>(null);
  const [picked, setPicked] = useState<number[] | null>(null);
  const [coinsOn, setCoinsOn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href));
  const selected = picked ?? (meId > 0 ? [meId] : []);
  const art = itemArt(picFor(name));
  const showExact = kind === 'reminder' || part === 'exact';
  const timeShown = timeText ?? prettyTime(exact);
  const dayLabel =
    whenMode === 'every'
      ? 'Every day'
      : whenMode === 'date'
        ? shortVisitWhen(dateIso)
        : formatDays(days, 'long');

  const family = (people.data?.people ?? []).flatMap((person) => {
    if (typeof person.user_id !== 'number') return [];
    const label = person.user_id === meId ? 'You' : person.name?.trim() ?? '';
    if (!label) return [];
    return [{ id: person.user_id, name: label, avatar: mediaUrl(person.avatar_url) }];
  });
  if (meId > 0 && !family.some((person) => person.id === meId)) {
    family.unshift({ id: meId, name: 'You', avatar: mediaUrl(me?.profile.avatar_url) });
  }

  function toggleDay(day: string) {
    setDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day]));
  }

  function toggleWho(id: number) {
    setPicked((current) => {
      const base = current ?? (meId > 0 ? [meId] : []);
      return base.includes(id) ? base.filter((item) => item !== id) : [...base, id];
    });
  }

  function commitTime(): string | null {
    const parsed = parseClock(timeText ?? prettyTime(exact));
    if (!parsed) return null;
    setExact(parsed);
    setTimeText(null);
    return parsed;
  }

  async function save() {
    const title = name.trim();
    if (!title || busy) return;
    if (childId < 1) {
      setError(explain(new Error('missing')));
      return;
    }
    if (whenMode === 'days' && days.length === 0) {
      setError('Pick at least one day.');
      return;
    }
    const timeLocal = showExact ? commitTime() : PARTS.find((row) => row.id === part)?.time ?? '07:30';
    if (!timeLocal) {
      setError('Use a time like 4:45 pm.');
      return;
    }
    setBusy(true);
    setError('');
    const pic = picFor(title);
    const zone = deviceTimeZone();
    const schedulePayload =
      whenMode === 'date'
        ? { on_date: dateIso, days: undefined }
        : { on_date: null, days: whenMode === 'every' ? [...WEEK] : days };

    try {
      if (kind === 'reminder') {
        const item = await createDayItem({
          child_id: childId,
          kind: 'REMINDER',
          title,
          icon: pic,
          ...schedulePayload,
          time_local: timeLocal,
          timezone: zone,
          remind: true,
          who: selected.length ? selected : undefined,
        });
        refreshChildPlans(queryClient, childId);
        const phrase = `Reminder saved: ${dayLabel} at ${clock(timeLocal, false)}`;
        const targetDate = whenMode === 'date' ? `&date=${dateIso}` : '';
        router.replace(`/(tabs)/today?saved=${item.id}${targetDate}&notice=${encodeURIComponent(phrase)}` as Href);
        return;
      }
      const created = await createRoutine({
        child_id: childId,
        name: title,
        pic,
        coins: coinsOn ? 3 : 0,
        bonus: coinsOn ? 2 : 0,
        help_level: 'every',
        steps: [],
      });
      try {
        await createDayItem({
          child_id: childId,
          kind: 'ROUTINE',
          title,
          icon: pic,
          routine_id: created.id,
          ...schedulePayload,
          time_local: timeLocal,
          timezone: zone,
          who: selected.length ? selected : undefined,
        });
      } catch (err) {
        void queryClient.invalidateQueries({ queryKey: keys.routines(childId) });
        toast.show({ title: `The routine was saved, but the schedule was not. ${explain(err)}` });
        setBusy(false);
        router.push(`/(tabs)/today/routine/${created.id}` as Href);
        return;
      }
      void queryClient.invalidateQueries({ queryKey: keys.routines(childId) });
      refreshChildPlans(queryClient, childId);
      router.push(`/(tabs)/today/routine/${created.id}` as Href);
    } catch (err) {
      setError(explain(err));
      setBusy(false);
    }
  }

  return (
    <Screen keyboard footer={
      <View style={{ gap: 10 }}>
        {error ? (
          <Text style={{ ...geist('500'), fontSize: 13, lineHeight: 18, color: parent.color.dangerInk, textAlign: 'center' }}>{error}</Text>
        ) : null}
        <Button
          label={kind === 'reminder' ? 'Save reminder' : 'Save and add steps'}
          iconEnd={kind === 'reminder' ? undefined : 'chevron-right'}
          onPress={() => void save()}
          disabled={!name.trim() || (whenMode === 'days' && days.length === 0)}
          loading={busy}
        />
      </View>
    }>
      <TopBar title="Routine or reminder" onBack={close} close />
      {!online ? (
        <View style={{ marginBottom: 8 }}>
          <OfflineBanner onRetry={() => void people.refetch()} />
        </View>
      ) : null}
      <FieldLabel top={6}>Name</FieldLabel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 54,
            height: 54,
            borderRadius: 16,
            backgroundColor: art.fill,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {art.source ? <Image source={art.source} style={{ width: 49, height: 49 }} contentFit="contain" /> : null}
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={80}
          accessibilityLabel="Name"
          style={{
            flex: 1,
            height: 54,
            borderRadius: 16,
            outlineWidth: 0,
            borderWidth: focused ? 1.5 : 1,
            borderColor: focused ? parent.color.ink : parent.color.border2,
            backgroundColor: parent.color.surface,
            paddingHorizontal: 16,
            ...geist('500'),
            fontSize: 16,
            color: parent.color.ink,
            boxShadow: focused ? '0px 0px 0px 4px rgba(27,24,21,0.06)' : undefined,
          }}
        />
      </View>

      <FieldLabel>What kind</FieldLabel>
      <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999, backgroundColor: '#EAE5DB' }}>
        {(['routine', 'reminder'] as const).map((option) => {
          const on = kind === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setKind(option)}
              style={{
                flex: 1,
                height: 38,
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? parent.color.surface : 'transparent',
                ...(on ? shadow('e1') : null),
              }}>
              <Text style={{ ...geist('600'), fontSize: 14, color: on ? parent.color.ink : parent.color.ink2 }}>
                {option === 'routine' ? 'Routine' : 'Reminder'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ marginTop: 6, marginHorizontal: 2, ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
        {kind === 'reminder'
          ? 'A reminder is a nudge on Today and a notification. No steps, no coins.'
          : 'A routine has picture steps and earns coins. A reminder is just a nudge.'}
      </Text>

      <FieldLabel aside={dayLabel}>When it shows on Today</FieldLabel>
      <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999, backgroundColor: '#EAE5DB' }}>
        {(
          [
            { id: 'every', label: 'Every day' },
            { id: 'days', label: 'Specific days' },
            { id: 'date', label: 'One date' },
          ] as const
        ).map((option) => {
          const on = whenMode === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setWhenMode(option.id)}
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
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {whenMode === 'days' ? (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
          {WEEK.map((day, index) => {
            const on = days.includes(day);
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={day}
                accessibilityState={{ selected: on }}
                onPress={() => toggleDay(day)}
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
                <Text style={{ ...geist('600'), fontSize: 14, color: on ? '#FFFFFF' : parent.color.ink2 }}>{DAY_LETTERS[index]}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {whenMode === 'date' ? (
        <View style={{ marginTop: 10, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              { label: 'Today', iso: todayIso },
              { label: 'Tomorrow', iso: tomorrowIso },
            ].map((quick) => {
              const on = dateIso === quick.iso;
              return (
                <Pressable
                  key={quick.label}
                  accessibilityRole="button"
                  onPress={() => setDateIso(quick.iso)}
                  style={{
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    backgroundColor: on ? parent.color.ink : parent.color.surface,
                    borderWidth: 1,
                    borderColor: on ? parent.color.ink : parent.color.border2,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ ...geist('600'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink2 }}>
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
              height: 50,
              borderRadius: 16,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border2,
              paddingHorizontal: 8,
            }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous day"
              onPress={() => setDateIso((cur) => addIsoDays(cur, -1))}
              style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="chevron-left-thin" size={18} color={parent.color.ink} />
            </Pressable>
            <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink }}>{shortVisitWhen(dateIso)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next day"
              onPress={() => setDateIso((cur) => addIsoDays(cur, 1))}
              style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="chevron-right-thin" size={18} color={parent.color.ink} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {kind === 'routine' ? (
        <>
          <FieldLabel>Time of day</FieldLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PARTS.map((option) => (
              <Chip key={option.id} on={part === option.id} label={option.label} onPress={() => setPart(option.id)} />
            ))}
            <Chip on={part === 'exact'} label="Exact time" icon="clock-time" onPress={() => setPart('exact')} />
          </View>
        </>
      ) : null}

      {showExact ? (
        <>
          {kind === 'reminder' ? <FieldLabel>Time</FieldLabel> : null}
          <View
            style={{
              marginTop: kind === 'routine' ? 10 : 0,
              minHeight: 54,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: parent.color.border2,
              backgroundColor: parent.color.surface,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 16,
            }}>
            <Icon name="clock-time" size={19} color={parent.color.ink2} />
            <TextInput
              value={timeShown}
              onChangeText={setTimeText}
              onBlur={() => {
                commitTime();
              }}
              accessibilityLabel="Time"
              style={{ flex: 1, ...geist('500'), fontSize: 16, color: parent.color.ink, paddingVertical: 12 }}
            />
          </View>
        </>
      ) : null}

      <FieldLabel aside={kind === 'routine' ? 'Shows on their Today' : undefined}>
        {kind === 'reminder' ? 'Who gets the nudge' : 'Who helps'}
      </FieldLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {family.map((person) => {
          const on = selected.includes(person.id);
          return (
            <Pressable
              key={person.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => toggleWho(person.id)}
              style={{
                height: 40,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: on ? parent.color.ink : parent.color.border2,
                backgroundColor: on ? parent.color.ink : parent.color.surface,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7,
                paddingLeft: 4,
                paddingRight: 14,
              }}>
              <Avatar uri={person.avatar} name={person.name === 'You' ? me?.profile.name : person.name} size={30} />
              <Text style={{ ...geist('500'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink }}>{person.name}</Text>
            </Pressable>
          );
        })}
      </View>

      {kind === 'routine' ? (
        <View
          style={{
            marginTop: 16,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            borderRadius: 22,
            ...shadow('e1'),
          }}>
          <View style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 }}>
            <Image source={addArt.sticker} style={{ width: 30, height: 30 }} contentFit="contain" />
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>Earns coins</Text>
              <Text style={{ ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3, marginTop: 1 }}>
                {"3 coins when it's done"}
              </Text>
            </View>
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel="Earns coins"
              accessibilityState={{ checked: coinsOn }}
              onPress={() => setCoinsOn((value) => !value)}
              style={{
                width: 51,
                height: 31,
                borderRadius: 16,
                backgroundColor: coinsOn ? '#2A6F4D' : '#E4DED2',
                justifyContent: 'center',
                padding: 2,
              }}>
              <View
                style={{
                  width: 27,
                  height: 27,
                  borderRadius: 14,
                  backgroundColor: '#FFFFFF',
                  alignSelf: coinsOn ? 'flex-end' : 'flex-start',
                  boxShadow: '0px 2px 4px rgba(0,0,0,0.2)',
                }}
              />
            </Pressable>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

function FieldLabel({ children, aside, top = 16 }: { children: string; aside?: string; top?: number }) {
  return (
    <View style={{ marginTop: top, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ ...geist('600'), fontSize: 13, lineHeight: 18, color: parent.color.ink2 }}>{children}</Text>
      {aside ? <Text style={{ ...geist('500'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>{aside}</Text> : null}
    </View>
  );
}

function Chip({ on, label, icon, onPress }: { on: boolean; label: string; icon?: 'clock-time'; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{
        height: 38,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: on ? parent.color.ink : parent.color.border2,
        backgroundColor: on ? parent.color.ink : parent.color.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 13,
      }}>
      {icon ? <Icon name={icon} size={15} color={on ? '#FFFFFF' : parent.color.ink} /> : null}
      <Text style={{ ...geist('500'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink }}>{label}</Text>
    </Pressable>
  );
}
