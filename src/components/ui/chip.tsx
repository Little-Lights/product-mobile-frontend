import { Pressable } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';

export function Chip({
  label,
  selected,
  onPress,
  faded,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  faded?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 40,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? parent.color.ink : parent.color.border2,
        backgroundColor: selected ? parent.color.ink : parent.color.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 15,
        opacity: faded ? 0.42 : pressed ? 0.85 : 1,
      })}>
      {selected ? <Icon name="tick" size={14} color="#FFFFFF" /> : null}
      <Text variant="chip" style={{ color: selected ? '#FFFFFF' : parent.color.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}
