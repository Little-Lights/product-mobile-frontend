import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { carePermissionsSchema, mapPermissions } from '@/api/endpoints/care-lighthouse';

const omittedString = z.string().nullable().optional();

const calmSignSchema = z.object({
  id: z.string().optional(),
  label: z.string(),
  icon: omittedString,
});

const calmHelpSchema = z.object({
  id: z.string().optional(),
  title: z.string(),
  detail: z.string().optional(),
  child_caption: z.string().optional(),
  icon: omittedString,
  show_on_pip: z.boolean().optional(),
});

const calmPhraseSchema = z.object({
  id: z.string().optional(),
  phrase: z.string(),
});

export const calmPlanReadSchema = z.object({
  child_id: z.number().int(),
  signs: z.array(calmSignSchema),
  what_helps: z.array(calmHelpSchema),
  try_saying: z.array(calmPhraseSchema),
  please_dont: z.string(),
  updated_at: omittedString,
  permissions: carePermissionsSchema,
});

export const calmPlanPipItemSchema = z.object({
  id: z.union([z.string(), z.number()]).nullable().optional(),
  title: z.string(),
  child_caption: z.string(),
  icon: omittedString,
});

export const calmPlanPipReadSchema = z.object({
  child_id: z.number().int(),
  items: z.array(calmPlanPipItemSchema),
});

export type CalmPlanRead = z.infer<typeof calmPlanReadSchema>;
export type CalmPlanPipRead = z.infer<typeof calmPlanPipReadSchema>;

export type MappedCalmSign = { id: string; label: string; icon?: string };
export type MappedWhatHelps = {
  id: string;
  title: string;
  detail: string;
  childCaption: string;
  icon?: string;
  showOnPip: boolean;
};
export type MappedTrySaying = { id: string; phrase: string };

export type MappedCalmPlan = {
  childId: number;
  signs: MappedCalmSign[];
  whatHelps: MappedWhatHelps[];
  trySaying: MappedTrySaying[];
  pleaseDont: string;
  permissions: { canEdit: boolean; canLogMedicines: boolean };
};

export type CalmPlanPatchBody = {
  signs?: { id?: string; label: string; icon?: string | null }[];
  what_helps?: {
    id?: string;
    title: string;
    detail: string;
    child_caption: string;
    icon?: string | null;
    show_on_pip: boolean;
  }[];
  try_saying?: { id?: string; phrase: string }[];
  please_dont?: string;
};

export function mapCalmPlan(row: CalmPlanRead): MappedCalmPlan {
  return {
    childId: row.child_id,
    signs: row.signs.map((item, index) => ({
      id: item.id || `sign-${index + 1}`,
      label: item.label,
      icon: item.icon ?? undefined,
    })),
    whatHelps: row.what_helps.map((item, index) => ({
      id: item.id || `help-${index + 1}`,
      title: item.title,
      detail: item.detail ?? '',
      childCaption: item.child_caption ?? '',
      icon: item.icon ?? undefined,
      showOnPip: Boolean(item.show_on_pip),
    })),
    trySaying: row.try_saying.map((item, index) => ({
      id: item.id || `say-${index + 1}`,
      phrase: item.phrase,
    })),
    pleaseDont: row.please_dont,
    permissions: mapPermissions(row.permissions),
  };
}

export function mapCalmPlanPip(row: CalmPlanPipRead): MappedCalmPlan {
  return {
    childId: row.child_id,
    signs: [],
    whatHelps: row.items.map((item, index) => ({
      id: item.id != null ? String(item.id) : `help-${index + 1}`,
      title: item.title,
      detail: '',
      childCaption: item.child_caption,
      icon: item.icon ?? undefined,
      showOnPip: true,
    })),
    trySaying: [],
    pleaseDont: '',
    permissions: { canEdit: false, canLogMedicines: false },
  };
}

export function calmPlanPatchBody(record: {
  signs: MappedCalmSign[];
  whatHelps: MappedWhatHelps[];
  trySaying: MappedTrySaying[];
  pleaseDont: string;
}): CalmPlanPatchBody {
  return {
    signs: record.signs.map((row) => ({ id: row.id, label: row.label, icon: row.icon ?? null })),
    what_helps: record.whatHelps.map((row) => ({
      id: row.id,
      title: row.title,
      detail: row.detail,
      child_caption: row.childCaption,
      icon: row.icon ?? null,
      show_on_pip: row.showOnPip,
    })),
    try_saying: record.trySaying.map((row) => ({ id: row.id, phrase: row.phrase })),
    please_dont: record.pleaseDont,
  };
}

function calmPlanPath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/calm-plan`;
}

export function getCalmPlan(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', calmPlanPath(childId), { schema: calmPlanReadSchema, signal });
}

export function patchCalmPlan(childId: number, body: CalmPlanPatchBody, signal?: AbortSignal) {
  return apiFetch('PATCH', calmPlanPath(childId), { body, schema: calmPlanReadSchema, signal });
}

export function getCalmPlanPip(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', `${calmPlanPath(childId)}/pip`, { schema: calmPlanPipReadSchema, signal });
}
