import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { parent, shadow } from '@/theme/tokens';

export function List({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        borderRadius: 22,
        overflow: 'hidden',
        ...shadow('e1'),
      }}>
      {children}
    </View>
  );
}

export function ListRow({
  title,
  detail,
  onPress,
  leading,
  trailing,
  last,
}: {
  title: string;
  detail?: string;
  onPress?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 60,
        paddingVertical: 10,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
        backgroundColor: pressed ? parent.color.surface2 : 'transparent',
      })}>
      {leading}
      <View style={{ flex: 1 }}>
        <Text variant="t1">{title}</Text>
        {detail ? <Text variant="t2">{detail}</Text> : null}
      </View>
      {trailing ?? (onPress ? <Icon name="chevron-right" size={18} color={parent.color.ink3} /> : null)}
    </Pressable>
  );
}
