import { type ReactNode } from 'react';
import { View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { LinearGradient } from 'expo-linear-gradient';

import { parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

export function KeyboardSafeFooter({ children }: { children: ReactNode }) {
  const layout = useLayout();
  const max = layout.device === 'tablet' ? 480 : undefined;
  return (
    <KeyboardStickyView offset={{ closed: 0, opened: 12 }}>
      <View>
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(245,242,236,0)', parent.color.bg]}
          style={{ position: 'absolute', left: 0, right: 0, top: -22, height: 22 }}
        />
        <View
          style={{
            paddingTop: 22,
            paddingHorizontal: 20,
            paddingBottom: Math.max(layout.insets.bottom, 12) + 10,
            alignItems: 'center',
            backgroundColor: parent.color.bg,
          }}>
          <View style={{ width: '100%', maxWidth: max, gap: 10 }}>{children}</View>
        </View>
      </View>
    </KeyboardStickyView>
  );
}
