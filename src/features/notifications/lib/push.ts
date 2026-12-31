import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus, PermissionStatus } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { LogBox, Platform } from 'react-native';

import { registerPushToken, unregisterPushToken } from '@/api/endpoints/push';
import { isAllowedAppHref } from '@/session/public-path';

const DEVICE_KEY = 'll.deviceId';
const TOKEN_KEY = 'll.pushToken';

if (__DEV__) {
  LogBox.ignoreLogs([
    "Call to function 'ExpoNotificationChannelManager.setNotificationChannelAsync' has been rejected",
  ]);
}

function inExpoGo(): boolean {
  return Constants.appOwnership === 'expo' || Constants.expoGoConfig != null;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function projectId(): string | undefined {
  return (
    Constants.easConfig?.projectId ??
    (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ??
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
    undefined
  );
}

async function stored(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function save(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Optional cache.
  }
}

async function deviceId(): Promise<string> {
  const existing = await stored(DEVICE_KEY);
  if (existing) return existing;
  const next = `ll-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  await save(DEVICE_KEY, next);
  return next;
}

export async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  // Expo Go on Android currently throws a native NPE when creating channels
  // (https://github.com/expo/expo/issues/53907). Skip the call there so the
  // redbox never appears; Android falls back to the default channel.
  if (inExpoGo()) return;
  try {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Reminders',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
      lightColor: '#B4532C',
    });
    await Notifications.setNotificationChannelAsync('safety', {
      name: 'Safety alerts',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#C2412D',
    });
  } catch {
    // Channel setup is best-effort; Android can still use the default channel.
  }
}

function permissionGranted(status: Notifications.NotificationPermissionsStatus): boolean {
  if (Platform.OS === 'ios') {
    const iosStatus = status.ios?.status;
    return (
      status.granted ||
      iosStatus === IosAuthorizationStatus.AUTHORIZED ||
      iosStatus === IosAuthorizationStatus.PROVISIONAL ||
      iosStatus === IosAuthorizationStatus.EPHEMERAL
    );
  }
  return status.granted;
}

export async function notificationPermission(): Promise<Notifications.PermissionStatus> {
  try {
    const current = await Notifications.getPermissionsAsync();
    return permissionGranted(current) ? PermissionStatus.GRANTED : current.status;
  } catch {
    return PermissionStatus.UNDETERMINED;
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  await ensureAndroidChannels();
  try {
    const current = await Notifications.getPermissionsAsync();
    if (permissionGranted(current)) return true;
    const next = await Notifications.requestPermissionsAsync();
    return permissionGranted(next);
  } catch {
    return false;
  }
}

export async function registerForPush(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!Device.isDevice && Platform.OS === 'ios') {
    // iOS simulators can receive pushes on recent Xcode, but a token still needs a project id.
  }
  let granted = false;
  try {
    granted = permissionGranted(await Notifications.getPermissionsAsync());
  } catch {
    return null;
  }
  if (!granted) return null;
  await ensureAndroidChannels();
  const id = projectId();
  if (!id) return null;
  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
    await save(TOKEN_KEY, token);
    const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
    await registerPushToken({ token, device_id: await deviceId(), platform });
    return token;
  } catch {
    return null;
  }
}

export async function unregisterForPush(): Promise<void> {
  const token = await stored(TOKEN_KEY);
  if (!token) return;
  try {
    await unregisterPushToken(token);
  } catch {
    // Sign-out still continues.
  }
}

export function hrefFromNotification(data: Record<string, unknown> | undefined): string | null {
  const href = data?.href;
  return typeof href === 'string' && isAllowedAppHref(href) ? href : null;
}

export function notificationIdFrom(data: Record<string, unknown> | undefined): number | null {
  const value = data?.notification_id;
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  return null;
}
