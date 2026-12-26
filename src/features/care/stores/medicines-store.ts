import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { isServerId } from '@/api/endpoints/care-lighthouse';
import {
  archiveMedicine,
  createMedicine,
  deleteDose,
  getMedicines,
  logDose,
  mapDoseLog,
  mapMedicines,
  medicineWriteBody,
  parseDoseLogPayload,
  patchMedicine,
  type MappedMedicines,
} from '@/api/endpoints/care-medicines';
import { ApiError, isOffline } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { canFallbackCareRead } from '@/features/care/lib/care-fallback';
import { parseApiDate } from '@/utils/when';
import type { Allergy, LighthouseRecord } from '@/features/care/stores/lighthouse-store';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { useSession } from '@/providers/session-provider';

export type ScheduleType = 'daily' | 'as_needed';
export type SyncStatus = 'synced' | 'queued' | 'error';

export type Medicine = {
  id: string;
  childId: number;
  name: string;
  dose: string;
  scheduleType: ScheduleType;
  scheduledTime?: string;
  maxIn24h: number;
  prescribedBy?: string;
  notifyParents: boolean;
  showOnLighthouse: boolean;
  archived: boolean;
  iconKey: string;
};

export type DoseLog = {
  id: string;
  medicineId: string;
  childId: number;
  dose: string;
  loggedAt: string;
  loggedBy: string;
  syncStatus: SyncStatus;
};

export type SyncIssue = {
  medicineName: string;
  message: string;
};

export type MedicinesRecord = {
  childId: number;
  medicines: Medicine[];
  logs: DoseLog[];
  syncIssue: SyncIssue | null;
  medicineAllergies?: Allergy[];
  permissions?: { canEdit: boolean; canLogMedicines: boolean };
};

export type DoseSafety = {
  blocked: boolean;
  title: string;
  body: string;
  parentName: string;
  lastLog: DoseLog | null;
};

const CHUNK = 1600;
const memory = new Map<number, MedicinesRecord>();
const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;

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
  return `ll.medicines.${childId}`;
}

export function emptyMedicines(childId: number): MedicinesRecord {
  return {
    childId,
    medicines: [],
    logs: [],
    syncIssue: null,
    medicineAllergies: [],
    permissions: { canEdit: true, canLogMedicines: true },
  };
}

function fromMapped(mapped: MappedMedicines, previous?: MedicinesRecord | null): MedicinesRecord {
  const queued = (previous?.logs ?? []).filter((row) => row.syncStatus === 'queued' || row.syncStatus === 'error');
  const serverIds = new Set(mapped.logs.map((row) => row.id));
  return {
    childId: mapped.childId,
    medicines: mapped.medicines,
    logs: [...queued.filter((row) => !serverIds.has(row.id)), ...mapped.logs],
    syncIssue: previous?.syncIssue ?? null,
    medicineAllergies: mapped.medicineAllergies,
    permissions: mapped.permissions,
  };
}

async function cacheMedicines(record: MedicinesRecord): Promise<MedicinesRecord> {
  memory.set(record.childId, record);
  await writeChunked(storageKey(record.childId), record);
  return record;
}

async function readCachedMedicines(childId: number): Promise<MedicinesRecord | null> {
  const cached = memory.get(childId);
  if (cached?.childId === childId) return cached;
  const stored = await readChunked<MedicinesRecord>(storageKey(childId));
  if (stored?.childId === childId) {
    memory.set(childId, stored);
    return stored;
  }
  return null;
}

function canFallback(error: unknown): boolean {
  return isOffline(error) || (error instanceof ApiError && error.status === 0);
}

async function refreshMedicines(childId: number, previous?: MedicinesRecord | null): Promise<MedicinesRecord> {
  return cacheMedicines(fromMapped(mapMedicines(await getMedicines(childId)), previous ?? memory.get(childId)));
}

