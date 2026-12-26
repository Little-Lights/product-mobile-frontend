import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { coinArt } from '@/features/today/lib/art';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { geist, shadow } from '@/theme/tokens';

export function CoinMark({ size = 22 }: { size?: number }) {
  return <Image source={coinArt} style={{ width: size, height: size }} contentFit="contain" />;
}

export function GoldButton({
  label,
  accessibilityLabel,
  onPress,
  disabled,
  height = 56,
  fontSize = 16,
  coin = 22,
  style,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress?: () => void;
  disabled?: boolean;
  height?: number;
  fontSize?: number;
  coin?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.88 : 1, borderRadius: height / 2 }, style]}>
      <LinearGradient
        colors={['#FFE6A8', '#F6C866', '#EBB24C']}
        start={{ x: 0.35, y: 0 }}
        end={{ x: 0.7, y: 1 }}
        style={{
          height,
          borderRadius: height / 2,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingHorizontal: 14,
          ...shadow('btnGold'),
        }}>
        <CoinMark size={coin} />
        <Text style={{ ...geist('600'), fontSize, letterSpacing: -0.2, color: '#3A2706' }}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export type DotKind = 'full' | 'half' | 'tog' | 'lit' | 'none';

export function DayDot({ kind, size = 34 }: { kind: DotKind; size?: number }) {
  const star = kind === 'full' ? Math.round(size * 0.42) : 0;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: kind === 'tog' || kind === 'lit' ? '#F3EADC' : 'transparent',
        borderWidth: kind === 'tog' || kind === 'none' ? 1.5 : 0,
        borderColor: kind === 'none' ? '#D6CEC0' : '#E2D6C2',
        borderStyle: kind === 'none' ? 'dashed' : 'solid',
      }}>
      {kind === 'full' || kind === 'half' ? (
        <LinearGradient
          colors={kind === 'half' ? ['#F6C866', '#F3EADC'] : ['#FFE6A8', '#F2B33D']}
          start={kind === 'half' ? { x: 0, y: 0 } : { x: 0.35, y: 0.3 }}
          end={kind === 'half' ? { x: 1, y: 0 } : { x: 0.7, y: 1 }}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
        />
      ) : null}
      {kind === 'full' ? <Icon name="star-gold" size={star} color="#FFFFFF" /> : null}
    </View>
  );
}

export function helpRank(value: string | null | undefined): number {
  if (value === '2' || value === 'PICTURES') return 2;
  if (value === '3' || value === 'CHECKLIST') return 3;
  return 1;
}
