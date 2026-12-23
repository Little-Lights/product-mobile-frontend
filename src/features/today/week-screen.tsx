import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router as rootRouter, useRouter, type Href } from 'expo-router';
import { useQueries } from '@tanstack/react-query';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import type { DayItem, WeekPlan } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { IconButton, TopBar } from '@/components/ui/top-bar';
import { Screen } from '@/components/ui/screen';
import { ErrorState, OfflineBanner } from '@/components/ui/states';
import { useProfileExit } from '@/features/profile/return-home';
import { itemArt, weekArt } from '@/features/today/art';
import {
  addIsoDays,
  clock,
  dayOfMonth,
  deviceTimeZone,
  joinPhrase,
  localIsoDate,
  monthDayLabel,
  monthMondays,
  monthTitle,
  rangeLabel,
  stripLetter,
  shortDow,
  weekStartIso,
  weekdayName,
} from '@/features/today/format';
import { loadWeek, useCachedWeek, useWeek } from '@/queries/use-week';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

type Mode = 'week' | 'month';
type FilterName = 'All' | 'Lessons' | 'Routines' | 'Visits';

const FILTERS: FilterName[] = ['All', 'Lessons', 'Routines', 'Visits'];
const DOT: Record<string, string> = {
  LESSON: '#E9A93A',
  ROUTINE: '#6E9B78',
  REMINDER: '#6E9B78',
  APPOINTMENT: '#B4532C',
};

function matchesFilter(kind: string, filter: FilterName): boolean {
  if (filter === 'All') return true;
  if (filter === 'Lessons') return kind === 'LESSON';
  if (filter === 'Routines') return kind === 'ROUTINE' || kind === 'REMINDER';
  return kind === 'APPOINTMENT';
}

function matchesQuery(item: DayItem, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [item.title, item.detail, item.location, item.with_name].some((part) => part?.toLowerCase().includes(needle));
}

function isEveryDay(item: DayItem): boolean {
  return !item.on_date && (item.days?.length ?? 0) >= 7;
}

function itemSub(item: DayItem): string {
  const time = clock(item.time_local, false);
  const extra = item.kind === 'APPOINTMENT' ? item.location || item.with_name || '' : item.detail || '';
  return extra ? `${time} · ${extra}` : time;
}

