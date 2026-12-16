import { Pressable } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { parent } from '@/theme/tokens';

export function Check({
  checked,
  onChange,
  label,
  square,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  square?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      hitSlop={8}
      style={{
        width: 24,
        height: 24,
        borderRadius: square ? 8 : 12,
        borderWidth: 1.5,
        borderColor: checked ? parent.color.ink : parent.color.border2,
        backgroundColor: checked ? parent.color.ink : parent.color.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {checked ? <Icon name="tick" size={14} color="#FFFFFF" /> : null}
    </Pressable>
  );
}
