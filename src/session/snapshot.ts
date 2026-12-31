import type { ChildRead, Me } from '@/api/schemas';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

const CHUNK = 1600;
const KEY = 'll.session.snapshot';

export type SessionSnapshot = {
  me: Me | null;
  children: ChildRead[];
  activeId: number;
};

async function writeChunked(value: unknown): Promise<void> {
  const raw = JSON.stringify(value);
  const count = Math.max(1, Math.ceil(raw.length / CHUNK));
  await writeDeviceJson(`${KEY}.n`, count);
  for (let index = 0; index < count; index += 1) {
    await writeDeviceJson(`${KEY}.${index}`, raw.slice(index * CHUNK, (index + 1) * CHUNK));
  }
}

async function readChunked<T>(): Promise<T | null> {
  const count = await readDeviceJson<number>(`${KEY}.n`);
  if (!count || count < 1) return null;
  let raw = '';
  for (let index = 0; index < count; index += 1) {
    const part = await readDeviceJson<string>(`${KEY}.${index}`);
    if (typeof part !== 'string') return null;
    raw += part;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function readSessionSnapshot(): Promise<SessionSnapshot | null> {
  const snapshot = await readChunked<SessionSnapshot>();
  if (!snapshot || !Array.isArray(snapshot.children)) return null;
  return snapshot;
}

export async function writeSessionSnapshot(snapshot: SessionSnapshot): Promise<void> {
  await writeChunked(snapshot);
}

export async function clearSessionSnapshot(): Promise<void> {
  const count = (await readDeviceJson<number>(`${KEY}.n`)) ?? 0;
  await writeDeviceJson(`${KEY}.n`, 0);
  for (let index = 0; index < count; index += 1) {
    await writeDeviceJson(`${KEY}.${index}`, '');
  }
}