function medicineChanged(before: Medicine, after: Medicine): boolean {
  return (
    before.name !== after.name ||
    before.dose !== after.dose ||
    before.scheduleType !== after.scheduleType ||
    before.scheduledTime !== after.scheduledTime ||
    before.maxIn24h !== after.maxIn24h ||
    before.prescribedBy !== after.prescribedBy ||
    before.notifyParents !== after.notifyParents ||
    before.showOnLighthouse !== after.showOnLighthouse ||
    before.iconKey !== after.iconKey ||
    before.archived !== after.archived
  );
}

async function replayQueued(record: MedicinesRecord): Promise<MedicinesRecord> {
  const queued = record.logs.filter((row) => row.syncStatus === 'queued');
  if (!queued.length) return record;
  let next = record;
  for (const row of queued) {
    try {
      const saved = mapDoseLog(
        await logDose(record.childId, row.medicineId, {
          dose: row.dose,
          logged_at: row.loggedAt,
        }),
      );
      next = {
        ...next,
        logs: [saved, ...next.logs.filter((item) => item.id !== row.id)],
      };
    } catch (error) {
      if (error instanceof ApiError && error.code === 'double_dose_warning') {
        const last = parseDoseLogPayload(error.payload?.last_log);
        const medicine = next.medicines.find((item) => item.id === row.medicineId);
        next = {
          ...next,
          logs: next.logs.map((item) => (item.id === row.id ? { ...item, syncStatus: 'error' } : item)),
          syncIssue: {
            medicineName: medicine?.name ?? 'Medicine',
            message:
              typeof error.payload?.reason === 'string'
                ? `${medicine?.name ?? 'This medicine'} needs a check before that queued dose can sync.`
                : error.message,
          },
        };
        if (last) {
          next = {
            ...next,
            logs: [last, ...next.logs.filter((item) => item.id !== last.id)],
          };
        }
        continue;
      }
      if (canFallback(error)) return cacheMedicines(next);
      throw error;
    }
  }
  return refreshMedicines(record.childId, next);
}

export function peekMedicines(childId: number): MedicinesRecord | null {
  return memory.get(childId) ?? null;
}

export async function loadMedicines(child: ChildRead, online: boolean, signal?: AbortSignal): Promise<MedicinesRecord> {
  const previous = (await readCachedMedicines(child.id)) ?? emptyMedicines(child.id);
  try {
    const mapped = fromMapped(mapMedicines(await getMedicines(child.id, signal)), previous);
    const cached = await cacheMedicines(mapped);
    if (online) return replayQueued(cached);
    return cached;
  } catch (error) {
    if (!canFallbackCareRead(error)) throw error;
    return previous.childId === child.id ? previous : emptyMedicines(child.id);
  }
}

