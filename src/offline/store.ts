import type { QueueItem } from '@/offline/items';
import { queueItemSchema } from '@/offline/items';

const MAX_ITEMS = 500;

let memoryQueue: QueueItem[] = [];
let memoryCache = new Map<string, string>();

export async function cachePut(key: string, value: string): Promise<void> {
  memoryCache.set(key, value);
}

export async function cacheGet(key: string): Promise<string | null> {
  return memoryCache.get(key) ?? null;
}

export async function enqueueItem(item: QueueItem): Promise<void> {
  if (memoryQueue.some((row) => row.id === item.id)) return;
  if (memoryQueue.length >= MAX_ITEMS) {
    const index = memoryQueue.findIndex((row) => row.kind !== 'coin_request');
    if (index >= 0) memoryQueue.splice(index, 1);
    else if (item.kind !== 'coin_request') return;
  }
  memoryQueue.push(item);
}

export async function listQueue(): Promise<QueueItem[]> {
  const items: QueueItem[] = [];
  for (const row of memoryQueue) {
    const parsed = queueItemSchema.safeParse(row);
    if (parsed.success) items.push(parsed.data);
  }
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function removeQueued(id: string): Promise<void> {
  memoryQueue = memoryQueue.filter((row) => row.id !== id);
}

export async function clearOfflineStore(): Promise<void> {
  memoryQueue = [];
  memoryCache = new Map();
}
