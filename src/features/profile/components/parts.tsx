import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Toggle } from '@/features/family/components/parts';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

export function SectionLabel({ children }: { children: string }) {
  return (
    <Text
      style={{
        marginTop: 22,
        marginBottom: 8,
        ...geist('600'),
        fontSize: 12,
        letterSpacing: 1.1,
        color: parent.color.ink3,
        textTransform: 'uppercase',
      }}>
      {children}
    </Text>
  );
}

export function ToggleRow({
  title,
  detail,
  on,
  onPress,
  last,
  disabled,
}: {
  title: string;
  detail?: string;
  on: boolean;
  onPress: () => void;
  last?: boolean;
  disabled?: boolean;
}) {
  return (
    <View
      style={{
        minHeight: 60,
        paddingVertical: 12,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
        opacity: disabled ? 0.5 : 1,
      }}>
      <View style={{ flex: 1 }}>
        <Text variant="t1">{title}</Text>
        {detail ? <Text variant="t2">{detail}</Text> : null}
      </View>
      <Toggle on={on} onPress={disabled ? () => undefined : onPress} label={title} />
    </View>
  );
}

export function InfoRow({
  title,
  detail,
  value,
  onPress,
  last,
  danger,
  leading,
}: {
  title: string;
  detail?: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
  danger?: boolean;
  leading?: ReactNode;
}) {
  const label = [title, value, detail].filter(Boolean).join('. ');
  const body = (
    <>
      {leading}
      <View style={{ flex: 1 }}>
        <Text variant="t1" style={danger ? { color: parent.color.dangerInk } : undefined}>
          {title}
        </Text>
        {detail ? <Text variant="t2">{detail}</Text> : null}
      </View>
      {value ? (
        <Text style={{ ...geist('500'), fontSize: 15, color: parent.color.ink2 }}>{value}</Text>
      ) : null}
      {onPress ? <Icon name="chevron-right" size={18} color={parent.color.ink3} /> : null}
    </>
  );
  const rowStyle = {
    minHeight: 60,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    borderBottomWidth: last ? 0 : 1,
    borderBottomColor: parent.color.border,
  };
  if (!onPress) {
    return (
      <View accessibilityRole="text" accessibilityLabel={label} style={rowStyle}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        ...rowStyle,
        backgroundColor: pressed ? parent.color.surface2 : 'transparent',
      })}>
      {body}
    </Pressable>
  );
}
