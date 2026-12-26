import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/top-bar';
import { Text } from '@/theme/text';
import { fontFamily, geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { clock } from '@/features/child/lib/format';

function Backspace() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M8.2 5.5h11.2a1.6 1.6 0 0 1 1.6 1.6v9.8a1.6 1.6 0 0 1-1.6 1.6H8.2L2.6 12l5.6-6.5z"
        fill="none"
        stroke={parent.color.ink}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path d="M13 9.2l4.2 5.6M17.2 9.2L13 14.8" stroke={parent.color.ink} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function PinScreen({
  title,
  body,
  digits,
  onDigits,
  error,
  lockSeconds,
  showForgot,
  onForgot,
  onClose,
  busy,
  shakeKey,
}: {
  title: string;
  body: string;
  digits: string;
  onDigits: (next: string) => void;
  error?: string;
  lockSeconds?: number;
  showForgot?: boolean;
  onForgot?: () => void;
  onClose: () => void;
  busy?: boolean;
  shakeKey: number;
}) {
  const layout = useLayout();
  const locked = (lockSeconds ?? 0) > 0;
  const [shift] = useState(() => new Animated.Value(0));
  const board = Math.min(layout.width - layout.pad * 2, layout.device === 'tablet' ? 360 : 320);
  const key = Math.max(64, Math.floor((board - 32) / 3));

  useEffect(() => {
    if (!shakeKey) return;
    shift.setValue(0);
    Animated.sequence([
      Animated.timing(shift, { toValue: -10, duration: 40, useNativeDriver: true }),
      Animated.timing(shift, { toValue: 10, duration: 40, useNativeDriver: true }),
      Animated.timing(shift, { toValue: -8, duration: 40, useNativeDriver: true }),
      Animated.timing(shift, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  }, [shakeKey, shift]);

  function press(digit: string) {
    if (busy || locked || digits.length >= 4) return;
    onDigits(`${digits}${digit}`);
  }

  function erase() {
    if (busy || locked || digits.length === 0) return;
    onDigits(digits.slice(0, -1));
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 7 }}>
      <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: layout.pad, flex: 1 }}>
        <View style={{ height: 56, flexDirection: 'row', alignItems: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={onClose} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', paddingTop: layout.size === 'compact' ? 4 : 12 }}>
          <Image
            source={require('../../../../assets/images/profile/v12-screens-ico-key.png')}
            style={{ width: 54, height: 54 }}
            contentFit="contain"
          />
          <Text
            accessibilityRole="header"
            style={{
              marginTop: 16,
              textAlign: 'center',
              ...geist('600'),
              fontSize: 26,
              lineHeight: 32,
              letterSpacing: -0.8,
              color: parent.color.ink,
            }}>
            {title}
          </Text>
          <Text
            style={{
              marginTop: 8,
              textAlign: 'center',
              fontFamily: fontFamily.geist400,
              fontSize: 16,
              lineHeight: 23,
              letterSpacing: -0.1,
              color: parent.color.ink2,
              paddingHorizontal: 8,
            }}>
            {body}
          </Text>
          <Animated.View style={{ transform: [{ translateX: shift }], marginTop: 22, alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {[0, 1, 2, 3].map((index) => {
                const filled = index < digits.length;
                return (
                  <View
                    key={index}
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 7,
                      backgroundColor: filled ? parent.color.ink : 'transparent',
                      borderWidth: filled ? 0 : 1.5,
                      borderColor: parent.color.border2,
                    }}
                  />
                );
              })}
            </View>
            {locked ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, paddingHorizontal: 12 }}>
                <Icon name="clock-time-gold" size={16} color="#8A5A00" />
                <Text style={{ ...geist('600'), fontSize: 14, lineHeight: 20, color: parent.color.goldInk, textAlign: 'center' }}>
                  {`5 wrong tries. You can try again in ${clock(lockSeconds ?? 0)}`}
                </Text>
              </View>
            ) : error ? (
              <Text
                style={{
                  marginTop: 14,
                  textAlign: 'center',
                  ...geist('600'),
                  fontSize: 15,
                  lineHeight: 20,
                  color: parent.color.dangerInk,
                }}>
                {error}
              </Text>
            ) : (
              <View style={{ height: 20 }} />
            )}
            {showForgot ? (
              <Pressable accessibilityRole="button" onPress={onForgot} hitSlop={8} style={{ marginTop: 8, minHeight: 32, justifyContent: 'center' }}>
                <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Forgot PIN?</Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </View>
        <View
          pointerEvents={locked || busy ? 'none' : 'auto'}
          style={{
            width: key * 3 + 32,
            alignSelf: 'center',
            opacity: locked ? 0.4 : 1,
            paddingBottom: Math.max(layout.insets.bottom, 12) + 8,
            gap: 14,
          }}>
          {[0, 1, 2].map((row) => (
            <View key={row} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {keys.slice(row * 3, row * 3 + 3).map((digit) => (
                <Key key={digit} label={digit} size={key} onPress={() => press(digit)} />
              ))}
            </View>
          ))}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ width: key, height: key }} />
            <Key label="0" size={key} onPress={() => press('0')} />
            <Key label="Delete" size={key} onPress={erase} icon />
          </View>
        </View>
      </View>
    </View>
  );
}

function Key({ label, size, onPress, icon }: { label: string; size: number; onPress: () => void; icon?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
        ...shadow('e1'),
      })}>
      {icon ? <Backspace /> : <Text style={{ ...geist('400'), fontSize: 28, color: parent.color.ink }}>{label}</Text>}
    </Pressable>
  );
}
