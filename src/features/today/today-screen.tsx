import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { getChildPin } from '@/api/endpoints/auth';
import { ApiError, messageFor } from '@/api/errors';
import { SwitchChildSheet } from '@/features/child/switch-sheet';

import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { SettingsAvatar } from '@/components/ll/settings-avatar';
import { IconButton } from '@/components/ui/top-bar';
import { NotificationBell } from '@/features/notifications/bell';
import { Screen } from '@/components/ui/screen';
import { useToast } from '@/components/ui/toast';
import { ErrorState, OfflineBanner, TodaySkeleton } from '@/components/ui/states';
import { AttentionCards } from '@/features/today/attention';
import { ObservationCards } from '@/features/today/observation-cards';
import { itemArt, sproutArt, starterArt } from '@/features/today/art';
import { clock, greeting, listDetail } from '@/features/today/format';
import { useCachedDay, useDay, usePeople } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

const LINE = '#E4DCCF';

export function TodayScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ saved?: string; notice?: string }>();
  const toast = useToast();
  const toasted = useRef('');
  const notice = typeof params.notice === 'string' ? params.notice : '';
  const savedRaw = typeof params.saved === 'string' ? params.saved : '';
  const savedId = Number(savedRaw);
  const highlightId = Number.isInteger(savedId) && savedId > 0 ? savedId : 0;
  const { me, activeChild, ready, children, setActiveChildId } = useSession();
  const [switching, setSwitching] = useState(false);
  const [handing, setHanding] = useState(false);
  const online = useOnline();
  const childId = activeChild?.id ?? 0;
  const day = useDay(childId);
  const cached = useCachedDay(childId);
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

  useEffect(() => {
    const key = `${savedRaw}:${notice}`;
    if (!notice || toasted.current === key) return;
    toasted.current = key;
    toast.show({ title: notice, place: 'bottom', tick: true });
  }, [notice, savedRaw, toast]);

  return (
    <Screen tabs>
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
          <IconButton name="calendar" label="Calendar" onPress={() => router.push('/(tabs)/today/week' as Href)} />
          <NotificationBell />
          <SettingsAvatar />
        </View>
      </View>

      <View style={{ marginTop: 4, paddingHorizontal: 2 }}>
        <Text style={{ ...geist('500'), fontSize: 15, lineHeight: 20, color: parent.color.ink2 }}>
          {parentName ? `${hello}, ${parentName}` : hello}
        </Text>
        <Text accessibilityRole="header" variant="display" style={{ marginTop: 2 }}>
          {childName ? `${childName}'s day` : 'Today'}
        </Text>
      </View>

      {showOffline ? (
        <View style={{ marginTop: 12 }}>
          <OfflineBanner savedAt={savedAt} onRetry={() => void day.refetch()} tone="saved" />
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={childName ? `Hand to ${childName}` : 'Hand to child'}
        disabled={!activeChild || handing}
        onPress={() => {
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
        }}
        style={{
          marginTop: showOffline ? 10 : 14,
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
        <Avatar uri={mediaUrl(activeChild?.avatar_url)} name={childName} size={44} />
        <Text
          style={{ flex: 1, ...geist('600'), fontSize: 16.5, letterSpacing: -0.2, color: '#FFFFFF' }}
          numberOfLines={1}>
          {childName ? `Hand to ${childName}` : 'Hand to child'}
        </Text>
        <Text style={{ ...geist('500'), fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>Child mode</Text>
        <Icon name="chevron-right" size={18} color="#FFFFFF" />
      </Pressable>

      {!loading && !failed && childId > 0 ? <AttentionCards childId={childId} childName={childName} /> : null}
      {!loading && !failed && childId > 0 ? <ObservationCards childName={childName} /> : null}

      {loading ? <TodaySkeleton /> : null}

      {failed ? (
        <View style={{ marginTop: 20 }}>
          <ErrorState
            title="Today didn't load"
            body={online ? 'Check your internet and try again.' : "You're offline. Today's list will show here once it has loaded on this phone."}
            onRetry={() => void day.refetch()}
          />
        </View>
      ) : null}

      {(ready && !activeChild) || (plan && plan.items.length === 0) ? (
        <EmptyDay
          childName={childName}
          onLessons={() => router.navigate('/(tabs)/learn' as Href)}
          onRoutine={() => router.push('/add/routine' as Href)}
          onAdd={() => router.navigate('/add' as Href)}
        />
      ) : null}

      {plan && plan.items.length > 0 ? (
        <View>
          <Text
            variant="label"
            style={{
              marginTop: 20,
              marginBottom: 6,
              marginHorizontal: 2,
              color: parent.color.ink3,
              letterSpacing: 0.78,
              textTransform: 'uppercase',
            }}>
            Today
          </Text>
          {plan.items.map((item, index) => {
            const mark = plan.occurrences.find((row) => row.day_item_id === item.id);
            const done = mark?.state === 'DONE';
            const skipped = mark?.state === 'SKIPPED';
            const upNext = plan.up_next_id === item.id;
            const art = itemArt(item.icon);
            const faces = (item.who ?? [])
              .map((id) => people.data?.people.find((person) => person.user_id === id))
              .filter((person): person is NonNullable<typeof person> => Boolean(person?.name || person?.avatar_url));
            const first = index === 0;
            const last = index === plan.items.length - 1;
            const highlight = item.id === highlightId;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                onPress={() => router.push(`/item/${item.id}` as Href)}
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
                      borderRadius: 23,
                      backgroundColor: art.fill,
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: `0px 0px 0px 4px ${highlight ? '#FFF6E2' : parent.color.bg}`,
                    }}>
                    {art.source ? (
                      <Image
                        source={art.source}
                        style={{ width: 42, height: 42, opacity: done ? 0.55 : 1 }}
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
                      height: 26,
                      paddingHorizontal: 10,
                      borderRadius: 999,
                      backgroundColor: parent.pill.accent.bg,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Text style={{ ...geist('600'), fontSize: 12, color: parent.pill.accent.fg }}>Up next</Text>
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
    </Screen>
  );
}

function EmptyDay({
  childName,
  onLessons,
  onRoutine,
  onAdd,
}: {
  childName: string;
  onLessons: () => void;
  onRoutine: () => void;
  onAdd: () => void;
}) {
  const rows = [
    { key: 'lessons', title: 'Pick a few lessons', detail: 'Short videos and games, after school', art: starterArt.lessons, onPress: onLessons },
    { key: 'routine', title: 'Make a morning routine', detail: 'Picture steps that earn coins', art: starterArt.routine, onPress: onRoutine },
    { key: 'visit', title: 'Add an appointment', detail: 'A visit on a date', art: starterArt.visit, onPress: onAdd },
  ] as const;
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
          {childName ? `Nothing on ${childName}'s day yet` : 'Nothing on the day yet'}
        </Text>
        <Text variant="t2" style={{ marginTop: 4, textAlign: 'center' }}>
          Add one thing and it shows here, every day it's on.
        </Text>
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
