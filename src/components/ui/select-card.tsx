import { Pressable, View } from 'react-native';

import { Check } from '@/components/ui/check';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';

export function SelectCard({
  title,
  detail,
  selected,
  onPress,
}: {
  title: string;
  detail?: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        padding: 14,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: selected ? parent.color.ink : parent.color.border2,
        backgroundColor: parent.color.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        opacity: pressed ? 0.9 : 1,
      })}>
      <View style={{ flex: 1 }}>
        <Text variant="t1">{title}</Text>
        {detail ? <Text variant="t2">{detail}</Text> : null}
      </View>
      <Check checked={!!selected} onChange={() => onPress?.()} label={title} />
    </Pressable>
  );
}
