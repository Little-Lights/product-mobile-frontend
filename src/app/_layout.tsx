import { useEffect } from 'react';
import { AppState, Appearance, Platform, StyleSheet, TurboModuleRegistry, View } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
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
import { NotificationBridge } from '@/features/notifications/components/bridge';
import '@/features/notifications/lib/push';
import { queryClient } from '@/queries/client';
import { flushQueue, setQueueToast } from '@/offline/queue';
import { SessionGate } from '@/providers/session-gate';
import { SessionProvider, useSession } from '@/providers/session-provider';
import { colors, motion } from '@/theme';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: parent.color.bg, gap: 12 }}>
      <Text variant="h3" style={{ color: parent.color.ink, textAlign: 'center' }}>
        Something went wrong
      </Text>
      <Text style={{ textAlign: 'center' }}>{error.message}</Text>
      <Text onPress={retry} style={{ textAlign: 'center', color: parent.color.accent }}>
        Try again
      </Text>
    </View>
  );
}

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
      SplashScreen.hideAsync().catch(() => undefined);
    }, 5000);
    return () => clearTimeout(timer);
  }, []);
  return null;
}

function RootStack({ reduceMotion }: { reduceMotion: boolean }) {
  const { status } = useSession();
  const canUsePrivate = status !== 'signed-out';
  return (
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
      <Stack.Protected guard={canUsePrivate} redirectTo="(auth)">
        <Stack.Screen name="(setup)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="family" />
        <Stack.Screen name="learn" />
        <Stack.Screen name="notifications" />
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
        <Stack.Screen name="visit/edit/[id]" />
        <Stack.Screen name="together/[id]" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="moment"
          options={{
            presentation: 'transparentModal',
            animation: 'fade',
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const reduceMotion = useReducedMotion();
  const [fontsLoaded, fontError] = useFonts({
    'Geist-Regular': require('../../assets/fonts/Geist-Regular.ttf'),
    'Geist-Medium': require('../../assets/fonts/Geist-Medium.ttf'),
    'Geist-SemiBold': require('../../assets/fonts/Geist-SemiBold.ttf'),
    'Geist-Bold': require('../../assets/fonts/Geist-Bold.ttf'),
    'InstrumentSerif-Italic': require('../../assets/fonts/InstrumentSerif-Italic.ttf'),
    Nunito: require('../../assets/fonts/Nunito.ttf'),
    'LilitaOne-Regular': require('../../assets/fonts/LilitaOne-Regular.ttf'),
    'Andika-Bold': require('../../assets/fonts/Andika-Bold.ttf'),
  });
  const fontsReady = fontsLoaded || Boolean(fontError);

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
                <SessionGate />
                <SplashGate fontsReady={fontsReady} />
                <StatusBar style="dark" />
                <View style={styles.frame}>
                  <RootStack reduceMotion={reduceMotion} />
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
