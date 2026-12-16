import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import { ApiError, isOffline, messageFor } from '@/api/errors';
import { patchDayItem, postOccurrence } from '@/api/endpoints/routine';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { itemArt } from '@/features/today/art';
import { clock, formatDays, laterTime, weekdayLong, withLine } from '@/features/today/format';
import { enqueue, queuedAt } from '@/offline/queue';
import { useItemHistory, useDay, usePeople, useRefreshDay } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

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

export function ItemSheet({ itemId }: { itemId: number }) {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const online = useOnline();
  const { me, activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const day = useDay(childId);
  const history = useItemHistory(itemId);
  const people = usePeople(childId);
  const refresh = useRefreshDay(childId);
  const item = day.data?.items.find((row) => row.id === itemId);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href));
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
    if (!item || childId < 1 || !day.data) return;
    const body = {
      child_id: childId,
      day_item_id: item.id,
      on_date: day.data.date,
      state,
      help: state === 'SKIPPED' ? ('NOT_TODAY' as const) : ('TOGETHER' as const),
      win: false,
    };
    try {
      await postOccurrence(body);
      refresh();
      toast.show({ title });
      close();
    } catch (error) {
      if (isOffline(error)) {
        await enqueue({
          kind: 'occurrence',
          id: `occ-${item.id}-${day.data.date}-${state}`,
          childId,
          dayItemId: item.id,
          onDate: day.data.date,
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

  const pause = async () => {
    if (!item) return;
    try {
      await patchDayItem(item.id, { paused: true });
      refresh();
      toast.show({ title: 'Paused until you resume' });
      close();
    } catch (error) {
      fail(error);
    }
  };

  const moveLater = async () => {
    if (!item) return;
    try {
      await patchDayItem(item.id, { time_local: laterTime(item.time_local) });
      refresh();
      toast.show({ title: 'Moved later' });
      close();
    } catch (error) {
      fail(error);
    }
  };

  const last = history.data?.last_done;
  const lastNote = history.data?.notes[0]?.body;
  const lastDay = last ? weekdayLong(last.on_date) : '';
  const art = itemArt(item?.icon);
  const meta = item
    ? [formatDays(item.days ?? [], 'short'), withLine(whoNames)].filter(Boolean).join(' · ') ||
      item.detail ||
      item.on_date ||
      ''
    : '';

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
          paddingTop: 10,
          paddingHorizontal: 20,
          paddingBottom: Math.max(layout.insets.bottom, 16) + 8,
          ...shadow('e3'),
        }}>
        <View
          style={{
            width: 40,
            height: 5,
            borderRadius: 3,
            backgroundColor: parent.color.border2,
            alignSelf: 'center',
            marginBottom: 14,
          }}
        />
        <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
          {!online && item ? (
            <Text style={{ marginBottom: 10, fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
              You're offline. Showing what was saved.
            </Text>
          ) : null}
          {day.isPending && !item ? <SkeletonRows rows={3} /> : null}
          {day.isError && !item ? (
            <ErrorState title="This didn't load" body="Check your internet and try again." onRetry={() => void day.refetch()} />
          ) : null}
          {!day.isPending && !day.isError && !item ? (
            <Text style={{ fontSize: 16, lineHeight: 22, color: parent.color.ink }}>Nothing on today's list.</Text>
          ) : null}
          {item ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 19,
                    backgroundColor: art.fill,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {art.source ? (
                    <Image source={art.source} style={{ width: 55, height: 55 }} contentFit="contain" />
                  ) : (
                    <Text style={{ ...geist('600'), fontSize: 22, color: parent.color.ink2 }}>
                      {(item.title.slice(0, 1) || '').toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={{
                      ...geist('600'),
                      fontSize: 11.5,
                      lineHeight: 16,
                      letterSpacing: 0.92,
                      textTransform: 'uppercase',
                      color: parent.color.accentDeep,
                    }}>
                    {`${item.kind} · ${clock(item.time_local, true)}`}
                  </Text>
                  <Text
                    accessibilityRole="header"
                    numberOfLines={2}
                    style={{ marginTop: 2, ...geist('600'), fontSize: 22, lineHeight: 27, letterSpacing: -0.6, color: parent.color.ink }}>
                    {item.title}
                  </Text>
                  {meta ? (
                    <Text style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>{meta}</Text>
                  ) : null}
                </View>
              </View>

              {history.isPending ? (
                <View style={{ marginTop: 16, height: 64, borderRadius: 18, backgroundColor: parent.color.surface2 }} />
              ) : null}
              {history.isError ? (
                <Pressable accessibilityRole="button" onPress={() => void history.refetch()} style={{ marginTop: 16 }}>
                  <Text style={{ fontSize: 14, lineHeight: 20, color: parent.color.ink2 }}>
                    Last time didn't load. Try again.
                  </Text>
                </Pressable>
              ) : null}
              {last && lastDay ? (
                <View
                  style={{
                    marginTop: 16,
                    borderRadius: 18,
                    backgroundColor: parent.color.surface2,
                    paddingVertical: 12,
                    paddingHorizontal: 14,
                  }}>
                  <Text style={{ fontSize: 14, lineHeight: 20, color: parent.color.ink2 }}>
                    <Text style={{ ...geist('600'), fontSize: 14, lineHeight: 20, color: parent.color.ink }}>
                      {`Last time, ${lastDay}.`}
                    </Text>
                    {last.note ? ` ${last.note}` : ''}
                    {lastNote && lastNote !== last.note ? ` Your note: ${lastNote}` : ''}
                  </Text>
                </View>
              ) : null}

              <View style={{ marginTop: 14 }}>
                <Button
                  label="Do it together"
                  icon="help-hand-heart"
                  onPress={() => router.push(`/together/${item.id}` as Href)}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Tile icon="skip-today-forward" label="Skip today" sub="Nothing is marked" onPress={() => void mark('SKIPPED', 'Skipped for today')} />
                <Tile icon="move-later-clock-arrow" label="Move" sub="Later or tomorrow" onPress={() => void moveLater()} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Tile
                  icon="edit-pencil"
                  label="Edit"
                  sub="Time, days, steps"
                  onPress={() => toast.show({ title: 'Editing time, days and steps is not available yet.' })}
                />
                <Tile icon="pause" label="Pause" sub="Until you resume" onPress={() => void pause()} />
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
