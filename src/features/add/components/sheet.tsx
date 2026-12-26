import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardStickyView, useKeyboardState } from 'react-native-keyboard-controller';

import { parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

export function DockedSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const layout = useLayout();
  const keyboard = useKeyboardState((state) => state.isVisible);
  const tablet = layout.device === 'tablet';
  return (
    <View style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: parent.color.overlay }]}
      />
      <KeyboardStickyView
        pointerEvents="box-none"
        offset={{ closed: 0, opened: 0 }}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
        <View
          style={{
            width: tablet ? Math.min(540, layout.width - 48) : '100%',
            maxHeight: keyboard ? layout.height * 0.62 : layout.height * 0.86,
            backgroundColor: parent.color.bg,
            borderTopLeftRadius: keyboard ? 28 : 32,
            borderTopRightRadius: keyboard ? 28 : 32,
            borderBottomLeftRadius: tablet ? 32 : 0,
            borderBottomRightRadius: tablet ? 32 : 0,
            paddingHorizontal: 20,
            paddingTop: keyboard ? 10 : 8,
            paddingBottom: keyboard ? 14 : Math.max(layout.insets.bottom, 34),
            ...shadow('e3'),
          }}>
          <View
            style={{
              width: 40,
              height: 5,
              borderRadius: 3,
              backgroundColor: parent.color.border2,
              alignSelf: 'center',
              marginBottom: 14,
            }}
          />
          {children}
        </View>
      </KeyboardStickyView>
    </View>
  );
}
