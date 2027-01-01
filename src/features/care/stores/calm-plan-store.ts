import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  calmPlanPatchBody,
  getCalmPlan,
  getCalmPlanPip,
  mapCalmPlan,
  mapCalmPlanPip,
  patchCalmPlan,
  type MappedCalmPlan,
} from '@/api/endpoints/care-calm-plan';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/lib/care-fallback';
import { useSession } from '@/providers/session-provider';
import { keys } from '@/queries/keys';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

export type CalmSign = {
  id: string;
  label: string;
  icon?: string;
};

export type WhatHelps = {
  id: string;
  title: string;
  detail: string;
  childCaption: string;
  icon?: string;
  showOnPip: boolean;
};

export type TrySaying = {
  id: string;
  phrase: string;
};

export type CalmPlanRecord = {
  childId: number;
  signs: CalmSign[];
  whatHelps: WhatHelps[];
  trySaying: TrySaying[];
  pleaseDont: string;
  permissions?: { canEdit: boolean; canLogMedicines: boolean };
};

const PLEASE_DONT_LIMIT = 40;

export function pleaseDontItems(pleaseDont: string): string[] {
  return pleaseDont
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function normalizePleaseDontItem(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function joinPleaseDont(items: string[]): string {
  return items
    .map(normalizePleaseDontItem)
    .filter(Boolean)
    .slice(0, PLEASE_DONT_LIMIT)
    .join('\n');
}

const CHUNK = 1600;
const memory = new Map<number, CalmPlanRecord>();

function nid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

async function writeChunked(key: string, value: unknown): Promise<void> {
  const raw = JSON.stringify(value);
  const count = Math.max(1, Math.ceil(raw.length / CHUNK));
  await writeDeviceJson(`${key}.n`, count);
  for (let index = 0; index < count; index += 1) {
    await writeDeviceJson(`${key}.${index}`, raw.slice(index * CHUNK, (index + 1) * CHUNK));
  }
}

async function readChunked<T>(key: string): Promise<T | null> {
  const count = await readDeviceJson<number>(`${key}.n`);
  if (!count || count < 1) {
    return readDeviceJson<T>(key);
  }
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

function storageKey(childId: number): string {
  return `ll.calm.${childId}`;
}

function pipKey(childId: number): string {
  return `ll.calm.pip.${childId}`;
}

export function emptyCalmPlan(childId: number): CalmPlanRecord {
  return {
    childId,
    signs: [],
    whatHelps: [],
    trySaying: [],
    pleaseDont: '',
    permissions: { canEdit: true, canLogMedicines: true },
  };
}

function fromMapped(mapped: MappedCalmPlan): CalmPlanRecord {
  return {
    childId: mapped.childId,
    signs: mapped.signs,
    whatHelps: mapped.whatHelps,
    trySaying: mapped.trySaying,
    pleaseDont: mapped.pleaseDont,
    permissions: mapped.permissions,
  };
}

async function cachePlan(record: CalmPlanRecord): Promise<CalmPlanRecord> {
  memory.set(record.childId, record);
  await writeChunked(storageKey(record.childId), record);
  await writeChunked(pipKey(record.childId), {
    ...record,
    whatHelps: record.whatHelps.filter((row) => row.showOnPip),
  });
  return record;
}

async function readCachedPlan(childId: number, pipOnly = false): Promise<CalmPlanRecord | null> {
  const cached = memory.get(childId);
  if (cached?.childId === childId) return cached;
  const stored = await readChunked<CalmPlanRecord>(pipOnly ? pipKey(childId) : storageKey(childId));
  if (stored?.childId === childId) {
    memory.set(childId, stored);
    return stored;
  }
  if (pipOnly) {
    const full = await readChunked<CalmPlanRecord>(storageKey(childId));
    if (full?.childId === childId) return full;
  }
  return null;
}

function requirePlan(childId: number): CalmPlanRecord {
  return memory.get(childId) ?? emptyCalmPlan(childId);
}

export function peekCalmPlan(childId: number): CalmPlanRecord | null {
  return memory.get(childId) ?? null;
}

export async function loadCalmPlan(child: ChildRead, signal?: AbortSignal): Promise<CalmPlanRecord> {
  try {
    return cachePlan(fromMapped(mapCalmPlan(await getCalmPlan(child.id, signal))));
  } catch (error) {
    if (!canFallbackCareRead(error)) throw error;
    return (await readCachedPlan(child.id)) ?? emptyCalmPlan(child.id);
  }
}

export async function loadCalmPlanPip(child: ChildRead, signal?: AbortSignal): Promise<CalmPlanRecord> {
  try {
    const mapped = fromMapped(mapCalmPlanPip(await getCalmPlanPip(child.id, signal)));
    const previous = (await readCachedPlan(child.id)) ?? emptyCalmPlan(child.id);
    const next = {
      ...previous,
      childId: child.id,
      whatHelps: [
        ...previous.whatHelps.filter((row) => !row.showOnPip),
        ...mapped.whatHelps,
      ],
    };
    memory.set(child.id, next);
    await writeChunked(pipKey(child.id), mapped);
    return next;
  } catch (error) {
    if (!canFallbackCareRead(error)) throw error;
    return (await readCachedPlan(child.id, true)) ?? emptyCalmPlan(child.id);
  }
}

export async function saveCalmPlan(record: CalmPlanRecord): Promise<CalmPlanRecord> {
  const saved = fromMapped(mapCalmPlan(await patchCalmPlan(record.childId, calmPlanPatchBody(record))));
  return cachePlan(saved);
}

export function pipHelps(record: CalmPlanRecord | null | undefined): WhatHelps[] {
  return (record?.whatHelps ?? []).filter((row) => row.showOnPip);
}

export function calmTileSubtitle(record: CalmPlanRecord | null | undefined): string {
  const helps = record?.whatHelps.length ?? 0;
  const signs = record?.signs.length ?? 0;
  if (!helps && !signs) return 'What helps & Pip sync';
  return `${helps} ${helps === 1 ? 'help' : 'helps'} · ${signs} ${signs === 1 ? 'sign' : 'signs'}`;
}

export function calmShareLine(record: CalmPlanRecord | null | undefined): string {
  const helps = pipHelps(record);
  if (!helps.length) return 'Add what helps when things feel too much.';
  return helps.map((row) => row.title).join(' · ');
}
function commitPlan(target: number | CalmPlanRecord, next: CalmPlanRecord): Promise<CalmPlanRecord> { return typeof target === 'number' ? saveCalmPlan(next) : Promise.resolve(next); }

export async function addSign(childId: number | CalmPlanRecord, label: string): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  const trimmed = label.trim();
  if (!trimmed) return record;
  return commitPlan(childId, {
    ...record,
    signs: [...record.signs, { id: nid('sign'), label: trimmed }],
  });
}

export async function removeSign(childId: number | CalmPlanRecord, id: string): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  return commitPlan(childId, { ...record, signs: record.signs.filter((row) => row.id !== id) });
}

export async function addWhatHelps(
  childId: number | CalmPlanRecord,
  input: { title: string; detail: string; childCaption: string; showOnPip?: boolean },
): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  const title = input.title.trim();
  if (!title) return record;
  const item: WhatHelps = {
    id: nid('help'),
    title,
    detail: input.detail.trim(),
    childCaption: input.childCaption.trim() || title,
    showOnPip: input.showOnPip ?? true,
  };
  return commitPlan(childId, { ...record, whatHelps: [...record.whatHelps, item] });
}

