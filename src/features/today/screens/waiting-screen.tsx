import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import type { CoinRequest, DayPlan } from '@/api/schemas';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, OfflineBanner, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { useProfileExit } from '@/features/profile/lib/return-home';
import { itemArt } from '@/features/today/lib/art';
import { GoldButton } from '@/features/today/components/coins-ui';
import { clockFromIso } from '@/features/today/lib/format';
import { useCachedDay, useDay } from '@/queries/use-day';
import { useApproveAll, useCoinPrefs, useCoinRequests, useDecideCoins, useJar, useRoutines } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { selfWord, wordsFor } from '@/constants/profile-catalog';
import { firstWord } from '@/utils/name';

function titleFor(row: CoinRequest, day: DayPlan | undefined, routines: { id: number; name: string; pic?: string | null }[]): string {
  const item = day?.items.find((entry) => entry.id === row.day_item_id);
  if (item?.title) return item.title;
  return routines.find((routine) => routine.id === row.routine_id)?.name ?? '';
}

function artFor(row: CoinRequest, day: DayPlan | undefined, routines: { id: number; pic?: string | null }[]) {
  const item = day?.items.find((entry) => entry.id === row.day_item_id);
  const pic = routines.find((routine) => routine.id === row.routine_id)?.pic;
  return itemArt(item?.icon ?? pic);
}

