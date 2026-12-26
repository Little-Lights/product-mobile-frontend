import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import type { DayItem } from '@/api/schemas';
import { SwitchChildSheet } from '@/features/child/components/switch-sheet';
import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { SettingsAvatar } from '@/components/navigation/settings-avatar';
import { NotificationBell } from '@/features/notifications/components/bell';
import { Screen } from '@/components/ui/screen';
import { useToast } from '@/components/ui/toast';
import { ErrorState, OfflineBanner, TodaySkeleton } from '@/components/ui/states';
import { AttentionCards } from '@/features/today/components/attention';
import { ScheduleSheet } from '@/features/today/components/schedule-sheet';
import { itemArt, sproutArt, starterArt } from '@/features/today/lib/art';
import {
  addIsoDays,
  clock,
  dayOfMonth,
  greeting,
  listDetail,
  localIsoDate,
  longDate,
  parseIsoDate,
  stripLetter,
  weekStartIso,
} from '@/features/today/lib/format';
import { dayItemHref } from '@/features/today/lib/lessons';
import { useCachedDay, useDay, useDayItems, usePeople } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useWeek } from '@/queries/use-week';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

const LINE = '#E4DCCF';

type SectionKey = 'MORNING' | 'AFTERNOON' | 'EVENING';

function sectionFor(hhmm: string): SectionKey {
  const hour = Number(hhmm.split(':')[0]);
  if (!Number.isInteger(hour) || hour < 12) return 'MORNING';
  if (hour < 17) return 'AFTERNOON';
  return 'EVENING';
}

function groupBySection(items: DayItem[]): { key: SectionKey; items: DayItem[] }[] {
  const buckets: Record<SectionKey, DayItem[]> = { MORNING: [], AFTERNOON: [], EVENING: [] };
  for (const item of items) {
    buckets[sectionFor(item.time_local)].push(item);
  }
  return (['MORNING', 'AFTERNOON', 'EVENING'] as const)
    .filter((key) => buckets[key].length > 0)
    .map((key) => ({ key, items: buckets[key] }));
}

