import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACTIVE_CHILD = 'll.activeChild';
const LAST_EMAIL = 'll.lastEmail';

async function read(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function write(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Prefs are optional.
  }
}

async function remove(key: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Already gone.
  }
}

export async function readActiveChildId(): Promise<number | null> {
  const value = await read(ACTIVE_CHILD);
  if (!value) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function writeActiveChildId(id: number): Promise<void> {
  await write(ACTIVE_CHILD, String(id));
}

export async function clearActiveChildId(): Promise<void> {
  await remove(ACTIVE_CHILD);
}

export async function readLastEmail(): Promise<string | null> {
  return read(LAST_EMAIL);
}

export async function writeLastEmail(email: string): Promise<void> {
  await write(LAST_EMAIL, email);
}
