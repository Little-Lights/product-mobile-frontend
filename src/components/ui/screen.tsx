import { Children, isValidElement, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { KeyboardSafeFooter } from '@/components/ui/keyboard-safe-footer';
import { parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

const columns = { onboarding: 480, parent: 600, wide: 720 } as const;

function splitPinned(children: ReactNode) {
  const items = Children.toArray(children).filter((child) => typeof child !== 'string' || child.trim() !== '');
  const first = items[0];
  if (isValidElement(first) && (first.type as { llPinned?: boolean }).llPinned) {
    return { chrome: first, rest: items.slice(1) };
  }
  return { chrome: null, rest: items };
}

export function Screen({
  children,
  footer,
  scroll = true,
  background = parent.color.bg,
  column = 'parent',
  tabs = false,
  keyboard = false,
  padded = true,
  safeTop = true,
}: {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  background?: string;
  column?: keyof typeof columns;
  tabs?: boolean;
  keyboard?: boolean;
  padded?: boolean;
  safeTop?: boolean;
}) {
  const layout = useLayout();
  const max = columns[column];
  const pinned = splitPinned(children);
  const tabPad = tabs ? 74 + Math.max(layout.insets.bottom, 10) + 14 + 24 : layout.insets.bottom + 24;
  const frame = layout.device === 'tablet' ? max : undefined;
  const topPad = pinned.chrome ? 0 : safeTop ? layout.insets.top + 7 : 0;
  const body = (
    <View
      style={{
        width: '100%',
        maxWidth: frame,
        flex: scroll ? undefined : 1,
        paddingHorizontal: padded ? layout.pad : 0,
        alignSelf: 'center',
      }}>
      {pinned.rest}
    </View>
  );
  const chrome = pinned.chrome ? (
    <View style={{ paddingTop: layout.insets.top + 7, backgroundColor: background, zIndex: 2, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: frame, paddingHorizontal: padded ? layout.pad : 0 }}>{pinned.chrome}</View>
    </View>
  ) : null;
  return (
    <View style={{ flex: 1, backgroundColor: background }}>
      {chrome}
      {scroll ? (
        keyboard ? (
          <KeyboardAwareScrollView
            style={{ flex: 1 }}
            bottomOffset={88}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingTop: topPad,
              paddingBottom: footer ? 16 : tabPad,
              alignItems: 'center',
            }}>
            {body}
          </KeyboardAwareScrollView>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingTop: topPad,
              paddingBottom: footer ? 16 : tabPad,
              alignItems: 'center',
            }}>
            {body}
          </ScrollView>
        )
      ) : (
        <View style={{ flex: 1, paddingTop: pinned.chrome ? 0 : safeTop ? layout.insets.top : 0, alignItems: 'center' }}>{body}</View>
      )}
      {footer ? <KeyboardSafeFooter>{footer}</KeyboardSafeFooter> : null}
    </View>
  );
}
