import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import {
  careAllergySchema,
  careDeletedSchema,
  careItemId,
  carePermissionsSchema,
  mapAllergy,
  mapPermissions,
  type MappedAllergy,
} from '@/api/endpoints/care-lighthouse';

const omittedString = z.string().nullable().optional();

export const medicineSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int(),
  name: z.string(),
  dose: z.string(),
  schedule_type: z.enum(['daily', 'as_needed']),
  scheduled_time: omittedString,
  max_in_24h: z.number().int(),
  prescribed_by: omittedString,
  notify_parents: z.boolean(),
  show_on_lighthouse: z.boolean(),
  archived: z.boolean(),
  icon_key: z.string(),
  created_at: omittedString,
  updated_at: omittedString,
});

export const doseLogSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int(),
  medicine_id: z.number().int(),
  dose: z.string(),
  logged_at: omittedString,
  logged_by_id: z.number().int().nullable().optional(),
  logged_by_name: z.string().optional(),
  created_at: omittedString,
});

export const medicinesReadSchema = z.object({
  child_id: z.number().int(),
  medicines: z.array(medicineSchema),
  logs: z.array(doseLogSchema),
  medicine_allergies: z.array(careAllergySchema),
  permissions: carePermissionsSchema,
});

export type MedicineRead = z.infer<typeof medicineSchema>;
export type DoseLogRead = z.infer<typeof doseLogSchema>;
export type MedicinesRead = z.infer<typeof medicinesReadSchema>;

export type MappedMedicine = {
  id: string;
  childId: number;
  name: string;
  dose: string;
  scheduleType: MedicineRead['schedule_type'];
  scheduledTime?: string;
  maxIn24h: number;
  prescribedBy?: string;
  notifyParents: boolean;
  showOnLighthouse: boolean;
  archived: boolean;
  iconKey: string;
};

export type MappedDoseLog = {
  id: string;
  medicineId: string;
  childId: number;
  dose: string;
  loggedAt: string;
  loggedBy: string;
  syncStatus: 'synced' | 'queued' | 'error';
};

export type MappedMedicines = {
  childId: number;
  medicines: MappedMedicine[];
  logs: MappedDoseLog[];
  medicineAllergies: MappedAllergy[];
  permissions: { canEdit: boolean; canLogMedicines: boolean };
};

export type MedicineWriteBody = {
  name: string;
  dose: string;
  schedule_type: MedicineRead['schedule_type'];
  scheduled_time?: string | null;
  max_in_24h: number;
  prescribed_by?: string | null;
  notify_parents: boolean;
  show_on_lighthouse: boolean;
  icon_key: string;
};

export type DoseWriteBody = {
  dose?: string;
  logged_at?: string;
  force?: boolean;
};

export function mapMedicine(row: MedicineRead): MappedMedicine {
  return {
    id: String(row.id),
    childId: row.child_id,
    name: row.name,
    dose: row.dose,
    scheduleType: row.schedule_type,
    scheduledTime: row.scheduled_time ?? undefined,
    maxIn24h: row.max_in_24h,
    prescribedBy: row.prescribed_by ?? undefined,
    notifyParents: row.notify_parents,
    showOnLighthouse: row.show_on_lighthouse,
    archived: row.archived,
    iconKey: row.icon_key,
  };
}

export function mapDoseLog(row: DoseLogRead): MappedDoseLog {
  return {
    id: String(row.id),
    medicineId: String(row.medicine_id),
    childId: row.child_id,
    dose: row.dose,
    loggedAt: row.logged_at ?? '',
    loggedBy: row.logged_by_name ?? '',
    syncStatus: 'synced',
  };
}

export function mapMedicines(row: MedicinesRead): MappedMedicines {
  return {
    childId: row.child_id,
    medicines: row.medicines.map(mapMedicine),
    logs: row.logs.map(mapDoseLog),
    medicineAllergies: row.medicine_allergies.map(mapAllergy),
    permissions: mapPermissions(row.permissions),
  };
}

export function parseDoseLogPayload(raw: unknown): MappedDoseLog | null {
  const parsed = doseLogSchema.safeParse(raw);
  return parsed.success ? mapDoseLog(parsed.data) : null;
}

export function medicineWriteBody(medicine: MappedMedicine): MedicineWriteBody {
  return {
    name: medicine.name,
    dose: medicine.dose,
    schedule_type: medicine.scheduleType,
    scheduled_time: medicine.scheduledTime ?? null,
    max_in_24h: medicine.maxIn24h,
    prescribed_by: medicine.prescribedBy ?? null,
    notify_parents: medicine.notifyParents,
    show_on_lighthouse: medicine.showOnLighthouse,
    icon_key: medicine.iconKey,
  };
}

function medicinesPath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/medicines`;
}

export function getMedicines(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', medicinesPath(childId), { schema: medicinesReadSchema, signal });
}

export function createMedicine(childId: number, body: MedicineWriteBody, signal?: AbortSignal) {
  return apiFetch('POST', medicinesPath(childId), { body, schema: medicineSchema, signal });
}

export function patchMedicine(
  childId: number,
  medicineId: string | number,
  body: Partial<MedicineWriteBody> & { archived?: boolean },
  signal?: AbortSignal,
) {
  return apiFetch('PATCH', `${medicinesPath(childId)}/${careItemId(medicineId)}`, {
    body,
    schema: medicineSchema,
    signal,
  });
}

export function archiveMedicine(childId: number, medicineId: string | number, signal?: AbortSignal) {
  return apiFetch('DELETE', `${medicinesPath(childId)}/${careItemId(medicineId)}`, {
    schema: medicineSchema,
    signal,
  });
}

export function logDose(
  childId: number,
  medicineId: string | number,
  body: DoseWriteBody,
  signal?: AbortSignal,
) {
  return apiFetch('POST', `${medicinesPath(childId)}/${careItemId(medicineId)}/doses`, {
    body,
    schema: doseLogSchema,
    signal,
  });
}

export function deleteDose(
  childId: number,
  medicineId: string | number,
  logId: string | number,
  signal?: AbortSignal,
) {
  return apiFetch('DELETE', `${medicinesPath(childId)}/${careItemId(medicineId)}/doses/${careItemId(logId)}`, {
    schema: careDeletedSchema,
    signal,
  });
}
