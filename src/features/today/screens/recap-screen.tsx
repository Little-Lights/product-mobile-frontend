import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import { Screen } from '@/components/ui/screen';
import { ErrorState, OfflineBanner } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { useProfileExit } from '@/features/profile/lib/return-home';
import { itemArt } from '@/features/today/lib/art';
import { longDate } from '@/features/today/lib/format';
import { useCachedDay, useDay } from '@/queries/use-day';
import { useCachedSummary, useFinishTreat, useSummary, useTreats } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { ownPhrase, selfWord } from '@/constants/profile-catalog';

const PAGE = '#F2EEF4';

export function RecapScreen() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = activeChild?.name?.trim() ?? '';
  const own = ownPhrase(activeChild?.pronouns, childName);
  const self = selfWord(activeChild?.pronouns, childName);
  const query = useSummary(childId, 'day');
  const cached = useCachedSummary(childId, 'day');
  const summary = query.data ?? (!online ? cached?.summary : undefined);
  const day = useDay(childId);
  const cachedDay = useCachedDay(childId);
  const plan = day.data ?? (!online ? cachedDay?.day : undefined);
  const treats = useTreats(childId, 'ASKED');
  const finish = useFinishTreat(childId);
  const [doneId, setDoneId] = useState<string | null>(null);
  const loading = childId > 0 && query.isPending && !summary;
  const failed = childId > 0 && query.isError && !summary;
  const first = summary?.routines.find((routine) => routine.first_time_on_his_own);
  const note = summary?.moments.find((moment) => moment.type === 'note' && moment.text);
  const asked = treats.data?.treats[0];
  const planned = Math.max(plan?.items.length ?? 0, summary?.totals.done ?? 0);
  const quiet = Boolean(summary) && (summary?.totals.done ?? 0) === 0 && !first && !note && !asked;
  const { exit } = useProfileExit(() => router.back());

  return (
    <Screen background={PAGE}>
      <TopBar title="Tonight's recap" onBack={exit} />
      {!online && summary ? (
        <View style={{ marginTop: 8 }}>
          <OfflineBanner savedAt={cached?.savedAt} onRetry={() => void query.refetch()} tone="saved" />
        </View>
      ) : null}
      {loading ? (
        <View style={{ marginTop: 16, gap: 12 }}>
          <View style={{ height: 18, width: '46%', borderRadius: 8, backgroundColor: '#E4DEE8' }} />
          <View style={{ height: 32, width: '80%', borderRadius: 10, backgroundColor: '#E4DEE8' }} />
          <View style={{ height: 72, borderRadius: 18, backgroundColor: '#E4DEE8' }} />
        </View>
      ) : null}
      {failed ? (
        <ErrorState
          title="Tonight's recap didn't load"
          body={online ? 'Check your internet and try again.' : "You're offline. Tonight's recap will show here once it has loaded on this phone."}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {quiet ? (
        <Text style={{ marginTop: 16, fontSize: 16, lineHeight: 24, color: parent.color.ink2 }}>
          {childName ? `Nothing on ${childName}'s day yet.` : 'Nothing on the day yet.'}
        </Text>
      ) : null}
      {summary && !quiet ? (
        <>
          <Text style={{ marginTop: 4, fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>{longDate(summary.start)}</Text>
          <Text accessibilityRole="header" style={{ marginTop: 2, ...geist('600'), fontSize: 29, lineHeight: 34, letterSpacing: -0.8, color: parent.color.ink }}>
            {summary.totals.on_his_own > 0 ? (
              <>
                {'A good day, '}
                <Text style={{ ...geist('600'), fontSize: 29, lineHeight: 34 }}>{`mostly ${own}`}</Text>
              </>
            ) : (
              'A good day'
            )}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            {(
              [
                [`${summary.totals.done} of ${planned}`, 'routines done'],
                [String(summary.totals.on_his_own), `by ${self}`],
                [`+${summary.coins_earned}`, 'coins today'],
              ] as const
            ).map(([value, label]) => (
              <View
                key={label}
                style={{
                  flex: 1,
                  padding: 12,
                  borderRadius: 18,
                  backgroundColor: parent.color.surface,
                  borderWidth: 1,
                  borderColor: parent.color.border,
                  ...shadow('e1'),
                }}>
                <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.6, color: parent.color.ink }}>{value}</Text>
                <Text variant="t2">{label}</Text>
              </View>
            ))}
          </View>
          {first || note?.text ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Moment of the day"
              disabled={!first}
              onPress={() => {
                if (first) router.push(`/moment?routine=${first.routine_id}` as Href);
              }}
              style={{
                marginTop: 12,
                padding: 10,
                borderRadius: 22,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                ...shadow('e1'),
              }}>
              <MomentArt pic={first?.pic} />
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('600'), fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: parent.color.success }}>
                  Moment of the day
                </Text>
                <Text style={{ marginTop: 2, ...geist('600'), fontSize: 15.5, lineHeight: 20, color: parent.color.ink }}>
                  {first ? `${first.name} with no help, for the first time` : note?.text}
                </Text>
              </View>
            </Pressable>
          ) : null}
          {note?.text && first ? (
            <View
              style={{
                marginTop: 12,
                padding: 14,
                borderRadius: 22,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                ...shadow('e1'),
              }}>
              <Text style={{ ...geist('600'), fontSize: 15.5, lineHeight: 21, color: parent.color.ink }}>{note.text}</Text>
            </View>
          ) : null}
          {asked?.reward ? (
            <View
              style={{
                marginTop: 12,
                paddingVertical: 12,
                paddingHorizontal: 14,
                borderRadius: 22,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                ...shadow('e1'),
              }}>
              <MomentArt pic={asked.reward.pic} size={40} />
              <Text style={{ flex: 1, ...geist('600'), fontSize: 15, color: parent.color.ink }}>{`${asked.reward.name} tonight`}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={doneId === asked.id ? 'Done' : 'Done'}
                disabled={finish.isPending || doneId === asked.id}
                onPress={() => {
                  finish.mutate(asked.id, {
                    onSuccess: () => setDoneId(asked.id),
                    onError: (error) => {
                      toast.show({
                        title: error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error'),
                      });
                    },
                  });
                }}
                style={{
                  height: 36,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  backgroundColor: parent.color.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('600'), fontSize: 13.5, color: '#FFFFFF' }}>{doneId === asked.id ? 'Done ✓' : 'Done'}</Text>
              </Pressable>
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function MomentArt({ pic, size = 70 }: { pic?: string | null; size?: number }) {
  const art = itemArt(pic);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size > 50 ? 16 : 12,
        backgroundColor: art.fill,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {art.source ? (
        <Image source={art.source} style={{ width: size * 0.8, height: size * 0.8 }} contentFit="contain" />
      ) : null}
    </View>
  );
}
