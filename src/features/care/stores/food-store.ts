import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createMealtimeTip,
  createSafeFood,
  deleteMealtimeTip,
  deleteSafeFood,
  getFood,
  mapFood,
  parseSafeFoodPayload,
  patchMealtimeTip,
  patchSafeFood,
  putMealCheckIn,
  type MappedFood,
} from '@/api/endpoints/care-food';
import { isServerId } from '@/api/endpoints/care-lighthouse';
import { ApiError } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/lib/care-fallback';
import {
  addLighthouseAllergy,
  invalidateAllergyQueries,
  type Allergy,
  type LighthouseRecord,
} from '@/features/care/stores/lighthouse-store';
import { keys } from '@/queries/keys';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { useSession } from '@/providers/session-provider';
import { parseApiDate } from '@/utils/when';

export type SafeFood = {
  id: string;
  name: string;
  note?: string;
  createdAt: string;
};

export type MealtimeTip = {
  id: string;
  text: string;
  createdAt: string;
};

export type MealFeeling = 'ate_comfortably' | 'a_few_bites' | 'tricky_today';

export type MealCheckIn = {
  id: string;
  dateISO: string;
  feeling: MealFeeling;
  savedAt: string;
  loggedBy: string;
};

export type FoodRecord = {
  childId: number;
  safeFoods: SafeFood[];
  mealtimeTips: MealtimeTip[];
  checkIns: MealCheckIn[];
  foodAllergies?: Allergy[];
  permissions?: { canEdit: boolean; canLogCheckIn: boolean };
};

export type FoodAllergyDraft = {
  name: string;
  severity: string;
  note: string;
};

const CHUNK = 1600;
const memory = new Map<number, FoodRecord>();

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
  return `ll.food.${childId}`;
}

