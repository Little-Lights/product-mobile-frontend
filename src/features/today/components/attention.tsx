import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { Icon } from '@/components/ui/icon';
import { ownPhrase } from '@/constants/profile-catalog';
import { useCoinRequests, useSummary } from '@/queries/use-coins';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

function Row({ title, detail, href }: { title: string; detail: string; href: Href }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={() => router.push(href)}
      style={({ pressed }) => ({
        marginTop: 12,
        minHeight: 72,
        borderRadius: 22,
        backgroundColor: pressed ? parent.color.surface2 : parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        ...shadow('e1'),
      })}>
      <View style={{ flex: 1 }}>
        <Text style={{ ...geist('600'), fontSize: 16, letterSpacing: -0.3, color: parent.color.ink }}>{title}</Text>
        <Text variant="t2" style={{ marginTop: 2 }}>
          {detail}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color={parent.color.ink3} />
    </Pressable>
  );
}

export function AttentionCards({ childId, childName }: { childId: number; childName: string }) {
  const { activeChild } = useSession();
  const own = ownPhrase(activeChild?.pronouns, childName);
  const requests = useCoinRequests(childId, 'PENDING');
  const week = useSummary(childId, 'week');
  const day = useSummary(childId, 'day');
  const pending = requests.data?.requests ?? [];
  const first = day.data?.routines.find((routine) => routine.first_time_on_his_own);
  const showWeek = Boolean(week.data?.more_on_his_own);
  const showRecap = (day.data?.totals.done ?? 0) > 0;
  if (childId < 1 || (pending.length === 0 && !first && !showWeek && !showRecap)) return null;
  const things = pending.length === 1 ? '1 thing to check' : `${pending.length} things to check`;
  const recapDetail =
    (day.data?.totals.on_his_own ?? 0) > 0 ? `A good day, mostly ${own}` : `${day.data?.totals.done ?? 0} done`;
  return (
    <View>
      {pending.length > 0 ? <Row title="Waiting for you" detail={things} href={'/(tabs)/today/waiting' as Href} /> : null}
      {first ? (
        <Row
          title={`First time on ${own}`}
          detail={first.name}
          href={`/moment?routine=${first.routine_id}` as Href}
        />
      ) : null}
      {showWeek ? (
        <Row
          title="This week"
          detail={childName ? `${childName} is doing more on ${own}` : `Doing more on ${own}`}
          href={'/(tabs)/today/story' as Href}
        />
      ) : null}
      {showRecap ? <Row title="Tonight's recap" detail={recapDetail} href={'/(tabs)/today/recap' as Href} /> : null}
    </View>
  );
}
