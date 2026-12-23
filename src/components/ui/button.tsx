import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { parent, shadow } from '@/theme/tokens';

type ButtonVariant = 'primary' | 'secondary' | 'gold' | 'white' | 'red' | 'red-soft' | 'ghost';
const heights = { md: 56, sm: 44, xs: 36 } as const;

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  icon,
  iconEnd,
  hint,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: keyof typeof heights;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  iconEnd?: IconName;
  hint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const height = heights[size];
  const labelColor =
    variant === 'red-soft'
      ? parent.color.dangerInk
      : variant === 'primary' || variant === 'red'
        ? parent.color.onPrimary
        : parent.color.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 10,
          paddingHorizontal: size === 'md' ? 20 : size === 'sm' ? 18 : 14,
          opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
          alignSelf: size === 'md' ? 'stretch' : 'flex-start',
        },
        variant === 'primary' && { backgroundColor: parent.color.primary, ...shadow('btnPrimary') },
        variant === 'secondary' && {
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border2,
        },
        variant === 'white' && { backgroundColor: '#FFFFFF', ...shadow('e2') },
        variant === 'gold' && { backgroundColor: parent.color.gold, ...shadow('btnGold') },
        variant === 'red' && { backgroundColor: parent.color.danger },
        variant === 'red-soft' && { backgroundColor: parent.color.dangerSoft },
        variant === 'ghost' && { backgroundColor: 'transparent', height: size === 'md' ? 44 : height },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} color={labelColor} /> : null}
          <Text
            variant={size === 'md' ? 'button' : size === 'sm' ? 'buttonSm' : 'buttonXs'}
            style={{ color: labelColor, letterSpacing: -0.2 }}
            maxFontSizeMultiplier={1.2}>
            {label}
          </Text>
          {iconEnd ? <Icon name={iconEnd} size={18} color={labelColor} /> : null}
        </>
      )}
    </Pressable>
  );
}
