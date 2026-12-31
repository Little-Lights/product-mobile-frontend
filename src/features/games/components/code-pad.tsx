import { Pressable, View } from 'react-native';
import type { ReactNode } from 'react';
import Svg, { Path } from 'react-native-svg';

import { IconButton } from '@/components/ui/top-bar';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

/** Top row: round back or close button, optional centred title, optional "Step 1 of 2". */
export function LockNav({
  onBack,
  close,
  title,
  step,
}: {
  onBack: () => void;
  close?: boolean;
  title?: string;
  step?: string;
}) {
  return (
    <View style={{ height: 56, marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <IconButton name={close ? 'close-x' : 'back-chevron-left'} label={close ? 'Close' : 'Back'} onPress={onBack} size={40} iconSize={18} />
      {title ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }}>
          <Text style={{ ...geist('700'), fontSize: 17, letterSpacing: -0.3, color: parent.color.ink }}>{title}</Text>
        </View>
      ) : null}
      {step ? (
        <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink3, paddingRight: 4 }}>{step}</Text>
      ) : (
        <View style={{ width: 40 }} />
      )}
    </View>
  );
}

/** Four boxes with a dot for each typed digit. */
export function CodeBoxes({ length, value }: { length: number; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14 }} accessibilityLabel={`${value.length} of ${length} digits entered`}>
      {Array.from({ length }, (_, i) => {
        const filled = i < value.length;
        const active = i === value.length;
        return (
          <View
            key={i}
            style={{
              width: 60,
              height: 68,
              borderRadius: 18,
              backgroundColor: parent.color.surface,
              borderWidth: 1.5,
              borderColor: filled ? '#CFC6B6' : active ? '#D9A441' : '#DDD5C7',
              alignItems: 'center',
              justifyContent: 'center',
              ...(active ? { boxShadow: '0 0 0 3px #FEF3D7' } : shadow('e1')),
            }}>
            {filled ? <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: parent.color.ink }} /> : null}
          </View>
        );
      })}
    </View>
  );
}

/** Six boxes that show the digits of the emailed code. */
export function DigitBoxes({ length, value }: { length: number; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }} accessibilityLabel={`${value.length} of ${length} digits entered`}>
      {Array.from({ length }, (_, i) => {
        const filled = i < value.length;
        const active = i === value.length;
        return (
          <View
            key={i}
            style={{
              width: 51,
              height: 66,
              borderRadius: 16,
              backgroundColor: active ? '#FFFEFA' : parent.color.surface,
              borderWidth: active ? 2 : 1.5,
              borderColor: active ? '#B8862B' : filled ? '#CFC6B6' : '#DDD5C7',
              alignItems: 'center',
              justifyContent: 'center',
              ...(active ? { boxShadow: '0 0 0 3px #FEF3D7' } : shadow('e1')),
            }}>
            {filled ? (
              <Text style={{ ...geist('600'), fontSize: 30, color: parent.color.ink }}>{value[i]}</Text>
            ) : active ? (
              <View style={{ width: 2, height: 28, borderRadius: 1, backgroundColor: parent.color.ink2 }} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function DeleteGlyph() {
  return (
    <Svg width={30} height={30} viewBox="0 0 32 32" fill="none">
      <Path
        d="M11.2 7.5 H26 a2.5 2.5 0 0 1 2.5 2.5 V22 a2.5 2.5 0 0 1 -2.5 2.5 H11.2 L3.8 16 Z"
        stroke={parent.color.ink}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      <Path d="M15 12.5 L21.5 19.5 M21.5 12.5 L15 19.5" stroke={parent.color.ink} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

/** Number pad: 1-9, then empty, 0, delete. */
export function NumberPad({
  onDigit,
  onDelete,
  disabled,
}: {
  onDigit: (digit: string) => void;
  onDelete: () => void;
  disabled?: boolean;
}) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 26, rowGap: 14, width: 76 * 3 + 26 * 2, alignSelf: 'center' }}>
      {keys.map((key, i) => {
        if (key === '') return <View key={`blank-${i}`} style={{ width: 76, height: 76 }} />;
        const isDelete = key === 'del';
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={isDelete ? 'Delete' : key}
            disabled={disabled}
            onPress={() => (isDelete ? onDelete() : onDigit(key))}
            style={({ pressed }) => ({
              width: 76,
              height: 76,
              borderRadius: 38,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isDelete ? 'transparent' : disabled ? '#F1EDE5' : pressed ? parent.color.surface2 : parent.color.surface,
              borderWidth: isDelete ? 0 : 1,
              borderColor: parent.color.border,
              ...(isDelete || disabled ? null : shadow('e1')),
            })}>
            {isDelete ? (
              <DeleteGlyph />
            ) : (
              <Text style={{ ...geist('500'), fontSize: 30, color: disabled ? parent.color.ink2 : parent.color.ink }}>{key}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Dark button with the design's 18px corners. */
export function DarkButton({
  label,
  onPress,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 56,
        borderRadius: 18,
        backgroundColor: '#2A211B',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
        ...shadow('btnPrimary'),
      })}>
      {icon}
      <Text style={{ ...geist('700'), fontSize: 16.5, letterSpacing: -0.2, color: '#FFFFFF' }}>{label}</Text>
    </Pressable>
  );
}
