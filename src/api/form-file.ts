import { File as ExpoFile } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Expo's fetch rejects React Native's `{ uri, name, type }` file parts before the request is sent.
 * Web needs a real Blob. iOS and Android need a part whose `bytes()` returns the file.
 *
 * Document picker copies on Android can land in cache with a URI that Expo FileSystem refuses
 * to read (`Missing 'READ' permission`). `fetch(uri)` can still read those app-cache files.
 */
async function readLocalBytes(uri: string): Promise<Uint8Array> {
  try {
    return new Uint8Array(await new ExpoFile(uri).bytes());
  } catch {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('Could not read that file.');
    return new Uint8Array(await response.arrayBuffer());
  }
}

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

  const bytes = await readLocalBytes(uri);
  form.append(field, {
    name: filename,
    type: mime,
    bytes: async () => bytes,
  } as unknown as Blob);
}
