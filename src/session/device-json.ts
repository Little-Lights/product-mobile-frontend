import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export async function readDeviceJson<T>(key: string): Promise<T | null> {
  try {
    const raw = Platform.OS === 'web' ? window.localStorage.getItem(key) : await SecureStore.getItemAsync(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeDeviceJson(key: string, value: unknown): Promise<void> {
  try {
    const raw = JSON.stringify(value);
    if (Platform.OS === 'web') window.localStorage.setItem(key, raw);
    else await SecureStore.setItemAsync(key, raw);
  } catch {
    // These prefs stay on this phone. A failed write leaves the screen as it was.
  }
}
