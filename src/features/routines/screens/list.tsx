import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';

import { createDayItem, createRoutine } from '@/api/endpoints/routine';
import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/top-bar';
import { NotificationBell } from '@/features/notifications/components/bell';
import { Screen } from '@/components/ui/screen';
import { ErrorState, OfflineBanner, SkeletonRows } from '@/components/ui/states';
import { CoinMark } from '@/features/today/components/coins-ui';
import { itemArt } from '@/features/today/lib/art';
import { useProfileExit } from '@/features/profile/lib/return-home';
import { TEMPLATES, WEEK, explain, helpTitle } from '@/features/routines/lib/shared';
import { deviceTimeZone } from '@/features/today/lib/format';
import { refreshChildPlans } from '@/queries/refresh-plans';
import { useRoutines } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

export function RoutinesList() {
  const router = useRouter();
  const online = useOnline();
  const queryClient = useQueryClient();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = activeChild?.name?.trim() ?? '';
  const routines = useRoutines(childId);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const rows = routines.data?.routines ?? [];
  const { fromProfile, exit } = useProfileExit(() => {
    if (router.canGoBack()) router.back();
  });
  const failed = childId > 0 && routines.isError && !routines.data;
  const loading = childId > 0 && routines.isPending && !routines.data;

  async function startTemplate(name: string, pic: string) {
    if (busy || childId < 1) return;
    setBusy(name);
    setError('');
    try {
      const created = await createRoutine({
        child_id: childId,
        name,
        pic,
        coins: 3,
        bonus: 2,
        help_level: 'every',
        steps: [],
      });
      const lower = name.toLowerCase();
      const timeLocal = lower.includes('bed') ? '20:00' : lower.includes('bath') ? '19:00' : lower.includes('snack') ? '15:30' : '07:30';
      try {
        await createDayItem({
          child_id: childId,
          kind: 'ROUTINE',
          title: name,
          icon: pic,
          routine_id: created.id,
          days: [...WEEK],
          time_local: timeLocal,
          timezone: deviceTimeZone(),
        });
      } catch {
        // Routine is created; parent can still schedule it from Today or Manage schedule.
      }
      void queryClient.invalidateQueries({ queryKey: keys.routines(childId) });
      refreshChildPlans(queryClient, childId);
      router.push(`/(tabs)/today/routine/${created.id}` as Href);
    } catch (caught) {
      setError(explain(caught));
      setBusy('');
    }
  }

  return (
    <Screen tabs>
      <ListChrome childName={childName} avatar={mediaUrl(activeChild?.avatar_url)} onBack={fromProfile ? exit : undefined} onSettings={() => router.push('/settings' as Href)} />
      {!online && routines.data ? (
        <View style={{ marginTop: 8 }}>
          <OfflineBanner onRetry={() => void routines.refetch()} tone="saved" />
        </View>
      ) : null}
      <Text accessibilityRole="header" style={{ marginTop: 4, ...geist('600'), fontSize: 30, lineHeight: 36, letterSpacing: -1, color: parent.color.ink }}>
        Routines
      </Text>
      <Text style={{ marginTop: 2, ...geist('400'), fontSize: 15, lineHeight: 21, color: parent.color.ink2 }}>
        Each one earns coins when he ticks it off.
      </Text>

      {loading ? (
        <View style={{ marginTop: 14 }}>
          <SkeletonRows rows={3} />
        </View>
      ) : null}
      {failed ? (
        <ErrorState
          title="Routines didn't load"
          body={online ? 'Check your internet and try again.' : "You're offline. Routines will show here once they have loaded on this phone."}
          onRetry={() => void routines.refetch()}
        />
      ) : null}
      {error ? (
        <Text style={{ marginTop: 12, ...geist('500'), fontSize: 13, lineHeight: 18, color: parent.color.dangerInk }}>{error}</Text>
      ) : null}

      {!failed && !loading && rows.length > 0 ? (
        <View
          style={{
            marginTop: 14,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            borderRadius: 24,
            paddingHorizontal: 2,
            ...shadow('e2'),
          }}>
          {rows.map((routine, index) => {
            const art = itemArt(routine.pic);
            return (
              <Pressable
                key={routine.id}
                accessibilityRole="button"
                accessibilityLabel={routine.name}
                onPress={() => router.push(`/(tabs)/today/routine/${routine.id}` as Href)}
                style={{
                  minHeight: 64,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 12,
                  paddingHorizontal: 14,
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: parent.color.border,
                }}>
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    backgroundColor: art.fill,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {art.source ? <Image source={art.source} style={{ width: 44, height: 44 }} contentFit="contain" /> : null}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>
                    {routine.name}
                  </Text>
                  <Text style={{ ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3, marginTop: 2 }}>
                    {helpTitle(routine.help_level)}
                  </Text>
                </View>
                <View
                  style={{
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: '#FCF1D9',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingLeft: 4,
                    paddingRight: 10,
                  }}>
                  <CoinMark size={20} />
                  <Text style={{ ...geist('600'), fontSize: 13.5, color: '#7E520C' }}>{routine.coins ?? 0}</Text>
                </View>
                <Icon name="chevron-right" size={18} color="#A39A8C" />
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={{ marginTop: 20, marginBottom: 10, marginHorizontal: 2, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ ...geist('600'), fontSize: 11.5, lineHeight: 16, letterSpacing: 0.9, color: parent.color.ink3, textTransform: 'uppercase' }}>
          Start from a template
        </Text>
        <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>See all</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {TEMPLATES.map((template) => {
          const art = itemArt(template.pic);
          return (
            <Pressable
              key={template.name}
              accessibilityRole="button"
              accessibilityLabel={`Start ${template.name}`}
              disabled={Boolean(busy)}
              onPress={() => void startTemplate(template.name, template.pic)}
              style={{
                width: '31%',
                height: 112,
                borderRadius: 20,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                opacity: busy && busy !== template.name ? 0.5 : 1,
                ...shadow('e1'),
              }}>
              <View
                style={{
                  width: 56,
                  height: 56,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: art.fill,
                  borderRadius: 16,
                }}>
                {art.source ? <Image source={art.source} style={{ width: 52, height: 52 }} contentFit="contain" /> : null}
              </View>
              <Text numberOfLines={2} style={{ ...geist('600'), fontSize: 13.5, letterSpacing: -0.2, color: parent.color.ink, textAlign: 'center' }}>
                {template.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

function ListChrome({ childName, avatar, onBack, onSettings }: { childName: string; avatar: string | null; onBack?: () => void; onSettings: () => void }) {
  return (
    <View style={{ height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      {onBack ? <IconButton name="back-chevron-left" label="Back" onPress={onBack} size={44} iconSize={20} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={childName || 'Child'}
        accessibilityState={{ disabled: true }}
        disabled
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
          flexShrink: 1,
          minWidth: 0,
          ...(onBack ? { flex: 1 } : null),
          ...shadow('e1'),
        }}>
        <Avatar uri={avatar} name={childName} size={34} />
        <Text style={{ flexShrink: 1, ...geist('600'), fontSize: 16, letterSpacing: -0.2, color: parent.color.ink }} numberOfLines={1}>
          {childName || 'Child'}
        </Text>
        <Icon name="chevron-down" size={15} color={parent.color.ink3} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <NotificationBell />
        <IconButton name="settings-gear" label="Settings" onPress={onSettings} />
      </View>
    </View>
  );
}

(ListChrome as { llPinned?: boolean }).llPinned = true;
