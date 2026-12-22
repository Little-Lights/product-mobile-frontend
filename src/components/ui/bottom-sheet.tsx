import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView, useKeyboardState } from 'react-native-keyboard-controller';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { motionTiming } from '@/theme/motion';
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
  const reduced = useReducedMotion();
  const keyboardHeight = useKeyboardState((state) => state.height);
  const keyboardOpen = keyboardHeight > 0;
  const [shown, setShown] = useState(visible);
  const progress = useSharedValue(visible ? 1 : 0);
  if (visible && !shown) setShown(true);

  useEffect(() => {
    if (!shown) return;
    const openMs = reduced ? 0 : motionTiming.sheet;
    const closeMs = reduced ? 0 : 220;
    if (visible) {
      progress.value = reduced ? 1 : withTiming(1, { duration: openMs, easing: Easing.out(Easing.cubic) });
      return;
    }
    progress.value = reduced ? 0 : withTiming(0, { duration: closeMs, easing: Easing.in(Easing.cubic) });
    const timer = setTimeout(() => setShown(false), closeMs + 16);
    return () => clearTimeout(timer);
  }, [progress, reduced, shown, visible]);

  const overlayAnim = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetAnim = useAnimatedStyle(() => {
    if (tablet) {
      return {
        opacity: progress.value,
        transform: [{ translateY: (1 - progress.value) * 10 }, { scale: 0.985 + progress.value * 0.015 }],
      };
    }
    return {
      transform: [{ translateY: (1 - progress.value) * 36 }],
    };
  });

  if (!shown) return null;

  const bottomPad = keyboardOpen ? 16 : Math.max(layout.insets.bottom, 20) + 12;
  const topReserve = Math.max(layout.insets.top, 12) + 12;
  const sheetMax = Math.min(layout.height * 0.92, layout.height - topReserve - keyboardHeight);

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, overlayAnim]}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ flex: 1, backgroundColor: parent.color.overlay }}
        />
      </Animated.View>
      <KeyboardStickyView
        pointerEvents="box-none"
        style={
          tablet
            ? { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' }
            : { position: 'absolute', left: 0, right: 0, bottom: 0 }
        }
        offset={{ closed: 0, opened: 0 }}>
        <Animated.View
          style={[
            {
              backgroundColor: parent.color.bg,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              borderBottomLeftRadius: tablet ? 32 : 0,
              borderBottomRightRadius: tablet ? 32 : 0,
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: bottomPad,
              width: tablet ? Math.min(540, layout.width - 48) : '100%',
              maxHeight: sheetMax,
              overflow: 'hidden',
              ...shadow('e3'),
            },
            sheetAnim,
          ]}>
          <View
            style={{
              width: 40,
              height: 5,
              borderRadius: 3,
              backgroundColor: parent.color.border2,
              alignSelf: 'center',
              marginBottom: 14,
              flexShrink: 0,
            }}
          />
          <KeyboardAwareScrollView
            keyboardShouldPersistTaps="handled"
            bottomOffset={24}
            extraKeyboardSpace={keyboardOpen ? -keyboardHeight : 0}
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}>
            {children}
          </KeyboardAwareScrollView>
        </Animated.View>
      </KeyboardStickyView>
    </Modal>
  );
}
