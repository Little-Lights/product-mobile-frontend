import { useEffect } from 'react';
import { AppState, Appearance, Platform, StyleSheet, TurboModuleRegistry, View } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useFonts } from 'expo-font';
import { useReducedMotion } from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider, useToast } from '@/components/ui/toast';
import { NotificationBridge } from '@/features/notifications/bridge';
import '@/features/notifications/push';
import { queryClient } from '@/queries/client';
import { flushQueue, setQueueToast } from '@/offline/queue';
import { SessionProvider, useSession } from '@/session/SessionProvider';
import { colors, motion } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function QueueBridge() {
  const { show } = useToast();
  useEffect(() => {
    setQueueToast((title) => show({ title }));
  }, [show]);
  useEffect(() => {
    const timer = setInterval(() => {
      void flushQueue();
    }, 30_000);
    const network = NetInfo.addEventListener((state) => {
      if (state.isConnected) void flushQueue();
    });
    const app = AppState.addEventListener('change', (next) => {
      if (next === 'active') void flushQueue();
    });
    return () => {
      clearInterval(timer);
      network();
      app.remove();
    };
  }, []);
  return null;
}

function SplashGate({ fontsReady }: { fontsReady: boolean }) {
  const { ready } = useSession();
  useEffect(() => {
    if (fontsReady && ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsReady, ready]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (fontsReady) SplashScreen.hideAsync().catch(() => undefined);
    }, 5000);
    return () => clearTimeout(timer);
  }, [fontsReady]);
  return null;
}

export default function RootLayout() {
  const reduceMotion = useReducedMotion();
  const [fontsReady] = useFonts({
    'Geist-Regular': require('../../assets/fonts/Geist-Regular.ttf'),
    'Geist-Medium': require('../../assets/fonts/Geist-Medium.ttf'),
    'Geist-SemiBold': require('../../assets/fonts/Geist-SemiBold.ttf'),
    'Geist-Bold': require('../../assets/fonts/Geist-Bold.ttf'),
    'InstrumentSerif-Italic': require('../../assets/fonts/InstrumentSerif-Italic.ttf'),
    Nunito: require('../../assets/fonts/Nunito.ttf'),
    'LilitaOne-Regular': require('../../assets/fonts/LilitaOne-Regular.ttf'),
    'Andika-Bold': require('../../assets/fonts/Andika-Bold.ttf'),
  });

  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme?.('light');
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
    if (Platform.OS !== 'android') return;
    const status = TurboModuleRegistry.get('StatusBarManagerCompat') as {
      setTranslucent?: (value: boolean) => void;
      setColor?: (color: number, animated: boolean) => void;
    } | null;
    status?.setTranslucent?.(true);
    status?.setColor?.(0, false);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider>
          <KeyboardProvider statusBarTranslucent>
            <ToastProvider>
              <SessionProvider>
                <QueueBridge />
                <NotificationBridge />
                <SplashGate fontsReady={fontsReady} />
                <StatusBar style="dark" />
                <View style={styles.frame}>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      animation: reduceMotion ? 'fade' : 'slide_from_right',
                      animationDuration: reduceMotion ? motion.fade : motion.screen,
                      gestureEnabled: true,
                      contentStyle: { flex: 1, backgroundColor: colors.background },
                    }}>
                    <Stack.Screen name="index" options={{ animation: 'none', gestureEnabled: false }} />
                    <Stack.Screen name="share/[token]" options={{ animation: 'none', gestureEnabled: false }} />
                    <Stack.Screen
                      name="add"
                      options={{
                        presentation: 'transparentModal',
                        animation: 'slide_from_bottom',
                        animationDuration: motion.sheet,
                        contentStyle: { backgroundColor: 'transparent' },
                      }}
                    />
                    <Stack.Screen
                      name="item/[id]"
                      options={{
                        presentation: 'transparentModal',
                        animation: 'fade',
                        contentStyle: { backgroundColor: 'transparent' },
                      }}
                    />
                    <Stack.Screen
                      name="visit/[id]"
                      options={{
                        presentation: 'transparentModal',
                        animation: 'fade',
                        contentStyle: { backgroundColor: 'transparent' },
                      }}
                    />
                    <Stack.Screen name="together/[id]" options={{ animation: 'slide_from_bottom' }} />
                    <Stack.Screen
                      name="moment"
                      options={{
                        presentation: 'transparentModal',
                        animation: 'fade',
                        contentStyle: { backgroundColor: 'transparent' },
                      }}
                    />
                  </Stack>
                </View>
              </SessionProvider>
            </ToastProvider>
          </KeyboardProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  frame: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