export async function updateWhatHelps(
  childId: number | CalmPlanRecord,
  id: string,
  patch: Partial<Pick<WhatHelps, 'title' | 'detail' | 'childCaption' | 'showOnPip' | 'icon'>>,
): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  return commitPlan(childId, {
    ...record,
    whatHelps: record.whatHelps.map((row) =>
      row.id === id
        ? {
            ...row,
            title: patch.title?.trim() || row.title,
            detail: patch.detail !== undefined ? patch.detail.trim() : row.detail,
            childCaption: patch.childCaption !== undefined ? patch.childCaption.trim() || row.title : row.childCaption,
            showOnPip: patch.showOnPip ?? row.showOnPip,
            icon: patch.icon ?? row.icon,
          }
        : row,
    ),
  });
}

export async function removeWhatHelps(childId: number | CalmPlanRecord, id: string): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  return commitPlan(childId, { ...record, whatHelps: record.whatHelps.filter((row) => row.id !== id) });
}

export async function toggleShowOnPip(childId: number | CalmPlanRecord, id: string, showOnPip: boolean): Promise<CalmPlanRecord> {
  return updateWhatHelps(childId, id, { showOnPip });
}

export async function addTrySaying(childId: number | CalmPlanRecord, phrase: string): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  const trimmed = phrase.trim();
  if (!trimmed) return record;
  return commitPlan(childId, {
    ...record,
    trySaying: [...record.trySaying, { id: nid('say'), phrase: trimmed }],
  });
}

export async function updateTrySaying(childId: number | CalmPlanRecord, id: string, phrase: string): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  const trimmed = phrase.trim();
  if (!trimmed) return record;
  return commitPlan(childId, {
    ...record,
    trySaying: record.trySaying.map((row) => (row.id === id ? { ...row, phrase: trimmed } : row)),
  });
}

export async function removeTrySaying(childId: number | CalmPlanRecord, id: string): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  return commitPlan(childId, { ...record, trySaying: record.trySaying.filter((row) => row.id !== id) });
}

export async function addPleaseDont(childId: number | CalmPlanRecord, text: string): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  const trimmed = normalizePleaseDontItem(text);
  if (!trimmed) return record;
  const items = pleaseDontItems(record.pleaseDont);
  if (items.length >= PLEASE_DONT_LIMIT) return record;
  return commitPlan(childId, { ...record, pleaseDont: joinPleaseDont([...items, trimmed]) });
}

export async function updatePleaseDontItem(childId: number | CalmPlanRecord, index: number, text: string): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  const trimmed = normalizePleaseDontItem(text);
  if (!trimmed) return record;
  const items = pleaseDontItems(record.pleaseDont);
  if (index < 0 || index >= items.length) return record;
  items[index] = trimmed;
  return commitPlan(childId, { ...record, pleaseDont: joinPleaseDont(items) });
}

export async function removePleaseDontItem(childId: number | CalmPlanRecord, index: number): Promise<CalmPlanRecord> {
  const record = typeof childId === 'number' ? requirePlan(childId) : childId;
  const items = pleaseDontItems(record.pleaseDont).filter((_, itemIndex) => itemIndex !== index);
  return commitPlan(childId, { ...record, pleaseDont: joinPleaseDont(items) });
}

export function useCalmPlan() {
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  return useQuery({
    queryKey: keys.calmPlan(childId),
    queryFn: ({ signal }) => loadCalmPlan(activeChild!, signal),
    enabled: childId > 0 && Boolean(activeChild),
  });
}

export function useSaveCalmPlan() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveCalmPlan,
    onSuccess: (record) => {
      client.setQueryData(keys.calmPlan(record.childId), record);
      client.setQueryData(keys.calmPlanPip(record.childId), record);
    },
  });
}

export function useCalmPlanCache() {
  const client = useQueryClient();
  return (record: CalmPlanRecord) => {
    client.setQueryData(keys.calmPlan(record.childId), record);
    client.setQueryData(keys.calmPlanPip(record.childId), record);
  };
}