export function TodayScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ saved?: string; notice?: string; date?: string }>();
  const toast = useToast();
  const toasted = useRef('');
  const notice = typeof params.notice === 'string' ? params.notice : '';
  const savedRaw = typeof params.saved === 'string' ? params.saved : '';
  const paramDate = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : '';
  const savedId = Number(savedRaw);
  const highlightId = Number.isInteger(savedId) && savedId > 0 ? savedId : 0;

  const todayIso = localIsoDate();
  const [selectedDate, setSelectedDate] = useState(paramDate || todayIso);
  const [switching, setSwitching] = useState(false);
  const [managing, setManaging] = useState(false);

  const [appliedParamDate, setAppliedParamDate] = useState(paramDate);
  if (paramDate && paramDate !== appliedParamDate) {
    setAppliedParamDate(paramDate);
    setSelectedDate(paramDate);
  }

  const { me, activeChild, ready, children, setActiveChildId } = useSession();
  const online = useOnline();
  const childId = activeChild?.id ?? 0;
  const isToday = selectedDate === todayIso;
  const dayParam = isToday ? undefined : selectedDate;
  const weekStart = weekStartIso(parseIsoDate(selectedDate) ?? new Date());
  const day = useDay(childId, dayParam);
  const cached = useCachedDay(childId, dayParam);
  const week = useWeek(childId, weekStart);
  const allItems = useDayItems(childId);
  const people = usePeople(childId);

  const hello = greeting();
  const parentName = firstWord(me?.profile.name);
  const childName = activeChild?.name?.trim() ?? '';
  const plan = day.data ?? (!online ? cached?.day : undefined);
  const savedAt = day.dataUpdatedAt
    ? new Date(day.dataUpdatedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : cached?.savedAt;
  const showOffline = !online && Boolean(plan);
  const loading = !ready || (childId > 0 && day.isPending && !plan);
  const failed = ready && childId > 0 && day.isError && !plan;

  const weekCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of week.data?.days ?? []) {
      map.set(d.date, d.items.length);
    }
    return map;
  }, [week.data]);

  const sections = useMemo(() => groupBySection(plan?.items ?? []), [plan?.items]);
  const totalScheduledCount = allItems.data?.items.length ?? 0;
  const pausedCount = (allItems.data?.items ?? []).filter((row) => Boolean(row.paused)).length;

  useEffect(() => {
    const key = `${savedRaw}:${notice}`;
    if (!notice || toasted.current === key) return;
    toasted.current = key;
    toast.show({ title: notice, place: 'bottom', tick: true });
  }, [notice, savedRaw, toast]);

  return (
    <Screen tabs>
      {/* Top chrome: child pill on left, bell + settings on right */}
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={childName || 'Child'}
          onPress={() => setSwitching(true)}
          style={{
            height: 44,
            borderRadius: 999,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingLeft: 5,
            paddingRight: 12,
            ...shadow('e1'),
          }}>
          <Avatar uri={mediaUrl(activeChild?.avatar_url)} name={childName} size={34} />
          <Text style={{ ...geist('600'), fontSize: 16, letterSpacing: -0.2, color: parent.color.ink }} numberOfLines={1}>
            {childName || 'Child'}
          </Text>
          <Icon name="chevron-down" size={15} color={parent.color.ink3} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <NotificationBell />
          <SettingsAvatar />
        </View>
      </View>

      {/* Header row: Greeting + Child's day on left, Week button on right */}
      <View style={{ marginTop: 4, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ ...geist('500'), fontSize: 15, lineHeight: 20, color: parent.color.ink2 }}>
            {parentName ? `${hello}, ${parentName}` : hello}
          </Text>
          <Text accessibilityRole="header" variant="display" style={{ marginTop: 2 }} numberOfLines={1}>
            {childName ? `${childName}'s day` : 'Today'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open week view"
          onPress={() => router.push('/(tabs)/today/week' as Href)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 10,
            paddingVertical: 8,
            borderRadius: 12,
            backgroundColor: pressed ? parent.color.surface2 : 'transparent',
          })}>
          <Icon name="calendar" size={18} color={parent.color.ink2} />
          <Text style={{ ...geist('600'), fontSize: 14.5, color: parent.color.ink2 }}>Week</Text>
        </Pressable>
      </View>

      {showOffline ? (
        <View style={{ marginTop: 12 }}>
          <OfflineBanner savedAt={savedAt} onRetry={() => void day.refetch()} tone="saved" />
        </View>
      ) : null}

      {/* 7-day Days / Week Bar */}
      <View style={{ marginTop: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {Array.from({ length: 7 }, (_, index) => {
            const iso = addIsoDays(weekStart, index);
            const selected = iso === selectedDate;
            const current = iso === todayIso;
            const hasItems = (weekCounts.get(iso) ?? 0) > 0;
            return (
              <Pressable
                key={iso}
                accessibilityRole="button"
                accessibilityLabel={longDate(iso)}
                accessibilityState={{ selected }}
                onPress={() => setSelectedDate(iso)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingVertical: 8,
                  marginHorizontal: 2,
                  borderRadius: 20,
                  backgroundColor: selected ? parent.color.ink : 'transparent',
                }}>
                <Text
                  style={{
                    ...geist('500'),
                    fontSize: 12.5,
                    color: selected ? 'rgba(255,255,255,0.75)' : parent.color.ink3,
                  }}>
                  {stripLetter(iso)}
                </Text>
                <Text
                  style={{
                    marginTop: 4,
                    ...geist('700'),
                    fontSize: 17,
                    fontVariant: ['tabular-nums'],
                    color: selected ? '#FFFFFF' : parent.color.ink,
                  }}>
                  {dayOfMonth(iso)}
                </Text>
                <View
                  style={{
                    marginTop: 4,
                    width: 4,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: selected
                      ? 'transparent'
                      : current
                        ? parent.color.ink
                        : hasItems
                          ? parent.color.border2
                          : 'transparent',
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {!loading && !failed && childId > 0 && isToday ? <AttentionCards childId={childId} childName={childName} /> : null}

      {loading ? <TodaySkeleton /> : null}

      {failed ? (
        <View style={{ marginTop: 20 }}>
          <ErrorState
            title="Day didn't load"
            body={online ? 'Check your internet and try again.' : "You're offline. Today's list will show here once it has loaded on this phone."}
            error={day.error}
            onRetry={() => void day.refetch()}
          />
        </View>
      ) : null}

      {(ready && !activeChild) || (plan && plan.items.length === 0) ? (
        <EmptyDay
          childName={childName}
          isToday={isToday}
          selectedDate={selectedDate}
          totalScheduledCount={totalScheduledCount}
          pausedCount={pausedCount}
          onManage={() => setManaging(true)}
          onLessons={() => router.navigate('/(tabs)/learn' as Href)}
          onRoutine={() => router.push(`/add/routine?date=${selectedDate}` as Href)}
          onAdd={() => router.push(`/add/appointment?date=${selectedDate}` as Href)}
        />
      ) : null}

      {plan && plan.items.length > 0 ? (
        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 2, marginBottom: 4 }}>
            <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2 }}>
              {isToday ? 'Today' : longDate(selectedDate)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Manage what shows on Today"
              onPress={() => setManaging(true)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
              }}>
              <Icon name="settings-sliders" size={13} color={parent.color.ink2} />
              <Text style={{ ...geist('600'), fontSize: 12, color: parent.color.ink2 }}>Manage</Text>
            </Pressable>
          </View>

          {sections.map((section) => (
            <View key={section.key}>
              <Text
                variant="label"
                style={{
                  marginTop: 12,
                  marginBottom: 6,
                  marginHorizontal: 2,
                  color: parent.color.ink3,
                  letterSpacing: 0.78,
                  textTransform: 'uppercase',
                }}>
                {section.key}
              </Text>
              {section.items.map((item, index) => {
                const mark = plan.occurrences.find((row) => row.day_item_id === item.id);
                const done = mark?.state === 'DONE';
                const skipped = mark?.state === 'SKIPPED';
                const upNext = plan.up_next_id === item.id;
                const art = itemArt(item.icon);
                const faces = (item.who ?? [])
                  .map((id) => people.data?.people.find((person) => person.user_id === id))
                  .filter((person): person is NonNullable<typeof person> => Boolean(person?.name || person?.avatar_url));
                const first = index === 0;
                const last = index === section.items.length - 1;
                const highlight = item.id === highlightId;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={item.title}
                    onPress={() => router.push(dayItemHref(item, selectedDate))}
                    style={{
                      minHeight: 64,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      marginVertical: highlight ? 6 : 0,
                      marginHorizontal: highlight ? -6 : 0,
                      paddingHorizontal: highlight ? 6 : 0,
                      borderRadius: highlight ? 18 : 0,
                      backgroundColor: highlight ? '#FFF6E2' : 'transparent',
                      boxShadow: highlight ? '0px 0px 0px 2px #F2C25B' : undefined,
                    }}>
                    <Text
                      style={{
                        width: 38,
                        ...geist('600'),
                        fontSize: 13,
                        color: parent.color.ink2,
                        fontVariant: ['tabular-nums'],
                      }}>
                      {clock(item.time_local, false)}
                    </Text>
                    <View style={{ width: 46, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
                      <View
                        style={{
                          position: 'absolute',
                          left: 22,
                          width: 2,
                          top: first ? '50%' : 0,
                          bottom: last ? '50%' : 0,
                          backgroundColor: LINE,
                          borderRadius: 1,
                        }}
                      />
                      <View
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 16,
                          backgroundColor: art.fill,
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: `0px 0px 0px 4px ${highlight ? '#FFF6E2' : parent.color.bg}`,
                        }}>
                        {art.source ? (
                          <Image
                            source={art.source}
                            style={{ width: 40, height: 40, opacity: done ? 0.55 : 1 }}
                            contentFit="contain"
                          />
                        ) : (
                          <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>
                            {(item.title.slice(0, 1) || '').toUpperCase()}
                          </Text>
                        )}
                      </View>
                    </View>
                    <View style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          ...geist(done ? '500' : '600'),
                          fontSize: 15.5,
                          lineHeight: 20,
                          letterSpacing: -0.2,
                          color: done ? parent.color.ink2 : parent.color.ink,
                        }}>
                        {item.title}
                      </Text>
                      <Text numberOfLines={2} variant="t2" style={{ marginTop: 2 }}>
                        {listDetail(item, skipped)}
                      </Text>
                    </View>
                    {faces.length > 0 ? (
                      <View style={{ flexDirection: 'row', marginRight: 2 }}>
                        {faces.slice(0, 3).map((person, faceIndex) => (
                          <Avatar
                            key={person.user_id ?? faceIndex}
                            uri={mediaUrl(person.avatar_url)}
                            name={person.name}
                            size={22}
                            style={{
                              marginLeft: faceIndex ? -8 : 0,
                              borderWidth: 1.5,
                              borderColor: parent.color.bg,
                            }}
                          />
                        ))}
                      </View>
                    ) : null}
                    {done ? (
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          backgroundColor: parent.color.success,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        <Icon name="tick" size={14} color="#FFFFFF" />
                      </View>
                    ) : upNext ? (
                      <View
                        style={{
                          height: 28,
                          paddingHorizontal: 12,
                          borderRadius: 999,
                          backgroundColor: parent.color.ink,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        <Text style={{ ...geist('600'), fontSize: 12, color: '#FFFFFF' }}>Now</Text>
                      </View>
                    ) : (
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          borderWidth: 1.5,
                          borderColor: parent.color.border2,
                          backgroundColor: parent.color.surface,
                        }}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}

      <SwitchChildSheet
        visible={switching}
        kids={children}
        activeId={activeChild?.id ?? 0}
        onClose={() => setSwitching(false)}
        onPick={(child) => {
          setActiveChildId(child.id);
          setSwitching(false);
        }}
        onAdd={() => {
          setSwitching(false);
          router.push({ pathname: '/settings/add-child', params: { from: 'today' } });
        }}
      />

      <ScheduleSheet
        visible={managing}
        childId={childId}
        childName={childName}
        selectedDate={selectedDate}
        onClose={() => setManaging(false)}
      />
    </Screen>
  );
}

function EmptyDay({
  childName,
  isToday,
  selectedDate,
  totalScheduledCount,
  pausedCount,
  onManage,
  onLessons,
  onRoutine,
  onAdd,
}: {
  childName: string;
  isToday: boolean;
  selectedDate: string;
  totalScheduledCount: number;
  pausedCount: number;
  onManage: () => void;
  onLessons: () => void;
  onRoutine: () => void;
  onAdd: () => void;
}) {
  const rows = [
    { key: 'routine', title: 'Add a routine or reminder', detail: 'Choose every day, specific days, or this date', art: starterArt.routine, onPress: onRoutine },
    { key: 'visit', title: 'Add an appointment', detail: `A visit on ${longDate(selectedDate)}`, art: starterArt.visit, onPress: onAdd },
    { key: 'lessons', title: 'Pick a few lessons', detail: 'Short videos and games, after school', art: starterArt.lessons, onPress: onLessons },
  ] as const;

  const heading = isToday
    ? childName
      ? `Nothing on ${childName}'s day yet`
      : 'Nothing on the day yet'
    : `Nothing on ${longDate(selectedDate)}`;

  const subtext =
    totalScheduledCount > 0
      ? pausedCount > 0
        ? `You have ${totalScheduledCount} scheduled item${totalScheduledCount === 1 ? '' : 's'} (${pausedCount} hidden). Manage what shows on this day.`
        : `You have ${totalScheduledCount} item${totalScheduledCount === 1 ? '' : 's'} scheduled on other days. Add something here or adjust your schedule.`
      : "Add one thing and choose whether it shows today, on specific days, or every day.";

  return (
    <View>
      <View
        style={{
          marginTop: 16,
          paddingVertical: 18,
          paddingHorizontal: 16,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          alignItems: 'center',
          ...shadow('e1'),
        }}>
        <Image source={sproutArt} style={{ width: 72, height: 72 }} contentFit="contain" />
        <Text style={{ marginTop: 8, ...geist('600'), fontSize: 19, letterSpacing: -0.4, color: parent.color.ink, textAlign: 'center' }}>
          {heading}
        </Text>
        <Text variant="t2" style={{ marginTop: 4, textAlign: 'center' }}>
          {subtext}
        </Text>
        {totalScheduledCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={onManage}
            style={{
              marginTop: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: parent.color.ink,
            }}>
            <Icon name="settings-sliders" size={14} color="#FFFFFF" />
            <Text style={{ ...geist('600'), fontSize: 13, color: '#FFFFFF' }}>Manage schedule</Text>
          </Pressable>
        ) : null}
      </View>
      <View
        style={{
          marginTop: 12,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          borderRadius: 22,
          overflow: 'hidden',
          ...shadow('e1'),
        }}>
        {rows.map((row, index) => (
          <Pressable
            key={row.key}
            accessibilityRole="button"
            accessibilityLabel={row.title}
            onPress={row.onPress}
            style={{
              minHeight: 66,
              paddingVertical: 9,
              paddingHorizontal: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 13,
              borderTopWidth: index === 0 ? 0 : 1,
              borderTopColor: parent.color.border,
            }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                backgroundColor: row.art.fill,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Image source={row.art.source} style={{ width: 41, height: 41 }} contentFit="contain" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }}>{row.title}</Text>
              <Text variant="t2" style={{ marginTop: 2 }}>
                {row.detail}
              </Text>
            </View>
            <Icon name="chevron-right" size={16} color={parent.color.ink3} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
