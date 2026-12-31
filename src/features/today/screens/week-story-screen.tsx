import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import type { SummaryRoutine, WeekPlan } from '@/api/schemas';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, OfflineBanner } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { itemArt } from '@/features/today/lib/art';
import { DayDot, helpRank, type DotKind } from '@/features/today/components/coins-ui';
import { addIsoDays, stripLetter, weekStartIso } from '@/features/today/lib/format';
import { useCachedSummary, useMoveRoutine, useRoutines, useSummary } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { useWeek } from '@/queries/use-week';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { objectWord, ownPhrase, selfWord } from '@/constants/profile-catalog';
import { firstWord } from '@/utils/name';

function dotKind(iso: string, routineId: number, week: WeekPlan | undefined, daysLit: string[]): DotKind {
  const day = week?.days.find((entry) => entry.date === iso);
  const mark = day?.occurrences.find((row) => row.routine_id === routineId && row.state === 'DONE');
  if (mark?.help === 'HIMSELF') return 'full';
  if (mark?.help === 'LITTLE_HELP') return 'half';
  if (mark?.help === 'TOGETHER') return 'tog';
  if (daysLit.includes(iso)) return 'lit';
  return 'none';
}

export function WeekStoryScreen() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const own = ownPhrase(activeChild?.pronouns, childName);
  const self = selfWord(activeChild?.pronouns, childName);
  const object = objectWord(activeChild?.pronouns, childName);
  const query = useSummary(childId, 'week');
  const cached = useCachedSummary(childId, 'week');
  const summary = query.data ?? (!online ? cached?.summary : undefined);
  const start = summary?.start ?? weekStartIso();
  const week = useWeek(childId, start);
  const routines = useRoutines(childId);
  const move = useMoveRoutine(childId);
  const [hidden, setHidden] = useState(false);
  const [movedId, setMovedId] = useState<number | null>(null);
  const loading = childId > 0 && query.isPending && !summary;
  const failed = childId > 0 && query.isError && !summary;
  const rows = (summary?.routines ?? []).filter((routine) => routine.times_done > 0);
  const ranked = [...rows].sort((a, b) => b.on_his_own - a.on_his_own);
  const candidate = ranked.find((routine) => routine.on_his_own > 0) ?? null;
  const storedLevel = routines.data?.routines.find((routine) => routine.id === candidate?.routine_id)?.help_level;
  const rank = movedId === candidate?.routine_id ? 2 : helpRank(storedLevel);
  const showReady = Boolean(candidate) && !hidden && (rank < 2 || movedId === candidate?.routine_id);

  return (
    <Screen>
      <TopBar title="This week" onBack={() => router.back()} />
      {!online && summary ? (
        <View style={{ marginTop: 8 }}>
          <OfflineBanner savedAt={cached?.savedAt} onRetry={() => void query.refetch()} tone="saved" />
        </View>
      ) : null}
      {loading ? (
        <View style={{ marginTop: 16, gap: 12 }}>
          <View style={{ height: 28, width: '70%', borderRadius: 10, backgroundColor: '#EEE6DA' }} />
          <View style={{ height: 120, borderRadius: 22, backgroundColor: '#EEE6DA' }} />
          <View style={{ height: 88, borderRadius: 22, backgroundColor: '#EEE6DA' }} />
        </View>
      ) : null}
      {failed ? (
        <ErrorState
          title="This week didn't load"
          body={online ? 'Check your internet and try again.' : "You're offline. This week will show here once it has loaded on this phone."}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {summary && rows.length === 0 ? (
        <Text style={{ marginTop: 16, fontSize: 16, lineHeight: 24, color: parent.color.ink2 }}>
          {childName ? `Nothing on ${childName}'s week yet.` : 'Nothing on the week yet.'}
        </Text>
      ) : null}
      {summary && rows.length > 0 ? (
        <>
          <Text accessibilityRole="header" style={{ marginTop: 6, ...geist('600'), fontSize: 28, lineHeight: 33, letterSpacing: -0.8, color: parent.color.ink }}>
            {summary.more_on_his_own ? (
              <>
                {childName ? `${childName} is doing ` : 'Doing '}
                <Text style={{ ...geist('600'), fontSize: 28, lineHeight: 33, color: parent.color.ink }}>{`more on ${own}`}</Text>
              </>
            ) : (
              childName ? `${childName}'s week` : 'This week'
            )}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
            {(
              [
                ['full', `By ${self}`],
                ['half', 'A little help'],
                ['tog', 'Together'],
              ] as const
            ).map(([kind, label]) => (
              <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <DayDot kind={kind} size={14} />
                <Text style={{ fontSize: 13, color: parent.color.ink2 }}>{label}</Text>
              </View>
            ))}
          </View>
          <View
            style={{
              marginTop: 14,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              borderRadius: 22,
              ...shadow('e1'),
            }}>
            {rows.map((routine, index) => (
              <RoutineRow
                key={routine.routine_id}
                routine={routine}
                start={summary.start}
                week={week.data}
                first={index === 0}
              />
            ))}
          </View>
          {showReady && candidate ? (
            <View
              style={{
                marginTop: 12,
                padding: 14,
                borderRadius: 22,
                backgroundColor: '#EEF5EF',
                borderWidth: 1,
                borderColor: '#D5E7D9',
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    backgroundColor: '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Icon name="sparkle" size={20} color={parent.color.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink }}>Ready for pictures only?</Text>
                  <Text style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: '#476B55' }}>
                    {`Pip stops showing each step for ${candidate.name}`}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 14 }}>
                {(['Pip shows', 'Pictures', 'Checklist'] as const).map((label, index) => {
                  const on = index < rank || (index === 1 && rank < 2);
                  const dashed = index === 1 && rank < 2;
                  return (
                    <View key={label} style={{ flex: 1 }}>
                      {dashed ? (
                        <View style={{ height: 6, borderRadius: 3, flexDirection: 'row', gap: 4, overflow: 'hidden' }}>
                          {Array.from({ length: 8 }, (_, mark) => (
                            <View key={mark} style={{ width: 6, height: 6, borderRadius: 2, backgroundColor: parent.color.success }} />
                          ))}
                        </View>
                      ) : (
                        <View style={{ height: 6, borderRadius: 3, backgroundColor: on ? parent.color.success : '#D5E7D9' }} />
                      )}
                      <Text
                        style={{
                          marginTop: 5,
                          fontSize: 12,
                          color: on ? parent.color.success : parent.color.ink3,
                          ...(on ? geist('600') : geist('400')),
                        }}>
                        {label}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <Button label="Not yet" variant="secondary" size="sm" onPress={() => setHidden(true)} style={{ flex: 1, alignSelf: 'stretch' }} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={movedId === candidate.routine_id ? 'Moved up' : `Move ${object} up`}
                  disabled={move.isPending || movedId === candidate.routine_id}
                  onPress={() => {
                    const id = candidate.routine_id;
                    move.mutate(id, {
                      onSuccess: () => setMovedId(id),
                      onError: (error) => {
                        toast.show({
                          title: error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error'),
                        });
                      },
                    });
                  }}
                  style={{
                    flex: 1.3,
                    height: 44,
                    borderRadius: 999,
                    backgroundColor: movedId === candidate.routine_id ? parent.color.ink2 : parent.color.success,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ ...geist('600'), fontSize: 15, color: '#FFFFFF' }}>
                    {movedId === candidate.routine_id ? 'Moved up' : `Move ${object} up`}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function RoutineRow({
  routine,
  start,
  week,
  first,
}: {
  routine: SummaryRoutine;
  start: string;
  week: WeekPlan | undefined;
  first: boolean;
}) {
  const art = itemArt(routine.pic);
  const days = Array.from({ length: 5 }, (_, index) => addIsoDays(start, index));
  return (
    <View style={{ padding: 14, borderTopWidth: first ? 0 : 1, borderTopColor: parent.color.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 14,
            backgroundColor: art.fill,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {art.source ? <Image source={art.source} style={{ width: 34, height: 34 }} contentFit="contain" /> : null}
        </View>
        <Text style={{ flex: 1, ...geist('600'), fontSize: 16, color: parent.color.ink }}>{routine.name}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, paddingLeft: 2 }}>
        {days.map((iso) => (
          <View key={iso} style={{ alignItems: 'center', gap: 4 }}>
            <DayDot kind={dotKind(iso, routine.routine_id, week, routine.days_lit)} />
            <Text style={{ fontSize: 11.5, color: parent.color.ink3 }}>{stripLetter(iso)}</Text>
          </View>
        ))}
      </View>
      <Text style={{ marginTop: 10, fontSize: 15, lineHeight: 22, color: parent.color.ink }}>
        {routine.on_his_own > 0 ? (
          <>
            {`${routine.name} with no help on `}
            <Text style={geist('600')}>{`${routine.on_his_own} of ${routine.times_done} days`}</Text>
            .
          </>
        ) : (
          `${routine.name} still needs you. That's normal.`
        )}
      </Text>
    </View>
  );
}
