import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';

import { Quantity } from './quantity';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

/** Child-size answer tile: big Geist letters or numbers, gold highlight, never tiny type. */
export function LargeTile({
  label,
  quantity,
  art,
  highlight = false,
  dim = false,
  disabled = false,
  fontSize = 32,
  minSize = 72,
  onPress,
  children,
}: {
  label: string;
  quantity?: number;
  art?: ImageSource;
  highlight?: boolean;
  dim?: boolean;
  disabled?: boolean;
  fontSize?: number;
  minSize?: number;
  onPress: () => void;
  children?: ReactNode;
}) {
  const size = Math.max(28, Math.min(36, fontSize));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{
        minWidth: quantity != null ? 110 : Math.max(68, minSize),
        minHeight: Math.max(68, minSize),
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 20,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: highlight ? 3 : 1,
        borderColor: highlight ? '#E2A23B' : parent.color.border,
        opacity: dim ? 0.55 : 1,
        ...shadow('e1'),
      }}>
      {art ? <Image source={art} style={{ width: 56, height: 56 }} contentFit="contain" /> : null}
      {quantity != null ? <Quantity value={quantity} /> : null}
      {children ?? (
        <Text style={{ ...geist('700'), fontSize: size, color: parent.color.ink, marginTop: art ? 4 : 0 }}>{label}</Text>
      )}
    </Pressable>
  );
}

export function LargeTileRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>{children}</View>;
}
