import { Fragment } from 'react';
import { TextInput, View } from 'react-native';

import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';

export function OtpInput({
  value,
  onChange,
  error,
  onComplete,
  row = false,
  editable = true,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: boolean;
  onComplete?: (code: string) => void;
  /** Flat row used by the wrong, expired, and new-code states. Grouped keeps the centre dash. */
  row?: boolean;
  editable?: boolean;
}) {
  const cells = Array.from({ length: 6 }, (_, index) => value[index] ?? '');
  const box = row ? 58 : 62;
  return (
    <View>
      <TextInput
        value={value}
        editable={editable}
        onChangeText={(next) => {
          const digits = next.replace(/\D/g, '').slice(0, 6);
          onChange(digits);
          if (digits.length === 6) onComplete?.(digits);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        maxLength={6}
        style={{ position: 'absolute', opacity: 0, height: box, width: '100%' }}
        accessibilityLabel="6-digit code"
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} pointerEvents="none">
        {cells.map((cell, index) => {
          const active = !error && value.length < 6 && index === value.length;
          const borderWidth = row ? (error || active ? 2 : 1.5) : error || active ? 1.5 : 1;
          return (
            <Fragment key={index}>
              {!row && index === 3 ? (
                <View style={{ width: 10, alignItems: 'center', justifyContent: 'center' }}>
                  <View
                    style={{
                      width: 8,
                      height: 2,
                      borderRadius: 1,
                      backgroundColor: parent.color.border2,
                    }}
                  />
                </View>
              ) : null}
              <View
                style={{
                  flex: 1,
                  height: box,
                  borderRadius: 14,
                  backgroundColor: !row && error ? '#FEF5F3' : parent.color.surface,
                  borderWidth,
                  borderColor: error ? (row ? '#C8432B' : parent.color.danger) : active ? parent.color.ink : parent.color.border2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text
                  variant="otp"
                  style={{
                    color: !row && error ? parent.color.dangerInk : parent.color.ink,
                    letterSpacing: -0.5,
                    fontSize: row ? 26 : 27,
                  }}>
                  {cell}
                </Text>
              </View>
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}
