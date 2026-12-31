import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';

import { sendCheer } from '@/api/endpoints/coins';
import { ApiError, messageFor } from '@/api/errors';
import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { useToast } from '@/components/ui/toast';
import { itemArt } from '@/features/today/lib/art';
import { usePeople } from '@/queries/use-day';
import { useCoinRequests, useSummary } from '@/queries/use-coins';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';
import { joinPhrase } from '@/features/today/lib/format';
import { objectWord, ownPhrase, selfWord, wordsFor } from '@/constants/profile-catalog';
import { firstWord } from '@/utils/name';

export function MomentSheet() {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const params = useLocalSearchParams<{ routine?: string }>();
  const routineId = Number(params.routine ?? 0);
  const { me, activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = wordsFor(activeChild?.pronouns, childName);
  const self = selfWord(activeChild?.pronouns, childName);
  const own = ownPhrase(activeChild?.pronouns, childName);
  const summary = useSummary(childId, 'day');
  const week = useSummary(childId, 'week');
  const people = usePeople(childId);
  const requests = useCoinRequests(childId, 'APPROVED');
  const routine =
    routineId > 0
      ? (summary.data?.routines.find((row) => row.routine_id === routineId && row.first_time_on_his_own) ??
        week.data?.routines.find((row) => row.routine_id === routineId && row.first_time_on_his_own))
      : undefined;
  const earned = requests.data?.requests.find((row) => row.routine_id === routine?.routine_id)?.earns;
  const family = (people.data?.people ?? []).filter((person) => person.name && person.user_id !== me?.user.id);
  const cheer = useMutation({
    mutationFn: (text: string) => sendCheer(childId, text),
  });
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today'));
  const art = itemArt(routine?.pic);
  const tell = () => {
    if (!routine || childId < 1) return;
    const text = childName
      ? `${childName} did ${routine.name} all by ${self}.`
      : `Did ${routine.name} all by ${self}.`;
    cheer.mutate(text, {
      onSuccess: () => {
        toast.show({ title: 'Sent to the family' });
        close();
      },
      onError: (error) => {
        toast.show({
          title: error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error'),
        });
      },
    });
  };

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(27,24,21,0.32)' }} />
      <View
        style={{
          width: '100%',
          maxWidth: layout.device === 'tablet' ? 540 : undefined,
          alignSelf: 'center',
          maxHeight: Math.min(640, layout.height - 60),
          backgroundColor: '#FFFFFF',
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          paddingBottom: Math.max(layout.insets.bottom, 20),
          boxShadow: '0px -20px 50px -20px rgba(48,32,16,0.35)',
        }}>
        <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: parent.color.border2, marginTop: 9, alignSelf: 'center' }} />
        <View style={{ paddingTop: 14, paddingHorizontal: 20 }}>
          {routine ? (
            <>
              <View style={{ height: 226, borderRadius: 24, overflow: 'hidden', backgroundColor: '#F4DFC2', alignItems: 'center', justifyContent: 'center' }}>
                {art.source ? <Image source={art.source} style={{ width: 140, height: 140 }} contentFit="contain" /> : null}
                <View
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: 12,
                    height: 28,
                    paddingHorizontal: 10,
                    borderRadius: 999,
                    backgroundColor: 'rgba(255,255,255,0.94)',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                  }}>
                  <Icon name="star-gold" size={14} color="#C98A1E" />
                  <Text style={{ ...geist('600'), fontSize: 12.5, color: parent.color.success }}>{`First time on ${own}`}</Text>
                </View>
              </View>
              <Text style={{ marginTop: 16, ...geist('600'), fontSize: 26, lineHeight: 31, letterSpacing: -0.6, color: parent.color.ink }}>
                {childName ? `${childName} did ${routine.name} ` : `Did ${routine.name} `}
                <Text style={{ ...geist('600'), fontSize: 26, lineHeight: 31 }}>{`all by ${self}`}</Text>
              </Text>
              <Text style={{ marginTop: 8, fontSize: 16, lineHeight: 24, color: parent.color.ink2 }}>
                {`This morning ${words.subject} did it with no help.`}
                {earned ? (
                  <>
                    {` ${words.subject === 'he' || words.subject === 'she' || words.subject === 'they' ? `${words.subject[0]?.toUpperCase()}${words.subject.slice(1)}` : childName || 'They'} got `}
                    <Text style={{ ...geist('600'), color: parent.color.goldInk }}>{`${earned} coins`}</Text>
                    .
                  </>
                ) : null}
              </Text>
              {family.length > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 }}>
                  <View style={{ flexDirection: 'row' }}>
                    {family.slice(0, 3).map((person, index) => (
                      <Avatar
                        key={person.user_id ?? index}
                        uri={mediaUrl(person.avatar_url)}
                        name={person.name ?? ''}
                        size={30}
                        style={{ marginLeft: index ? -16 : 0, borderWidth: 2, borderColor: '#FFFFFF' }}
                      />
                    ))}
                  </View>
                  <Text variant="t2" style={{ flex: 1 }}>
                    {`${joinPhrase(family.map((person) => firstWord(person.name) || person.name || '').filter(Boolean))} can send ${objectWord(activeChild?.pronouns, childName)} a cheer`}
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <Text style={{ marginTop: 12, fontSize: 16, lineHeight: 24, color: parent.color.ink2 }}>
              {childName ? `Nothing new to share for ${childName} yet.` : 'Nothing new to share yet.'}
            </Text>
          )}
          {routine ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tell the family"
              disabled={cheer.isPending}
              onPress={tell}
              style={{
                marginTop: 18,
                height: 56,
                borderRadius: 999,
                backgroundColor: parent.color.ink,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                opacity: cheer.isPending ? 0.6 : 1,
              }}>
              <Icon name="share" size={18} color="#FFFFFF" />
              <Text style={{ ...geist('600'), fontSize: 16, color: '#FFFFFF' }}>Tell the family</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}
