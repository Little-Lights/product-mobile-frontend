import { File as ExpoFile } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Expo's fetch rejects React Native's `{ uri, name, type }` file parts before the request is sent.
 * Web needs a real Blob. iOS and Android need a part whose `bytes()` returns the file.
 */
export async function appendLocalFile(
  form: FormData,
  field: string,
  uri: string,
  filename: string,
  mime: string,
): Promise<void> {
  if (Platform.OS === 'web' || /^(https?:|blob:|data:)/i.test(uri)) {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('Could not read that photo.');
    const blob = await response.blob();
    const typed = blob.type ? blob : new Blob([await blob.arrayBuffer()], { type: mime });
    form.append(field, typed, filename);
    return;
  }

  const file = new ExpoFile(uri);
  form.append(field, {
    name: filename,
    type: mime,
    bytes: async () => new Uint8Array(await file.bytes()),
  } as unknown as Blob);
}