export function localDay(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function emptyFood(childId: number): FoodRecord {
  return { childId, safeFoods: [], mealtimeTips: [], checkIns: [], foodAllergies: [], permissions: { canEdit: true, canLogCheckIn: true } };
}

function fromMapped(mapped: MappedFood): FoodRecord {
  return {
    childId: mapped.childId,
    safeFoods: mapped.safeFoods,
    mealtimeTips: mapped.mealtimeTips,
    checkIns: mapped.checkIns,
    foodAllergies: mapped.foodAllergies,
    permissions: mapped.permissions,
  };
}

async function cacheFoodRecord(record: FoodRecord): Promise<FoodRecord> {
  memory.set(record.childId, record);
  await writeChunked(storageKey(record.childId), record);
  return record;
}

async function readCachedFood(childId: number): Promise<FoodRecord | null> {
  const cached = memory.get(childId);
  if (cached?.childId === childId) return cached;
  const stored = await readChunked<FoodRecord>(storageKey(childId));
  if (stored?.childId === childId) {
    memory.set(childId, stored);
    return stored;
  }
  return null;
}

async function refreshFood(childId: number): Promise<FoodRecord> {
  return cacheFoodRecord(fromMapped(mapFood(await getFood(childId))));
}

export function peekFood(childId: number): FoodRecord | null {
  return memory.get(childId) ?? null;
}

export async function loadFood(child: ChildRead, signal?: AbortSignal): Promise<FoodRecord> {
  try {
    return cacheFoodRecord(fromMapped(mapFood(await getFood(child.id, signal))));
  } catch (error) {
    if (!canFallbackCareRead(error)) throw error;
    return (await readCachedFood(child.id)) ?? emptyFood(child.id);
  }
}

export async function saveFood(record: FoodRecord): Promise<FoodRecord> {
  return cacheFoodRecord(record);
}

function requireFood(childId: number): FoodRecord {
  return memory.get(childId) ?? emptyFood(childId);
}

function nowIso(): string {
  return new Date().toISOString();
}

function nid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

async function remoteOrLocal(
  _childId: number,
  remote: () => Promise<FoodRecord>,
  _local: (record: FoodRecord) => FoodRecord,
  itemId?: string,
): Promise<FoodRecord> {
  if (itemId !== undefined && !isServerId(itemId)) {
    throw new ApiError({
      status: 0,
      code: 'bad_request',
      message: 'This food item is not saved on the server yet.',
    });
  }
  return remote();
}

export function findDuplicateSafeFood(childId: number, name: string, exceptId?: string): SafeFood | null {
  const needle = name.trim().toLowerCase();
  if (!needle) return null;
  return (
    requireFood(childId).safeFoods.find((row) => row.id !== exceptId && row.name.trim().toLowerCase() === needle) ?? null
  );
}

export function duplicateSafeFoodFromError(error: unknown): SafeFood | null {
  if (!(error instanceof ApiError) || error.code !== 'duplicate_safe_food') return null;
  return parseSafeFoodPayload(error.payload?.existing);
}

export async function addSafeFood(childId: number, input: { name: string; note?: string }): Promise<FoodRecord> {
  const name = input.name.trim();
  if (!name) return requireFood(childId);
  const note = input.note?.trim() || undefined;
  return remoteOrLocal(
    childId,
    async () => {
      await createSafeFood(childId, { name, note });
      return refreshFood(childId);
    },
    (record) => {
      if (findDuplicateSafeFood(childId, name)) return record;
      const item: SafeFood = { id: nid('food'), name, note, createdAt: nowIso() };
      return { ...record, safeFoods: [...record.safeFoods, item] };
    },
  );
}

export async function updateSafeFood(
  childId: number,
  id: string,
  patch: { name?: string; note?: string },
): Promise<FoodRecord> {
  return remoteOrLocal(
    childId,
    async () => {
      await patchSafeFood(childId, id, {
        name: patch.name?.trim(),
        note: patch.note !== undefined ? patch.note.trim() || null : undefined,
      });
      return refreshFood(childId);
    },
    (record) => ({
      ...record,
      safeFoods: record.safeFoods.map((row) =>
        row.id === id
          ? {
              ...row,
              name: patch.name?.trim() || row.name,
              note: patch.note !== undefined ? patch.note.trim() || undefined : row.note,
            }
          : row,
      ),
    }),
    id,
  );
}

export async function removeSafeFood(
  childId: number,
  id: string,
): Promise<{ record: FoodRecord; deleted: SafeFood | null; index: number }> {
  const record = requireFood(childId);
  const index = record.safeFoods.findIndex((row) => row.id === id);
  const deleted = index >= 0 ? record.safeFoods[index] ?? null : null;
  if (!deleted) return { record, deleted: null, index: -1 };
  const next = await remoteOrLocal(
    childId,
    async () => {
      await deleteSafeFood(childId, id);
      return refreshFood(childId);
    },
    (current) => ({ ...current, safeFoods: current.safeFoods.filter((row) => row.id !== id) }),
    id,
  );
  return { record: next, deleted, index };
}

export async function restoreSafeFood(childId: number, item: SafeFood, index: number): Promise<FoodRecord> {
  return remoteOrLocal(
    childId,
    async () => {
      await createSafeFood(childId, { name: item.name, note: item.note });
      return refreshFood(childId);
    },
    (record) => {
      if (record.safeFoods.some((row) => row.id === item.id)) return record;
      const next = [...record.safeFoods];
      const at = Math.max(0, Math.min(index, next.length));
      next.splice(at, 0, item);
      return { ...record, safeFoods: next };
    },
  );
}

export async function addMealtimeTip(childId: number, text: string): Promise<FoodRecord> {
  const trimmed = text.trim();
  if (!trimmed) return requireFood(childId);
  return remoteOrLocal(
    childId,
    async () => {
      await createMealtimeTip(childId, { text: trimmed });
      return refreshFood(childId);
    },
    (record) => ({
      ...record,
      mealtimeTips: [...record.mealtimeTips, { id: nid('tip'), text: trimmed, createdAt: nowIso() }],
    }),
  );
}

export async function updateMealtimeTip(childId: number, id: string, text: string): Promise<FoodRecord> {
  const trimmed = text.trim();
  if (!trimmed) return requireFood(childId);
  return remoteOrLocal(
    childId,
    async () => {
      await patchMealtimeTip(childId, id, { text: trimmed });
      return refreshFood(childId);
    },
    (record) => ({
      ...record,
      mealtimeTips: record.mealtimeTips.map((row) => (row.id === id ? { ...row, text: trimmed } : row)),
    }),
    id,
  );
}

export async function removeMealtimeTip(
  childId: number,
  id: string,
): Promise<{ record: FoodRecord; deleted: MealtimeTip | null; index: number }> {
  const record = requireFood(childId);
  const index = record.mealtimeTips.findIndex((row) => row.id === id);
  const deleted = index >= 0 ? record.mealtimeTips[index] ?? null : null;
  if (!deleted) return { record, deleted: null, index: -1 };
  const next = await remoteOrLocal(
    childId,
    async () => {
      await deleteMealtimeTip(childId, id);
      return refreshFood(childId);
    },
    (current) => ({ ...current, mealtimeTips: current.mealtimeTips.filter((row) => row.id !== id) }),
    id,
  );
  return { record: next, deleted, index };
}

export async function restoreMealtimeTip(childId: number, item: MealtimeTip, index: number): Promise<FoodRecord> {
  return remoteOrLocal(
    childId,
    async () => {
      await createMealtimeTip(childId, { text: item.text });
      return refreshFood(childId);
    },
    (record) => {
      if (record.mealtimeTips.some((row) => row.id === item.id)) return record;
      const next = [...record.mealtimeTips];
      const at = Math.max(0, Math.min(index, next.length));
      next.splice(at, 0, item);
      return { ...record, mealtimeTips: next };
    },
  );
}

export async function saveMealCheckIn(childId: number, feeling: MealFeeling, loggedBy: string): Promise<FoodRecord> {
  return remoteOrLocal(
    childId,
    async () => {
      await putMealCheckIn(childId, localDay(), { feeling });
      return refreshFood(childId);
    },
    (record) => {
      const today = localDay();
      const existing = record.checkIns.find((row) => row.dateISO === today);
      const nextItem: MealCheckIn = {
        id: existing?.id ?? nid('check'),
        dateISO: today,
        feeling,
        savedAt: nowIso(),
        loggedBy,
      };
      const checkIns = existing
        ? record.checkIns.map((row) => (row.dateISO === today ? nextItem : row))
        : [nextItem, ...record.checkIns];
      return { ...record, checkIns };
    },
  );
}

export async function addFoodAllergy(
  child: ChildRead,
  _updatedBy: string,
  draft: FoodAllergyDraft,
): Promise<LighthouseRecord> {
  return addLighthouseAllergy(child.id, {
    name: draft.name.trim(),
    severity: draft.severity.trim(),
    note: draft.note.trim(),
    isFoodAllergy: true,
    isMedicineAllergy: false,
  });
}

export function foodAllergies(record: LighthouseRecord | null | undefined): Allergy[] {
  return (record?.allergies ?? []).filter((row) => row.isFoodAllergy);
}

export function foodAllergyTitle(allergy: Allergy): string {
  const label = /allerg/i.test(allergy.name) ? allergy.name : `${allergy.name} allergy`;
  return allergy.severity ? `${label} · ${allergy.severity}` : label;
}

export function feelingLabel(feeling: MealFeeling): string {
  if (feeling === 'ate_comfortably') return 'Ate comfortably';
  if (feeling === 'a_few_bites') return 'A few bites';
  return 'Tricky today';
}

export function formatClock(iso: string): string {
  const date = parseApiDate(iso);
  if (!date) return '';
  return date.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
}

export function formatCheckInDay(dateISO: string): string {
  const date = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(date.getTime())) return dateISO;
  if (dateISO === localDay()) return 'Today';
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function todayCheckIn(record: FoodRecord | null | undefined): MealCheckIn | null {
  const today = localDay();
  return record?.checkIns.find((row) => row.dateISO === today) ?? null;
}

export function recentCheckIns(record: FoodRecord | null | undefined): MealCheckIn[] {
  return [...(record?.checkIns ?? [])].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
}

export function foodGuideEmpty(record: FoodRecord | null | undefined): boolean {
  return !(record?.safeFoods.length || record?.mealtimeTips.length);
}

export function foodTileSubtitle(record: FoodRecord | null | undefined): string {
  const foods = record?.safeFoods.length ?? 0;
  const tips = record?.mealtimeTips.length ?? 0;
  if (!foods && !tips) return 'Safe foods & tips';
  return `${foods} safe ${foods === 1 ? 'food' : 'foods'} · ${tips} ${tips === 1 ? 'tip' : 'tips'}`;
}

export function foodShareFoods(record: FoodRecord | null | undefined): string[] {
  return (record?.safeFoods ?? []).map((row) => row.name);
}

export function foodShareTip(record: FoodRecord | null | undefined): string {
  return record?.mealtimeTips[0]?.text ?? '';
}

export function starterFoods(age?: number | null): string[] {
  if (typeof age === 'number' && age <= 3) {
    return ['Soft banana', 'Plain yoghurt', 'Mashed avocado', 'Toast fingers'];
  }
  return ['Plain pasta', 'Peeled apple', 'Toast fingers', 'Cheese crackers'];
}

export function starterHeading(age?: number | null): string {
  return typeof age === 'number' && age <= 3 ? 'QUICK STARTER FOODS FOR TODDLERS' : 'QUICK STARTER FOODS';
}

export function useFood() {
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  return useQuery({
    queryKey: keys.food(childId),
    queryFn: ({ signal }) => loadFood(activeChild!, signal),
    enabled: childId > 0 && Boolean(activeChild),
  });
}

export function useSaveFood() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveFood,
    onSuccess: (record) => {
      client.setQueryData(keys.food(record.childId), record);
    },
  });
}

export function useFoodCache() {
  const client = useQueryClient();
  return (record: FoodRecord) => {
    client.setQueryData(keys.food(record.childId), record);
  };
}

export function useInvalidateFoodAllergy() {
  const client = useQueryClient();
  return (childId: number) => invalidateAllergyQueries(client, childId);
}