export async function saveMedicines(record: MedicinesRecord): Promise<MedicinesRecord> {
  const previous = (await readCachedMedicines(record.childId)) ?? emptyMedicines(record.childId);
  try {
    const prevMeds = new Map(previous.medicines.map((row) => [row.id, row]));
    const nextIds = new Set(record.medicines.map((row) => row.id));
    for (const row of previous.medicines) {
      if (!nextIds.has(row.id) && isServerId(row.id) && !row.archived) {
        await archiveMedicine(record.childId, row.id);
      }
    }
    for (const row of record.medicines) {
      const before = prevMeds.get(row.id);
      if (!before || !isServerId(row.id)) {
        await createMedicine(record.childId, medicineWriteBody(row));
        continue;
      }
      if (row.archived && !before.archived) {
        await archiveMedicine(record.childId, row.id);
        continue;
      }
      if (medicineChanged(before, row)) {
        await patchMedicine(record.childId, row.id, {
          ...medicineWriteBody(row),
          archived: row.archived,
        });
      }
    }

    const prevLogs = new Map(previous.logs.map((row) => [row.id, row]));
    const nextLogIds = new Set(record.logs.map((row) => row.id));
    for (const row of previous.logs) {
      if (!nextLogIds.has(row.id) && isServerId(row.id)) {
        await deleteDose(record.childId, row.medicineId, row.id);
      }
    }

    let working = { ...record };
    for (const row of record.logs) {
      if (prevLogs.has(row.id) && row.syncStatus !== 'queued') continue;
      if (isServerId(row.id) && row.syncStatus === 'synced') continue;
      try {
        const saved = mapDoseLog(
          await logDose(record.childId, row.medicineId, {
            dose: row.dose,
            logged_at: row.loggedAt,
          }),
        );
        working = { ...working, logs: [saved, ...working.logs.filter((item) => item.id !== row.id)] };
      } catch (error) {
        if (canFallback(error)) {
          working = {
            ...working,
            logs: working.logs.map((item) => (item.id === row.id ? { ...item, syncStatus: 'queued' } : item)),
          };
          return cacheMedicines(working);
        }
        if (error instanceof ApiError && error.code === 'double_dose_warning') {
          const medicine = working.medicines.find((item) => item.id === row.medicineId);
          working = {
            ...working,
            logs: working.logs.filter((item) => item.id !== row.id),
            syncIssue: {
              medicineName: medicine?.name ?? 'Medicine',
              message: error.message,
            },
          };
          throw error;
        }
        throw error;
      }
    }

    if (record.syncIssue === null && previous.syncIssue) {
      working = { ...working, syncIssue: null };
    }
    const refreshed = await refreshMedicines(record.childId, working);
    return replayQueued({ ...refreshed, syncIssue: record.syncIssue === null ? null : refreshed.syncIssue });
  } catch (error) {
    if (canFallback(error)) return cacheMedicines(record);
    throw error;
  }
}

export async function logMedicineDose(
  childId: number,
  input: {
    medicine: Medicine;
    loggedAt: string;
    loggedBy: string;
    force?: boolean;
    online: boolean;
  },
): Promise<MedicinesRecord> {
  const previous = (await readCachedMedicines(childId)) ?? emptyMedicines(childId);
  if (!input.online) {
    const queued: DoseLog = {
      id: newLogId(),
      medicineId: input.medicine.id,
      childId,
      dose: input.medicine.dose,
      loggedAt: input.loggedAt,
      loggedBy: input.loggedBy,
      syncStatus: 'queued',
    };
    return cacheMedicines({ ...previous, logs: [queued, ...previous.logs] });
  }
  try {
    await logDose(childId, input.medicine.id, {
      dose: input.medicine.dose,
      logged_at: input.loggedAt,
      force: input.force ?? false,
    });
    return refreshMedicines(childId, previous);
  } catch (error) {
    if (canFallback(error)) {
      const queued: DoseLog = {
        id: newLogId(),
        medicineId: input.medicine.id,
        childId,
        dose: input.medicine.dose,
        loggedAt: input.loggedAt,
        loggedBy: input.loggedBy,
        syncStatus: 'queued',
      };
      return cacheMedicines({ ...previous, logs: [queued, ...previous.logs] });
    }
    throw error;
  }
}

export async function undoMedicineDose(childId: number, logId: string): Promise<MedicinesRecord> {
  const previous = (await readCachedMedicines(childId)) ?? emptyMedicines(childId);
  const log = previous.logs.find((row) => row.id === logId);
  if (!log) return previous;
  if (!isServerId(log.id) || log.syncStatus === 'queued') {
    return cacheMedicines({ ...previous, logs: previous.logs.filter((row) => row.id !== logId) });
  }
  await deleteDose(childId, log.medicineId, log.id);
  return refreshMedicines(childId, previous);
}

