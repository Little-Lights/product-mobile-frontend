import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { parent, shadow } from '@/theme/tokens';

export function IconButton({
  name,
  label,
  onPress,
  ghost,
  size = 44,
  iconSize = 22,
}: {
  name: IconName;
  label: string;
  onPress?: () => void;
  ghost?: boolean;
  size?: number;
  iconSize?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: ghost ? 'transparent' : parent.color.surface,
        borderWidth: ghost ? 0 : 1,
        borderColor: parent.color.border,
        opacity: pressed ? 0.85 : 1,
        ...(ghost ? null : shadow('e1')),
      })}>
      <Icon name={name} size={iconSize} color={parent.color.ink} />
    </Pressable>
  );
}

export function TopBar({
  title,
  onBack,
  right,
  rightLabel,
  onRight,
  close,
}: {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
  rightLabel?: string;
  onRight?: () => void;
  close?: boolean;
}) {
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {onBack ? (
        <IconButton name={close ? 'close-x' : 'back-chevron-left'} label={close ? 'Close' : 'Back'} onPress={onBack} />
      ) : (
        <View style={{ width: 44 }} />
      )}
      <Text variant="t1" style={{ flex: 1, textAlign: 'center', fontSize: 16 }} numberOfLines={1}>
        {title}
      </Text>
      {right ??
        (rightLabel ? (
          <Pressable accessibilityRole="button" onPress={onRight} hitSlop={8} style={{ minWidth: 44, alignItems: 'flex-end' }}>
            <Text variant="label" style={{ color: parent.color.ink }}>
              {rightLabel}
            </Text>
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        ))}
    </View>
  );
}

(TopBar as { llPinned?: boolean }).llPinned = true;
