import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { Icon } from '@/components/ui/icon';
import {
  observationForPeriod,
  useObservations,
} from '@/features/care/observations-store';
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

export function ObservationCards({ childName }: { childName: string }) {
  const observations = useObservations();
  const daily = observationForPeriod(observations.data, 'daily');
  const weekly = observationForPeriod(observations.data, 'weekly');
  const who = childName || 'your child';
  return (
    <View>
      <Row
        title="Daily observation"
        detail={daily ? `${daily.mood} · ${daily.sleep}` : `Log how ${who} is doing today`}
        href={'/(tabs)/today/observations?kind=daily' as Href}
      />
      <Row
        title="Weekly observation"
        detail={weekly ? `${weekly.mood} · ${weekly.behaviour}` : `Log this week's progress for ${who}`}
        href={'/(tabs)/today/observations?kind=weekly' as Href}
      />
    </View>
  );
}
