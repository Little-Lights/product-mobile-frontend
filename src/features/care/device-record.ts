import { cachePut } from '@/offline/store';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

const CHUNK = 1600;

export async function writeRecord(key: string, value: unknown): Promise<void> {
  const raw = JSON.stringify(value);
  const count = Math.max(1, Math.ceil(raw.length / CHUNK));
  await writeDeviceJson(`${key}.n`, count);
  for (let index = 0; index < count; index += 1) {
    await writeDeviceJson(`${key}.${index}`, raw.slice(index * CHUNK, (index + 1) * CHUNK));
  }
  await cachePut(key, raw);
}

export async function readRecord<T>(key: string): Promise<T | null> {
  const count = await readDeviceJson<number>(`${key}.n`);
  if (!count || count < 1) return readDeviceJson<T>(key);
  let raw = '';
  for (let index = 0; index < count; index += 1) {
    const part = await readDeviceJson<string>(`${key}.${index}`);
    if (typeof part !== 'string') return null;
    raw += part;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function localDay(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysAgoISO(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

export function whenLabel(iso: string): string {
  const day = iso.slice(0, 10);
  if (day === localDay()) return 'Today';
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === localDay(yesterday)) return 'Yesterday';
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
}

export function nid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}