export function doseWarningFromError(error: unknown, medicine: Medicine): DoseSafety | null {
  if (!(error instanceof ApiError) || error.code !== 'double_dose_warning') return null;
  const last = parseDoseLogPayload(error.payload?.last_log);
  const reason = typeof error.payload?.reason === 'string' ? error.payload.reason : '';
  const parentName = last?.loggedBy || 'a parent';
  if (reason === 'max_24h_reached') {
    return {
      blocked: true,
      title: 'Daily limit reached',
      body: last
        ? `${last.loggedBy} logged ${last.dose} of ${medicine.name} at ${formatClock(last.loggedAt)} today. Check with ${last.loggedBy} before giving another dose.`
        : error.message,
      parentName,
      lastLog: last,
    };
  }
  const mins = last ? Math.max(1, Math.round((Date.now() - +new Date(last.loggedAt)) / 60000)) : 0;
  return {
    blocked: true,
    title: mins > 0 && mins < 60 ? `Already given ${mins} ${mins === 1 ? 'min' : 'mins'} ago` : 'Already given recently',
    body: last
      ? `${last.loggedBy} logged ${last.dose} of ${medicine.name} at ${formatClock(last.loggedAt)} today. Check with ${last.loggedBy} before giving another dose.`
      : error.message,
    parentName,
    lastLog: last,
  };
}

export function activeMedicines(record: MedicinesRecord | null | undefined): Medicine[] {
  return (record?.medicines ?? []).filter((row) => !row.archived);
}

export function lighthouseMedicines(record: MedicinesRecord | null | undefined): Medicine[] {
  return activeMedicines(record).filter((row) => row.showOnLighthouse);
}

export function medicinesSummaryLine(record: MedicinesRecord | null | undefined): string {
  const shown = lighthouseMedicines(record);
  if (!shown.length) return 'No medicines logged yet';
  return shown
    .map((row) => (row.scheduleType === 'daily' && row.scheduledTime ? `${row.name} at ${row.scheduledTime}` : row.name))
    .join(' · ');
}

export function medicinesTileSubtitle(record: MedicinesRecord | null | undefined): string {
  const active = activeMedicines(record);
  if (!active.length) return 'Add a medicine';
  return active
    .map((row) => (/paracetamol/i.test(row.name) ? 'paracetamol' : row.name))
    .join(' & ');
}

export function todayLogs(record: MedicinesRecord | null | undefined, medicineId?: string): DoseLog[] {
  const today = localDay(new Date());
  return (record?.logs ?? [])
    .filter((row) => localDay(new Date(row.loggedAt)) === today && (!medicineId || row.medicineId === medicineId))
    .sort((a, b) => +new Date(b.loggedAt) - +new Date(a.loggedAt));
}

export function logsInLast24h(record: MedicinesRecord | null | undefined, medicineId: string, at = new Date()): DoseLog[] {
  const start = at.getTime() - 24 * 60 * 60 * 1000;
  return (record?.logs ?? [])
    .filter((row) => row.medicineId === medicineId && +new Date(row.loggedAt) >= start && +new Date(row.loggedAt) <= at.getTime())
    .sort((a, b) => +new Date(b.loggedAt) - +new Date(a.loggedAt));
}

