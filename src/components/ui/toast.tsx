import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/theme/text';
import { parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

type Toast = {
  title: string;
  detail?: string;
  undo?: () => void;
  place?: 'top' | 'bottom';
  tick?: boolean;
  /** Family tab sits above the tab bar. A full-screen page sits above its own footer. */
  dock?: 'tabs' | 'screen';
};

type ToastApi = { show: (toast: Toast) => void };

const ToastContext = createContext<ToastApi>({ show: () => undefined });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const layout = useLayout();
  const show = useCallback((next: Toast) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(next);
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 20,
            right: 20,
            zIndex: 80,
            ...(toast.place === 'top'
              ? { top: layout.insets.top + 64 }
              : {
                  bottom:
                    toast.dock === 'screen'
                      ? Math.max(layout.insets.bottom, 12) + 22 + 56 + 18
                      : Math.max(layout.insets.bottom, 10) + 14 + 74 + 12,
                }),
          }}>
          <View
            style={{
              backgroundColor: parent.color.toast,
              borderRadius: 18,
              paddingVertical: 12,
              paddingHorizontal: 14,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              ...shadow('e3'),
            }}>
            {toast.tick ? (
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: '#2A6F4D',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Icon name="tick" size={15} color="#FFFFFF" />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Text variant="toast" style={{ color: '#FFFFFF' }}>
                {toast.title}
              </Text>
              {toast.detail ? (
                <Text variant="small" style={{ color: 'rgba(255,255,255,0.72)' }}>
                  {toast.detail}
                </Text>
              ) : null}
            </View>
            {toast.undo ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Undo"
                hitSlop={8}
                onPress={() => {
                  const undo = toast.undo;
                  setToast(null);
                  undo?.();
                }}>
                <Text variant="label" style={{ color: parent.color.gold }}>
                  Undo
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
