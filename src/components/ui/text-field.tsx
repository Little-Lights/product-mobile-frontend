import { useState } from 'react';
import { Platform, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  error,
  multiline,
  autoFocus,
  keyboardType,
  returnKeyType,
  onSubmit,
  textContentType,
  autoComplete,
  autoCapitalize,
  inputRef,
  left,
  right,
  maxLength,
  accessibilityLabel,
  fontSize = 16,
  letterSpacing,
  onFocusChange,
}: {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  multiline?: boolean;
  autoFocus?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmit?: () => void;
  textContentType?: TextInputProps['textContentType'];
  autoComplete?: TextInputProps['autoComplete'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
  left?: React.ReactNode;
  right?: React.ReactNode;
  maxLength?: number;
  accessibilityLabel?: string;
  fontSize?: number;
  letterSpacing?: number;
  onFocusChange?: (focused: boolean) => void;
}) {
  const [focus, setFocus] = useState(Boolean(autoFocus));
  return (
    <View>
      {label ? (
        <Text variant="label" style={{ marginBottom: 8 }}>
          {label}
        </Text>
      ) : null}
      <View
        style={{
          minHeight: multiline ? 96 : 56,
          borderRadius: multiline ? 18 : 16,
          backgroundColor: parent.color.surface,
          borderWidth: focus ? 1.5 : 1,
          borderColor: error ? parent.color.danger : focus ? parent.color.ink : parent.color.border2,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          gap: 10,
          ...(focus ? { boxShadow: '0 0 0 4px rgba(27,24,21,0.06)' } : null),
        }}>
        {left}
        <TextInput
          ref={inputRef}
          accessibilityLabel={accessibilityLabel ?? label}
          value={value}
          maxLength={maxLength}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={parent.color.ink3}
          autoFocus={autoFocus}
          keyboardType={keyboardType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmit}
          textContentType={textContentType}
          autoComplete={autoComplete}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          onFocus={() => {
            setFocus(true);
            onFocusChange?.(true);
          }}
          onBlur={() => {
            setFocus(false);
            onFocusChange?.(false);
          }}
          selectionColor={parent.color.accent}
          cursorColor={parent.color.accent}
          style={[
            geist('400'),
            {
              flex: 1,
              ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
              fontSize,
              lineHeight: 24,
              letterSpacing,
              color: parent.color.ink,
              paddingVertical: multiline ? 14 : 0,
              minHeight: multiline ? 72 : undefined,
            },
            Platform.OS === 'android'
              ? { includeFontPadding: false, textAlignVertical: multiline ? 'top' : 'center' }
              : null,
          ]}
        />
        {right}
      </View>
      {error ? (
        <Text variant="small" style={{ color: parent.color.dangerInk, marginTop: 8 }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" style={{ marginTop: 8 }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