export function localDay(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatClock(iso: string): string {
  const date = parseApiDate(iso);
  if (!date) return '';
  return date
    .toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(' ', ' ')
    .toLowerCase();
}

export function formatHistoryWhen(iso: string): string {
  const date = parseApiDate(iso);
  if (!date) return '';
  const day = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day} · ${formatClock(iso)}`;
}

export function formatTodayHeading(date = new Date()): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
}

export function medicineLine(medicine: Medicine): string {
  if (medicine.scheduleType === 'daily') {
    return `${medicine.dose} · every day at ${medicine.scheduledTime || 'a set time'}`;
  }
  return `${medicine.dose} · as needed · max ${medicine.maxIn24h} in 24h`;
}

export function filterLabel(name: string): string {
  return /paracetamol/i.test(name) ? 'Paracetamol' : name;
}

export function medicineAllergies(record: LighthouseRecord | null | undefined): Allergy[] {
  return (record?.allergies ?? []).filter((row) => row.isMedicineAllergy);
}

export function allergyBannerTitle(allergy: Allergy): string {
  return allergy.severity ? `Allergic to ${allergy.name} · ${allergy.severity}` : `Allergic to ${allergy.name}`;
}

export function parentNames(record: LighthouseRecord | null | undefined): string {
  const names = (record?.emergencyContacts ?? []).map((row) => row.name).filter(Boolean);
  if (names.length >= 2) return `${names[0]} & ${names[1]}`;
  if (names.length === 1) return names[0] ?? 'parents';
  return 'parents';
}

export function contactPhone(record: LighthouseRecord | null | undefined, name: string): string {
  const match = (record?.emergencyContacts ?? []).find((row) => row.name.toLowerCase() === name.toLowerCase());
  return match?.phone || record?.emergencyContacts[0]?.phone || '';
}

export function doseSafety(
  record: MedicinesRecord,
  medicine: Medicine,
  at = new Date(),
): DoseSafety {
  const recent = (record.logs ?? [])
    .filter((row) => row.medicineId === medicine.id)
    .sort((a, b) => +new Date(b.loggedAt) - +new Date(a.loggedAt));
  const last = recent[0] ?? null;
  const in24h = logsInLast24h(record, medicine.id, at);
  const today = todayLogs(record, medicine.id);
  const parentName = last?.loggedBy || 'a parent';

  if (medicine.scheduleType === 'daily' && today.length > 0 && last) {
    const mins = Math.max(1, Math.round((at.getTime() - +new Date(last.loggedAt)) / 60000));
    return {
      blocked: true,
      title: mins < 60 ? `Already given ${mins} ${mins === 1 ? 'min' : 'mins'} ago` : 'Already given today',
      body: `${last.loggedBy} logged ${last.dose} of ${medicine.name} at ${formatClock(last.loggedAt)} today. Check with ${last.loggedBy} before giving another dose.`,
      parentName: last.loggedBy,
      lastLog: last,
    };
  }

  if (medicine.scheduleType === 'as_needed' && in24h.length >= medicine.maxIn24h && last) {
    return {
      blocked: true,
      title: 'Daily limit reached',
      body: `${last.loggedBy} logged ${last.dose} of ${medicine.name} at ${formatClock(last.loggedAt)} today. Check with ${last.loggedBy} before giving another dose.`,
      parentName: last.loggedBy,
      lastLog: last,
    };
  }

  if (last && at.getTime() - +new Date(last.loggedAt) < FOUR_HOURS_MS && at.getTime() >= +new Date(last.loggedAt)) {
    const mins = Math.max(1, Math.round((at.getTime() - +new Date(last.loggedAt)) / 60000));
    return {
      blocked: true,
      title: `Already given ${mins} ${mins === 1 ? 'min' : 'mins'} ago`,
      body: `${last.loggedBy} logged ${last.dose} of ${medicine.name} at ${formatClock(last.loggedAt)} today. Check with ${last.loggedBy} before giving another dose.`,
      parentName: last.loggedBy,
      lastLog: last,
    };
  }

  return { blocked: false, title: '', body: '', parentName, lastLog: last };
}

export function newMedicineId(): string {
  return nid('med');
}

export function newLogId(): string {
  return nid('log');
}

export function useMedicines() {
  const { activeChild } = useSession();
  const online = useOnline();
  const client = useQueryClient();
  const childId = activeChild?.id ?? 0;
  const query = useQuery({
    queryKey: keys.medicines(childId),
    queryFn: ({ signal }) => loadMedicines(activeChild!, online, signal),
    enabled: childId > 0 && Boolean(activeChild),
  });

  useEffect(() => {
    if (!online || childId < 1 || !activeChild) return;
    void loadMedicines(activeChild, true)
      .then((record) => {
        client.setQueryData(keys.medicines(childId), record);
      })
      .catch(() => undefined);
  }, [activeChild, childId, client, online]);

  return query;
}

export function useSaveMedicines() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveMedicines,
    onSuccess: (record) => {
      client.setQueryData(keys.medicines(record.childId), record);
    },
  });
}

export function useMedicinesCache() {
  const client = useQueryClient();
  return (record: MedicinesRecord) => {
    client.setQueryData(keys.medicines(record.childId), record);
  };
}
