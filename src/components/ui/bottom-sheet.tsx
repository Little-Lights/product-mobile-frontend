import { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';

import { parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

export function BottomSheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const layout = useLayout();
  const tablet = layout.device === 'tablet';
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Close"
        onPress={onClose}
        style={{ flex: 1, backgroundColor: parent.color.overlay }}
      />
      <KeyboardStickyView
        style={
          tablet
            ? { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' }
            : { position: 'absolute', left: 0, right: 0, bottom: 0 }
        }
        offset={{ closed: 0, opened: 0 }}>
        <View
          style={{
            backgroundColor: parent.color.bg,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            borderBottomLeftRadius: tablet ? 32 : 0,
            borderBottomRightRadius: tablet ? 32 : 0,
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: Math.max(layout.insets.bottom, 16) + 8,
            width: tablet ? Math.min(540, layout.width - 48) : '100%',
            maxHeight: layout.height * 0.85,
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
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </KeyboardStickyView>
    </Modal>
  );
}
