import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { z } from 'zod';

import type { QueueItem } from '@/offline/items';
import { queueItemSchema } from '@/offline/items';

const MAX_ITEMS = 500;
const QUEUE_FILE = 'll.offline.queue.json';
const WEB_QUEUE_KEY = 'll.offline.queue';

const storedQueueSchema = z.object({
  version: z.literal(1),
  items: z.array(z.unknown()),
});

let memoryQueue: QueueItem[] = [];
let memoryCache = new Map<string, string>();
let hydrated = false;
let hydrating: Promise<void> | null = null;
/** Bumped by clearOfflineStore so a write that started earlier cannot bring old items back. */
let generation = 0;
let writes: Promise<void> = Promise.resolve();

async function readStored(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(WEB_QUEUE_KEY);
    } catch {
      return null;
    }
  }
  const file = new File(Paths.document, QUEUE_FILE);
  if (!file.exists) return null;
  return file.text();
}

async function writeStored(raw: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(WEB_QUEUE_KEY, raw);
    } catch {
      // Storage can be unavailable in private browsing. The queue still works until the page closes.
    }
    return;
  }
  const file = new File(Paths.document, QUEUE_FILE);
  if (!file.exists) file.create({ intermediates: true });
  file.write(raw);
}

function parseStored(raw: string | null): QueueItem[] {
  if (!raw) return [];
  try {
    const envelope = storedQueueSchema.safeParse(JSON.parse(raw));
    if (!envelope.success) return [];
    const items: QueueItem[] = [];
    for (const row of envelope.data.items) {
      const parsed = queueItemSchema.safeParse(row);
      if (parsed.success && !items.some((item) => item.id === parsed.data.id)) items.push(parsed.data);
    }
    return items;
  } catch {
    return [];
  }
}

/** Loads the queue saved on this phone once per app start, keeping anything queued before the load finished. */
async function hydrate(): Promise<void> {
  if (hydrated) return;
  if (!hydrating) {
    const started = generation;
    hydrating = (async () => {
      let stored: QueueItem[] = [];
      try {
        stored = parseStored(await readStored());
      } catch {
        stored = [];
      }
      if (started === generation) {
        const fresh = memoryQueue.filter((row) => !stored.some((item) => item.id === row.id));
        memoryQueue = [...stored, ...fresh];
      }
      hydrated = true;
    })();
  }
  await hydrating;
}

function persist(): Promise<void> {
  const snapshot = JSON.stringify({ version: 1, items: memoryQueue });
  const started = generation;
  writes = writes.then(async () => {
    if (started !== generation) return;
    try {
      await writeStored(snapshot);
    } catch {
      // A failed write keeps the in-memory queue; the next change tries again.
    }
  });
  return writes;
}

export async function cachePut(key: string, value: string): Promise<void> {
  memoryCache.set(key, value);
}

export async function cacheGet(key: string): Promise<string | null> {
  return memoryCache.get(key) ?? null;
}

export async function enqueueItem(item: QueueItem): Promise<void> {
  await hydrate();
  if (memoryQueue.some((row) => row.id === item.id)) return;
  if (memoryQueue.length >= MAX_ITEMS) {
    const index = memoryQueue.findIndex((row) => row.kind !== 'coin_request');
    if (index >= 0) memoryQueue.splice(index, 1);
    else if (item.kind !== 'coin_request') return;
  }
  memoryQueue.push(item);
  await persist();
}

export async function listQueue(): Promise<QueueItem[]> {
  await hydrate();
  const items: QueueItem[] = [];
  for (const row of memoryQueue) {
    const parsed = queueItemSchema.safeParse(row);
    if (parsed.success) items.push(parsed.data);
  }
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function removeQueued(id: string): Promise<void> {
  await hydrate();
  const before = memoryQueue.length;
  memoryQueue = memoryQueue.filter((row) => row.id !== id);
  if (memoryQueue.length !== before) await persist();
}

export async function clearOfflineStore(): Promise<void> {
  generation += 1;
  hydrated = true;
  hydrating = null;
  memoryQueue = [];
  memoryCache = new Map();
  await persist();
}
