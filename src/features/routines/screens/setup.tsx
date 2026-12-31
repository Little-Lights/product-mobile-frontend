import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';

import { patchRoutine } from '@/api/endpoints/routine';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, MissingState, OfflineBanner, SkeletonRows } from '@/components/ui/states';
import { IconButton, TopBar } from '@/components/ui/top-bar';
import { itemArt, stepArt } from '@/features/today/lib/art';
import { HELP, explain, helpId, type HelpId } from '@/features/routines/lib/shared';
import { useRoutine } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { selfWord } from '@/constants/profile-catalog';
import { firstWord } from '@/utils/name';

export function RoutineSetup({ routineId }: { routineId: number }) {
  const router = useRouter();
  const online = useOnline();
  const queryClient = useQueryClient();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const routine = useRoutine(routineId);
  const data = routine.data;
  const [draft, setDraft] = useState<{ help: HelpId; coins: number; bonus: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const help = draft?.help ?? helpId(data?.help_level);
  const coins = draft?.coins ?? data?.coins ?? 3;
  const bonus = draft?.bonus ?? data?.bonus ?? 0;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today/routines' as Href));

  function edit(next: Partial<{ help: HelpId; coins: number; bonus: number }>) {
    setDraft({ help, coins, bonus, ...next });
  }

  async function save() {
    if (!data || busy) return;
    setBusy(true);
    setError('');
    try {
      const updated = await patchRoutine(routineId, { help_level: help, coins, bonus });
      queryClient.setQueryData(keys.routine(routineId), updated);
      void queryClient.invalidateQueries({ queryKey: keys.routines(childId) });
      router.replace('/(tabs)/today/routines' as Href);
    } catch (caught) {
      setError(explain(caught));
      setBusy(false);
    }
  }

  return (
    <Screen>
      <TopBar title={data?.name ?? 'Routine'} onBack={back} rightLabel="Save" onRight={() => void save()} />
      {routineId < 1 ? <MissingState title="This routine is missing" body="Open the routine from Today." /> : null}
      {!online && data ? (
        <OfflineBanner onRetry={() => void routine.refetch()} tone="saved" />
      ) : null}
      {routine.isPending && !data ? (
        <View style={{ marginTop: 12 }}>
          <SkeletonRows rows={4} />
        </View>
      ) : null}
      {routine.isError && !data ? (
        <ErrorState
          title="This routine didn't load"
          body={online ? 'Check your internet and try again.' : "You're offline. This routine will show here once it has loaded on this phone."}
          onRetry={() => void routine.refetch()}
        />
      ) : null}
      {data ? (
        <>
          <Overline first>Steps</Overline>
          <View
            style={{
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              borderRadius: 24,
              paddingHorizontal: 2,
              ...shadow('e2'),
            }}>
            {data.steps.map((step, index) => {
              const photo = mediaUrl(step.photo_url);
              const art = itemArt(step.pic || data.pic);
              const local = stepArt(step.pic);
              return (
                <Pressable
                  key={step.id}
                  accessibilityRole="button"
                  accessibilityLabel={step.text}
                  onPress={() => router.push(`/(tabs)/today/routine/${routineId}/step/${index}` as Href)}
                  style={{
                    minHeight: 58,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    borderTopWidth: index === 0 ? 0 : 1,
                    borderTopColor: parent.color.border,
                  }}>
                  {photo || local ? (
                    <Image source={photo ? { uri: photo } : local} style={{ width: 44, height: 44, borderRadius: 12 }} contentFit="cover" />
                  ) : (
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        backgroundColor: art.fill,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      {art.source ? <Image source={art.source} style={{ width: 40, height: 40 }} contentFit="contain" /> : null}
                    </View>
                  )}
                  <Text numberOfLines={2} style={{ flex: 1, ...geist('500'), fontSize: 15, color: parent.color.ink }}>
                    {step.text}
                  </Text>
                </Pressable>
              );
            })}
            {data.steps.length < 30 ? (
              <View
                style={{
                  minHeight: 58,
                  alignItems: 'flex-start',
                  justifyContent: 'center',
                  paddingHorizontal: 12,
                  borderTopWidth: data.steps.length ? 1 : 0,
                  borderTopColor: parent.color.border,
                }}>
                <IconButton
                  name="plus"
                  label="Add a step"
                  onPress={() => router.push(`/(tabs)/today/routine/${routineId}/step/${data.steps.length}` as Href)}
                />
              </View>
            ) : null}
          </View>

          <Overline>How much help</Overline>
          {HELP.map((option) => {
            const on = help === option.id;
            const ready = option.id === 'pictures' && help === 'every';
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => edit({ help: option.id })}
                style={{
                  marginTop: 7,
                  borderRadius: 16,
                  backgroundColor: parent.color.surface,
                  borderWidth: on ? 1.5 : 1,
                  borderColor: on ? parent.color.ink : parent.color.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 11,
                  paddingHorizontal: 14,
                }}>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    borderWidth: on ? 0 : 1.5,
                    borderColor: parent.color.border2,
                    backgroundColor: on ? parent.color.ink : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' }} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{option.title}</Text>
                  <Text style={{ ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3, marginTop: 2 }}>{option.detail}</Text>
                </View>
                {ready ? (
                  <View style={{ height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: '#E2F0E7', justifyContent: 'center' }}>
                    <Text style={{ ...geist('600'), fontSize: 12, color: '#2A6F4D' }}>Ready?</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}

          <Overline>Coins</Overline>
          <View
            style={{
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              borderRadius: 24,
              paddingHorizontal: 2,
              ...shadow('e2'),
            }}>
            <Stepper
              label="For doing it"
              value={String(coins)}
              onMinus={() => edit({ coins: Math.max(0, coins - 1) })}
              onPlus={() => edit({ coins: Math.min(100, coins + 1) })}
            />
            <Stepper
              label={`Extra if they do it by ${selfWord(activeChild?.pronouns, firstWord(activeChild?.name) || '')}`}
              value={`+${bonus}`}
              border
              onMinus={() => edit({ bonus: Math.max(0, bonus - 1) })}
              onPlus={() => edit({ bonus: Math.min(10, bonus + 1) })}
            />
          </View>
          {error ? (
            <Text style={{ marginTop: 12, ...geist('500'), fontSize: 13, color: parent.color.dangerInk }}>{error}</Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function Overline({ children, first }: { children: string; first?: boolean }) {
  return (
    <Text
      style={{
        marginTop: first ? 8 : 18,
        marginBottom: 8,
        marginHorizontal: 2,
        ...geist('600'),
        fontSize: 11.5,
        lineHeight: 16,
        letterSpacing: 0.9,
        color: parent.color.ink3,
        textTransform: 'uppercase',
      }}>
      {children}
    </Text>
  );
}

function Stepper({
  label,
  value,
  onMinus,
  onPlus,
  border,
}: {
  label: string;
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  border?: boolean;
}) {
  return (
    <View
      style={{
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 14,
        borderTopWidth: border ? 1 : 0,
        borderTopColor: parent.color.border,
      }}>
      <Text style={{ flex: 1, ...geist('500'), fontSize: 15, color: parent.color.ink }}>{label}</Text>
      <View
        style={{
          height: 40,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: parent.color.border2,
          backgroundColor: parent.color.surface,
          flexDirection: 'row',
          alignItems: 'center',
          overflow: 'hidden',
        }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Less ${label}`} onPress={onMinus} style={stepHit}>
          <Text style={{ ...geist('600'), fontSize: 18, color: parent.color.ink }}>{'\u2212'}</Text>
        </Pressable>
        <Text style={{ minWidth: 44, textAlign: 'center', ...geist('600'), fontSize: 16, color: parent.color.ink }}>{value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`More ${label}`} onPress={onPlus} style={stepHit}>
          <Icon name="plus" size={16} color={parent.color.ink} />
        </Pressable>
      </View>
    </View>
  );
}

const stepHit = { width: 40, height: 40, alignItems: 'center' as const, justifyContent: 'center' as const };