export function WaitingScreen() {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const online = useOnline();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const self = selfWord(activeChild?.pronouns, childName);
  const possessive = wordsFor(activeChild?.pronouns, childName).possessive;
  const requests = useCoinRequests(childId, 'PENDING');
  const day = useDay(childId);
  const cached = useCachedDay(childId);
  const routines = useRoutines(childId);
  const jar = useJar(childId);
  const decide = useDecideCoins(childId);
  const approveAll = useApproveAll(childId);
  const prefs = useCoinPrefs(childId);
  const [auto, setAuto] = useState<boolean | null>(null);
  const plan = day.data ?? (!online ? cached?.day : undefined);
  const list = requests.data?.requests ?? (!online ? (plan?.pending ?? []) : undefined);
  const loading = childId > 0 && requests.isPending && !list;
  const failed = childId > 0 && requests.isError && !list;
  const rows = list ?? [];
  const total = rows.reduce((sum, row) => sum + row.earns, 0);
  const routineRows = routines.data?.routines ?? [];
  const autoOn = auto ?? jar.data?.auto_approve ?? false;
  const countLabel = rows.length === 1 ? '1 thing to check' : `${rows.length} things to check`;
  const giveLabel = `Give all ${total} ${total === 1 ? 'coin' : 'coins'}`;

  const fail = (error: unknown) => {
    toast.show({
      title: error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error'),
    });
  };

  const yes = (id: string) => {
    decide.mutate({ id, decision: 'APPROVED' }, { onError: fail });
  };
  const { exit } = useProfileExit(() => router.back());

  return (
    <View style={{ flex: 1 }}>
      <Screen tabs>
        <TopBar title="Waiting for you" onBack={exit} />
        {!online && list ? (
          <View style={{ marginTop: 8 }}>
            <OfflineBanner savedAt={cached?.savedAt} onRetry={() => void requests.refetch()} tone="saved" />
          </View>
        ) : null}
        <Text accessibilityRole="header" variant="title" style={{ marginTop: 6 }}>
          {loading ? 'Waiting for you' : rows.length ? countLabel : 'All checked'}
        </Text>
        <Text style={{ marginTop: 4, fontSize: 16, lineHeight: 24, color: parent.color.ink2 }}>
          {childName ? `${childName} ticked these ${self}. A quick yes sends ${possessive} coins.` : 'A quick yes sends the coins.'}
        </Text>
        {loading ? (
          <View style={{ marginTop: 16 }}>
            <SkeletonRows rows={3} />
          </View>
        ) : null}
        {failed ? (
          <View style={{ marginTop: 16 }}>
            <ErrorState
              title="The list didn't load"
              body={online ? 'Check your internet and try again.' : "You're offline. This list will show here once it has loaded on this phone."}
              onRetry={() => void requests.refetch()}
            />
          </View>
        ) : null}
        {rows.length > 0 ? (
          <View
            style={{
              marginTop: 16,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              borderRadius: 22,
              overflow: 'hidden',
              ...shadow('e1'),
            }}>
            {rows.map((row, index) => {
              const title = titleFor(row, plan, routineRows);
              const art = artFor(row, plan, routineRows);
              const when = clockFromIso(row.requested_at);
              return (
                <View
                  key={row.id}
                  style={{
                    minHeight: 72,
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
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
                    {art.source ? (
                      <Image source={art.source} style={{ width: 41, height: 41 }} contentFit="contain" />
                    ) : (
                      <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>
                        {(title.slice(0, 1) || '').toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ ...geist('600'), fontSize: 16, lineHeight: 20, letterSpacing: -0.2, color: parent.color.ink }} numberOfLines={2}>
                      {title || 'Routine'}
                    </Text>
                    <Text variant="t2" style={{ marginTop: 2 }}>
                      {when ? `${when} · by ${self}?` : `by ${self}?`}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Yes, ${title || 'this'}`}
                      onPress={() => yes(row.id)}
                      style={{
                        height: 36,
                        paddingHorizontal: 10,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: parent.color.border2,
                        backgroundColor: parent.color.surface,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}>
                      <Icon name="star-gold" size={14} color="#C98A1E" />
                      <Text style={{ ...geist('500'), fontSize: 14, color: parent.color.ink }}>Yes</Text>
                    </Pressable>
                    <GoldButton
                      label={String(row.earns)}
                      accessibilityLabel={`Give ${row.earns} coins`}
                      height={36}
                      fontSize={14}
                      coin={18}
                      onPress={() => yes(row.id)}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
        <View
          style={{
            marginTop: 14,
            padding: 14,
            borderRadius: 18,
            backgroundColor: parent.color.surface2,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}>
          <Icon name="shield" size={20} color={parent.color.ink2} />
          <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: parent.color.ink2 }}>
            Not sure? Leave it. Coins wait, and nothing is taken away.
          </Text>
        </View>
        <View
          style={{
            marginTop: 14,
            padding: 14,
            borderRadius: 22,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            ...shadow('e1'),
          }}>
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink }}>Give coins without asking me</Text>
            <Text variant="t2" style={{ marginTop: 2 }}>
              For Wash hands and Toilet only
            </Text>
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Give coins without asking me"
            accessibilityState={{ checked: autoOn, disabled: childId < 1 || prefs.isPending }}
            disabled={childId < 1 || prefs.isPending}
            onPress={() => {
              const next = !autoOn;
              setAuto(next);
              prefs.mutate(next, {
                onError: (error) => {
                  setAuto(!next);
                  fail(error);
                },
              });
            }}
            style={{
              width: 51,
              height: 31,
              borderRadius: 16,
              backgroundColor: autoOn ? '#2A6F4D' : '#E4DED2',
              padding: 2,
              justifyContent: 'center',
            }}>
            <View
              style={{
                width: 27,
                height: 27,
                borderRadius: 14,
                backgroundColor: '#FFFFFF',
                alignSelf: autoOn ? 'flex-end' : 'flex-start',
                boxShadow: '0px 2px 4px rgba(0,0,0,0.2)',
              }}
            />
          </Pressable>
        </View>
        {rows.length > 0 ? <View style={{ height: 72 }} /> : null}
      </Screen>
      {rows.length > 0 ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: Math.max(layout.insets.bottom - 10, 14) + 74 + 10,
            alignItems: 'center',
            paddingHorizontal: layout.pad,
          }}>
          <GoldButton
            label={giveLabel}
            disabled={approveAll.isPending}
            onPress={() => approveAll.mutate(rows.map((row) => row.id), { onError: fail })}
            style={{ width: '100%', maxWidth: layout.device === 'tablet' ? 480 : undefined }}
          />
        </View>
      ) : null}
    </View>
  );
}
