import { useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import { ApiError, isOffline, messageFor } from '@/api/errors';
import { deleteDayItem, postOccurrence } from '@/api/endpoints/routine';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/top-bar';
import { ErrorState, MissingState, SkeletonRows } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ConfirmDeleteDialog } from '@/features/care/components/confirm-dialog';
import { itemArt, weekArt } from '@/features/today/lib/art';
import { cadenceText, clock, localIsoDate, shortVisitWhen } from '@/features/today/lib/format';
import { enqueue, queuedAt } from '@/offline/queue';
import { useDayItem, usePeople } from '@/queries/use-day';
import { useRefreshPlans } from '@/queries/use-week';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { shareContent, shareCopiedToast, shareFailedToast } from '@/utils/share';

function MapThumb({ place, onPress }: { place: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Directions to ${place}`}
      onPress={onPress}
      style={{
        marginTop: 14,
        height: 120,
        borderRadius: 18,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: parent.color.border,
        backgroundColor: '#EFE8DA',
      }}>
      <View style={{ position: 'absolute', left: 18, top: 12, width: 80, height: 40, borderRadius: 10, backgroundColor: '#DDE7D3' }} />
      <View style={{ position: 'absolute', right: 10, bottom: 18, width: 60, height: 28, borderRadius: 8, backgroundColor: '#DDE7D3' }} />
      <View style={{ position: 'absolute', left: -10, right: -10, top: 62, height: 14, backgroundColor: '#FFFFFF', transform: [{ rotate: '-6deg' }] }} />
      <View style={{ position: 'absolute', left: 140, top: -10, bottom: -10, width: 10, backgroundColor: '#FFFFFF', transform: [{ rotate: '8deg' }] }} />
      <View style={{ position: 'absolute', left: '50%', top: 24, marginLeft: -20 }}>
        <Image source={weekArt.pin} style={{ width: 40, height: 40 }} contentFit="contain" />
      </View>
      <View
        style={{
          position: 'absolute',
          left: 10,
          bottom: 10,
          maxWidth: '86%',
          height: 30,
          paddingHorizontal: 10,
          borderRadius: 15,
          backgroundColor: '#FFFFFF',
          justifyContent: 'center',
          ...shadow('e1'),
        }}>
        <Text numberOfLines={1} style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>
          {place}
        </Text>
      </View>
    </Pressable>
  );
}

function FactRow({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 14 }}>
      {children}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {body}
    </Pressable>
  );
}

export function VisitSheet({ itemId, onDate }: { itemId: number; onDate: string }) {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const { me, activeChild } = useSession();
  const itemQuery = useDayItem(itemId);
  const people = usePeople(activeChild?.id ?? 0);
  const refresh = useRefreshPlans(activeChild?.id ?? 0);
  const [skipping, setSkipping] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const item = itemQuery.data;
  const when = onDate || item?.on_date || localIsoDate();
  const tablet = layout.device === 'tablet';
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today/week' as Href));
  const art = itemArt(item?.icon ?? 'speech');
  const childName = activeChild?.name?.trim() ?? '';
  const cadence = cadenceText(item?.days);
  const bring = item?.notes?.trim() || (item?.detail && item.detail !== item.location ? item.detail : '');
  const youGoing = !item?.who?.length || (me ? item.who.includes(me.user.id) : true);
  const otherNames = (item?.who ?? []).flatMap((id) => {
    if (id === me?.user.id) return [];
    const person = people.data?.people.find((row) => row.user_id === id);
    return person?.name ? [person.name] : [];
  });
  const going = youGoing && childName ? `You and ${childName} are going` : childName ? `${childName} is going` : "You're going";
  const goingLine = otherNames.length > 0 && !youGoing ? `${otherNames.join(', ')} ${otherNames.length > 1 ? 'are' : 'is'} going` : going;

  const fail = (error: unknown) => {
    const title = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
    toast.show({ title, place: 'top' });
  };

  const shareVisit = () => {
    if (!item) return;
    const lines = [
      item.title,
      `${shortVisitWhen(when)} · ${clock(item.time_local, false)}${cadence ? ` (${cadence})` : ''}`,
      item.location ? `Place: ${item.location}` : '',
      item.with_name ? `With: ${item.with_name}` : '',
      goingLine,
      bring ? `Notes: ${bring}` : '',
    ].filter(Boolean);
    void shareContent({ title: item.title, message: lines.join('\n') }).then((outcome) => {
      if (outcome === 'copied') toast.show(shareCopiedToast());
      if (outcome === 'failed') toast.show(shareFailedToast());
    });
  };

  const removeVisit = async () => {
    if (!item || deleting) return;
    setDeleting(true);
    try {
      await deleteDayItem(item.id);
      refresh(item.id);
      setConfirmDelete(false);
      toast.show({ title: 'Visit deleted', place: 'top' });
      close();
    } catch (error) {
      setConfirmDelete(false);
      fail(error);
    } finally {
      setDeleting(false);
    }
  };

  const directions = () => {
    const place = item?.location?.trim();
    if (!place) {
      toast.show({ title: 'This visit has no place yet.', place: 'top' });
      return;
    }
    const query = encodeURIComponent(place);
    const url = Platform.OS === 'ios' ? `http://maps.apple.com/?q=${query}` : `https://www.google.com/maps/search/?api=1&query=${query}`;
    void Linking.openURL(url);
  };

  const skip = async () => {
    if (!item || !activeChild || skipping) return;
    const body = {
      child_id: activeChild.id,
      day_item_id: item.id,
      on_date: when,
      state: 'SKIPPED' as const,
      help: 'NOT_TODAY' as const,
      win: false,
    };
    setSkipping(true);
    try {
      await postOccurrence(body);
      refresh(item.id);
      toast.show({ title: 'Skipped this one', place: 'top' });
      close();
    } catch (error) {
      if (isOffline(error)) {
        await enqueue({
          kind: 'occurrence',
          id: `occ-${item.id}-${when}-SKIPPED`,
          childId: activeChild.id,
          dayItemId: item.id,
          onDate: when,
          state: 'SKIPPED',
          help: 'NOT_TODAY',
          win: false,
          createdAt: queuedAt(),
        });
        toast.show({ title: "You're offline. We'll keep trying.", place: 'top' });
        close();
        return;
      }
      fail(error);
    } finally {
      setSkipping(false);
    }
  };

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
          maxHeight: layout.height * 0.9,
          backgroundColor: parent.color.bg,
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          borderBottomLeftRadius: tablet ? 32 : 0,
          borderBottomRightRadius: tablet ? 32 : 0,
          paddingTop: 8,
          paddingHorizontal: 20,
          paddingBottom: Math.max(layout.insets.bottom, 14),
          ...shadow('e3'),
        }}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: parent.color.border2, alignSelf: 'center', marginBottom: 14 }} />
        <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
          {itemId < 1 ? (
            <MissingState title="This visit is missing" body="Open the visit from Today or Week." />
          ) : null}
          {itemId > 0 && itemQuery.isPending && !item ? <SkeletonRows rows={3} /> : null}
          {itemId > 0 && itemQuery.isError && !item ? (
            <ErrorState title="This visit didn't load" body="Check your internet and try again." onRetry={() => void itemQuery.refetch()} />
          ) : null}
          {item ? (
            <View>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 16,
                    backgroundColor: art.fill,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {art.source ? (
                    <Image source={art.source} style={{ width: 49, height: 49 }} contentFit="contain" />
                  ) : (
                    <Text style={{ ...geist('600'), fontSize: 18, color: parent.color.ink2 }}>{item.title.slice(0, 1).toUpperCase()}</Text>
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text accessibilityRole="header" style={{ ...geist('600'), fontSize: 21, letterSpacing: -0.6, color: parent.color.ink }}>
                    {item.title}
                  </Text>
                  <Text style={{ ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
                    {`${shortVisitWhen(when)} · ${clock(item.time_local, false)}${cadence ? ` · ${cadence}` : ''}`}
                  </Text>
                </View>
                <IconButton name="close-x-thin" label="Close" size={36} iconSize={15} onPress={close} />
              </View>
              {item.location ? <MapThumb place={item.location} onPress={directions} /> : null}
              <View
                style={{
                  marginTop: 10,
                  backgroundColor: parent.color.surface,
                  borderWidth: 1,
                  borderColor: parent.color.border,
                  borderRadius: 22,
                  overflow: 'hidden',
                  ...shadow('e1'),
                }}>
                {item.with_name ? (
                  <FactRow onPress={() => router.push('/(tabs)/family' as Href)}>
                    <Avatar name={item.with_name} size={32} />
                    <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>{`With ${item.with_name}`}</Text>
                    <Icon name="chevron-right" size={16} color={parent.color.ink3} />
                  </FactRow>
                ) : null}
                <View style={{ borderTopWidth: item.with_name ? 1 : 0, borderTopColor: parent.color.border }}>
                  <FactRow onPress={() => router.push('/(tabs)/family' as Href)}>
                    <View style={{ flexDirection: 'row' }}>
                      <Avatar name={me?.profile.name} size={30} />
                      {childName ? (
                        <View style={{ marginLeft: -9, borderRadius: 17, borderWidth: 2, borderColor: '#FFFFFF' }}>
                          <Avatar name={childName} size={30} />
                        </View>
                      ) : null}
                    </View>
                    <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>{goingLine}</Text>
                    <Icon name="chevron-right" size={16} color={parent.color.ink3} />
                  </FactRow>
                </View>
                {bring ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: parent.color.border }}>
                    <Image source={weekArt.quiet} style={{ width: 32, height: 32 }} contentFit="contain" />
                    <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>{bring}</Text>
                  </View>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <View style={{ flex: 1 }}>
                  <Button label="Directions" icon="directions-arrow" variant="secondary" onPress={directions} style={{ height: 50 }} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Share"
                    icon="share"
                    variant="secondary"
                    onPress={shareVisit}
                    style={{ height: 50 }}
                  />
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Edit"
                    icon="edit-pencil"
                    onPress={() => router.push(`/visit/edit/${item.id}?on=${when}` as Href)}
                    style={{ height: 50 }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button label="Skip this one" variant="secondary" loading={skipping} onPress={() => void skip()} style={{ height: 50 }} />
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete visit"
                disabled={deleting}
                onPress={() => setConfirmDelete(true)}
                style={{
                  marginTop: 12,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: '#FDF1EE',
                  borderWidth: 1,
                  borderColor: parent.color.dangerSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: deleting ? 0.6 : 1,
                }}>
                <Text style={{ ...geist('600'), fontSize: 14.5, color: parent.color.danger }}>
                  {deleting ? 'Deleting…' : 'Delete visit'}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </View>
      <ConfirmDeleteDialog
        visible={confirmDelete}
        title={item ? `Delete ${item.title}?` : 'Delete this visit?'}
        body="This removes the visit from the schedule."
        keepLabel="Keep visit"
        deleteLabel="Delete visit"
        onKeep={() => setConfirmDelete(false)}
        onDelete={() => void removeVisit()}
      />
    </View>
  );
}