function Segment({ value, onChange }: { value: Mode; onChange: (mode: Mode) => void }) {
  return (
    <View accessibilityRole="tablist" style={{ marginTop: 2, flexDirection: 'row', backgroundColor: parent.color.segTrack, borderRadius: 999, padding: 4, gap: 4 }}>
      {(['week', 'month'] as const).map((key) => {
        const on = value === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={key === 'week' ? 'Week' : 'Month'}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
            style={{
              flex: 1,
              height: 38,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? parent.color.surface : 'transparent',
              ...(on ? shadow('e1') : null),
            }}>
            <Text style={{ ...geist('600'), fontSize: 14, color: on ? parent.color.ink : parent.color.ink2 }}>
              {key === 'week' ? 'Week' : 'Month'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function FilterChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        height: 34,
        borderRadius: 999,
        paddingHorizontal: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on ? parent.color.ink : parent.color.surface,
        borderWidth: 1,
        borderColor: on ? parent.color.ink : parent.color.border2,
      }}>
      <Text style={{ ...geist('500'), fontSize: 13.5, color: on ? '#FFFFFF' : parent.color.ink }}>{label}</Text>
    </Pressable>
  );
}

function DayStrip({ start, today }: { start: string; today: string }) {
  return (
    <View style={{ flexDirection: 'row', marginTop: 12 }}>
      {Array.from({ length: 7 }, (_, index) => {
        const iso = addIsoDays(start, index);
        const on = iso === today;
        return (
          <View key={iso} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ ...geist('400'), fontSize: 12, color: parent.color.ink3 }}>{stripLetter(iso)}</Text>
            <View
              style={{
                marginTop: 4,
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? parent.color.ink : 'transparent',
              }}>
              <Text style={{ ...geist('600'), fontSize: 16, color: on ? '#FFFFFF' : parent.color.ink }}>{dayOfMonth(iso)}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function WeekSkeleton() {
  const shine = useSharedValue(0.55);
  useEffect(() => {
    shine.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [shine]);
  const anim = useAnimatedStyle(() => ({ opacity: shine.value }));
  return (
    <View
      style={{
        marginTop: 18,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        borderRadius: 22,
        overflow: 'hidden',
        ...shadow('e1'),
      }}>
      {Array.from({ length: 5 }, (_, index) => (
        <View
          key={index}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 12,
            paddingHorizontal: 14,
            borderBottomWidth: index === 4 ? 0 : 1,
            borderBottomColor: parent.color.border,
          }}>
          <Animated.View style={[{ width: 40, height: 14, borderRadius: 10, backgroundColor: '#EEE6DA' }, anim]} />
          <Animated.View style={[{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#EEE6DA' }, anim]} />
          <View style={{ flex: 1, gap: 8 }}>
            <Animated.View style={[{ height: 14, width: '70%', borderRadius: 10, backgroundColor: '#EEE6DA' }, anim]} />
            <Animated.View style={[{ height: 12, width: '45%', borderRadius: 10, backgroundColor: '#EEE6DA' }, anim]} />
          </View>
        </View>
      ))}
    </View>
  );
}

function EventRow({ item, onPress }: { item: DayItem; onPress: () => void }) {
  const art = itemArt(item.icon ?? (item.kind === 'APPOINTMENT' ? 'speech' : item.kind === 'LESSON' ? 'play' : ''));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${itemSub(item)}`}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: art.fill,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {art.source ? (
          <Image source={art.source} style={{ width: 36, height: 36 }} contentFit="contain" />
        ) : (
          <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>{item.title.slice(0, 1).toUpperCase()}</Text>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={{ marginTop: 2, ...geist('400'), fontSize: 13, lineHeight: 17, color: parent.color.ink3 }}>
          {itemSub(item)}
        </Text>
      </View>
      {item.kind === 'APPOINTMENT' && item.with_name ? (
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: parent.color.avatarInitialsBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('600'), fontSize: 11, color: parent.color.avatarInitialsInk }}>
            {item.with_name.trim().slice(0, 1).toUpperCase()}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function WeekScreen() {
  const router = useRouter();
  const layout = useLayout();
  const online = useOnline();
  const { activeChild, ready } = useSession();
  const childId = activeChild?.id ?? 0;
  const today = localIsoDate();
  const [mode, setMode] = useState<Mode>('week');
  const [start, setStart] = useState(weekStartIso);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), index: now.getMonth() };
  });
  const [filter, setFilter] = useState<FilterName>('All');
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(today);
  const tz = deviceTimeZone();
  const week = useWeek(childId, start);
  const cached = useCachedWeek(childId, start);
  const plan = week.data ?? (!online ? cached?.week : undefined);
  const mondays = useMemo(() => monthMondays(month.year, month.index), [month]);
  const monthQueries = useQueries({
    queries: mondays.map((monday) => ({
      queryKey: keys.week(childId, monday, tz),
      queryFn: ({ signal }: { signal: AbortSignal }) => loadWeek(childId, tz, monday, signal),
      enabled: mode === 'month' && childId > 0,
    })),
  });

  const loading = mode === 'week' && (!ready || (childId > 0 && week.isPending && !plan));
  const failed = mode === 'week' && ready && childId > 0 && week.isError && !plan;
  const empty = mode === 'week' && Boolean(plan?.empty);
  const bare = loading || failed || empty;
  const showOffline = mode === 'week' && !online && Boolean(plan);

  const byDate = useMemo(() => {
    const map = new Map<string, DayItem[]>();
    for (const query of monthQueries) {
      for (const day of query.data?.days ?? []) map.set(day.date, day.items);
    }
    return map;
  }, [monthQueries]);

  const { exit } = useProfileExit(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today' as Href);
  });

  const openItem = (item: DayItem, on: string) => {
    if (item.kind === 'APPOINTMENT') router.push(`/visit/${item.id}?on=${on}` as Href);
    else router.push(`/item/${item.id}` as Href);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(month.year, month.index + delta, 1);
    setMonth({ year: next.getFullYear(), index: next.getMonth() });
    const iso = localIsoDate(next);
    setPicked(iso.slice(0, 7) === today.slice(0, 7) ? today : iso);
  };

  return (
    <Screen tabs>
      <TopBar
        title="Week"
        onBack={exit}
        right={
          bare ? (
            <View style={{ width: 44 }} />
          ) : (
            <IconButton
              name="search-2"
              label="Search the week"
              onPress={() => {
                setSearching((on) => !on);
                setQuery('');
              }}
            />
          )
        }
      />
      <Segment value={mode} onChange={setMode} />
      {searching && !bare ? (
        <TextInput
          accessibilityLabel="Search the week"
          value={query}
          onChangeText={setQuery}
          autoFocus
          placeholder="Search"
          placeholderTextColor={parent.color.ink3}
          style={{
            marginTop: 12,
            height: 48,
            borderRadius: 16,
            borderWidth: 1.5,
            borderColor: parent.color.ink,
            backgroundColor: parent.color.surface,
            paddingHorizontal: 16,
            ...geist('400'),
            fontSize: 16,
            color: parent.color.ink,
          }}
        />
      ) : null}

      {mode === 'week' ? (
        <>
          <View style={{ marginTop: bare ? 14 : 12, marginHorizontal: bare ? 0 : 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text accessibilityRole="header" style={{ ...geist('600'), fontSize: bare ? 19 : 20, letterSpacing: bare ? -0.4 : -0.5, color: parent.color.ink }}>
              {rangeLabel(plan?.start ?? start)}
            </Text>
            <View style={{ flexDirection: 'row', gap: bare ? 6 : 8 }}>
              <IconButton name="chevron-left-thin" label="Previous week" size={bare ? 44 : 36} iconSize={bare ? 20 : 15} onPress={() => setStart(addIsoDays(start, -7))} />
              <IconButton name="chevron-right-thin" label="Next week" size={bare ? 44 : 36} iconSize={bare ? 20 : 15} onPress={() => setStart(addIsoDays(start, 7))} />
            </View>
          </View>
          {showOffline ? (
            <View style={{ marginTop: 12 }}>
              <OfflineBanner savedAt={cached?.savedAt} onRetry={() => void week.refetch()} />
            </View>
          ) : null}
          {bare ? <DayStrip start={plan?.start ?? start} today={today} /> : null}
          {loading ? <WeekSkeleton /> : null}
          {failed ? (
            <View style={{ marginTop: 28 }}>
              <ErrorState
                title="The week didn't load"
                body={online ? 'Check your internet and try again.' : "You're offline. The week will show here once it has loaded on this phone."}
                onRetry={() => void week.refetch()}
              />
            </View>
          ) : null}
          {empty ? (
            <View style={{ alignItems: 'center', marginTop: 60 }}>
              <Image source={weekArt.calendar} style={{ width: 84, height: 84 }} contentFit="contain" />
              <Text style={{ marginTop: 12, ...geist('600'), fontSize: 20, letterSpacing: -0.4, color: parent.color.ink, textAlign: 'center' }}>
                Nothing planned this week
              </Text>
              <Text style={{ marginTop: 8, fontSize: 16, lineHeight: 23, letterSpacing: -0.1, color: parent.color.ink2, textAlign: 'center', maxWidth: 290 }}>
                Routines, lessons and appointments show here once you add them.
              </Text>
              <Button
                label="Add an appointment"
                icon="plus"
                onPress={() => rootRouter.push('/add' as Href)}
                style={{ marginTop: 20, maxWidth: layout.device === 'tablet' ? 480 : undefined, width: '100%', alignSelf: 'center' }}
              />
            </View>
          ) : null}
          {!bare && plan ? <WeekList plan={plan} filter={filter} query={query} today={today} onFilter={setFilter} onOpen={openItem} /> : null}
        </>
      ) : (
        <MonthPane
          year={month.year}
          index={month.index}
          today={today}
          picked={picked}
          byDate={byDate}
          loading={monthQueries.some((query) => query.isPending) && byDate.size === 0}
          failed={monthQueries.every((query) => query.isError) && byDate.size === 0}
          query={query}
          onPick={setPicked}
          onPrev={() => shiftMonth(-1)}
          onNext={() => shiftMonth(1)}
          onRetry={() => {
            for (const query of monthQueries) void query.refetch();
          }}
          onOpen={openItem}
        />
      )}
    </Screen>
  );
}

function WeekList({
  plan,
  filter,
  query,
  today,
  onFilter,
  onOpen,
}: {
  plan: WeekPlan;
  filter: FilterName;
  query: string;
  today: string;
  onFilter: (filter: FilterName) => void;
  onOpen: (item: DayItem, on: string) => void;
}) {
  const daily = new Map<number, DayItem>();
  for (const day of plan.days) {
    for (const item of day.items) {
      if (isEveryDay(item) && matchesFilter(item.kind, filter) && matchesQuery(item, query)) daily.set(item.id, item);
    }
  }
  const dailyItems = [...daily.values()];
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {FILTERS.map((name) => (
          <FilterChip key={name} label={name} on={filter === name} onPress={() => onFilter(name)} />
        ))}
      </View>
      {dailyItems.length > 0 ? (
        <View
          style={{
            marginTop: 8,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 8,
            paddingHorizontal: 14,
            borderRadius: 18,
            backgroundColor: parent.color.surface2,
          }}>
          <Image source={weekArt.calendar} style={{ width: 32, height: 32 }} contentFit="contain" />
          <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, color: parent.color.ink2 }}>
            <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink }}>Every day</Text>
            {` · ${joinPhrase(dailyItems.map((item) => item.title))}`}
          </Text>
        </View>
      ) : null}
      <View style={{ marginTop: 10 }}>
        {plan.days.map((day) => {
          const items = day.items.filter((item) => !isEveryDay(item) && matchesFilter(item.kind, filter) && matchesQuery(item, query));
          if (items.length === 0) return null;
          const isToday = day.date === today;
          return (
            <View key={day.date} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 10, borderTopWidth: 1, borderTopColor: parent.color.border }}>
              <View style={{ width: 46, alignItems: 'center', paddingTop: 8 }}>
                <Text style={{ ...geist('600'), fontSize: 12, color: isToday ? parent.color.accent : parent.color.ink3 }}>{shortDow(day.date)}</Text>
                <Text style={{ marginTop: -1, ...geist('600'), fontSize: 24, letterSpacing: -0.6, color: isToday ? parent.color.accent : parent.color.ink }}>
                  {dayOfMonth(day.date)}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                {items.map((item) => (
                  <EventRow key={item.id} item={item} onPress={() => onOpen(item, day.date)} />
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </>
  );
}

function MonthPane({
  year,
  index,
  today,
  picked,
  byDate,
  loading,
  failed,
  query,
  onPick,
  onPrev,
  onNext,
  onRetry,
  onOpen,
}: {
  year: number;
  index: number;
  today: string;
  picked: string;
  byDate: Map<string, DayItem[]>;
  loading: boolean;
  failed: boolean;
  query: string;
  onPick: (iso: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onRetry: () => void;
  onOpen: (item: DayItem, on: string) => void;
}) {
  const lead = (new Date(year, index, 1).getDay() + 6) % 7;
  const count = new Date(year, index + 1, 0).getDate();
  const cells: (number | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const pickedItems = (byDate.get(picked) ?? []).filter((item) => matchesQuery(item, query));
  return (
    <>
      <View style={{ marginTop: 12, marginHorizontal: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text accessibilityRole="header" style={{ ...geist('600'), fontSize: 20, letterSpacing: -0.5, color: parent.color.ink }}>
          {monthTitle(year, index)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton name="chevron-left-thin" label="Previous month" size={36} iconSize={15} onPress={onPrev} />
          <IconButton name="chevron-right-thin" label="Next month" size={36} iconSize={15} onPress={onNext} />
        </View>
      </View>
      <View style={{ marginTop: 10, backgroundColor: parent.color.surface, borderWidth: 1, borderColor: parent.color.border, borderRadius: 22, paddingTop: 10, paddingHorizontal: 8, paddingBottom: 8, ...shadow('e1') }}>
        <View style={{ flexDirection: 'row' }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, letterIndex) => (
            <Text key={`${letter}-${letterIndex}`} style={{ flex: 1, textAlign: 'center', ...geist('600'), fontSize: 12, color: parent.color.ink3 }}>
              {letter}
            </Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
          {cells.map((day, cellIndex) => {
            if (!day) return <View key={`pad-${cellIndex}`} style={{ width: `${100 / 7}%`, height: 50 }} />;
            const iso = `${year}-${String(index + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isToday = iso === today;
            const on = iso === picked && !isToday;
            const past = iso < today;
            const kinds = [...new Set((byDate.get(iso) ?? []).map((item) => item.kind))].slice(0, 3);
            return (
              <View key={iso} style={{ width: `${100 / 7}%`, paddingHorizontal: 1, marginBottom: 4 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${day} ${monthTitle(year, index)}`}
                  accessibilityState={{ selected: iso === picked }}
                  onPress={() => onPick(iso)}
                  style={{
                    height: 50,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    backgroundColor: isToday ? parent.color.ink : 'transparent',
                    borderWidth: on ? 1.5 : 0,
                    borderColor: parent.color.ink,
                  }}>
                  <Text style={{ ...geist('600'), fontSize: 16, color: isToday ? '#FFFFFF' : past ? parent.color.ink3 : parent.color.ink }}>{day}</Text>
                  <View style={{ flexDirection: 'row', gap: 3, height: 5 }}>
                    {kinds.map((kind) => (
                      <View key={kind} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isToday ? parent.color.gold : (DOT[kind] ?? parent.color.accent) }} />
                    ))}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>
      {loading ? <WeekSkeleton /> : null}
      {failed ? (
        <View style={{ marginTop: 20 }}>
          <ErrorState title="The month didn't load" body="Check your internet and try again." onRetry={onRetry} />
        </View>
      ) : null}
      {!loading && !failed ? (
        <>
          <Text style={{ marginTop: 16, marginBottom: 4, marginHorizontal: 2, ...geist('600'), fontSize: 17, letterSpacing: -0.3, color: parent.color.ink }}>
            {`${weekdayName(picked)} ${monthDayLabel(picked)}`}
          </Text>
          {pickedItems.map((item) => (
            <EventRow key={item.id} item={item} onPress={() => onOpen(item, picked)} />
          ))}
        </>
      ) : null}
    </>
  );
}
