import { z } from 'zod';

import { apiFetch } from '@/api/client';
import { assertApiConfig } from '@/api/config';
import { pathId } from '@/api/ids';
import { careItemId } from '@/api/endpoints/care-lighthouse';

const omittedString = z.string().nullable().optional();

export const shareSectionKeySchema = z.enum([
  'about',
  'talks',
  'medical',
  'food',
  'calm',
  'daily',
  'medicines',
  'allergies',
  'seizure',
]);

export const shareReadSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int(),
  recipient: z.string(),
  expiry: z.enum(['24h', '7d', 'until-revoked']),
  sections: z.record(z.string(), z.boolean()).optional(),
  expires_at: omittedString,
  revoked_at: omittedString,
  is_active: z.boolean(),
  view_count: z.number().int().optional(),
  last_opened_at: omittedString,
  created_at: omittedString,
  created_by_name: z.string().optional(),
  token: omittedString,
  url: omittedString,
});

export const shareListSchema = z.object({
  child_id: z.number().int(),
  shares: z.array(shareReadSchema),
});

export const publicShareSchema = z.object({
  child: z.object({
    first_name: z.string(),
    age: z.number().int().nullable().optional(),
    avatar_art_id: omittedString,
  }),
  recipient: z.string(),
  expires_at: omittedString,
  updated_at: omittedString,
  sections: z.record(z.string(), z.unknown()),
});

export const careSearchHitSchema = z.object({
  kind: z.string(),
  id: z.union([z.number().int(), z.string()]),
  title: z.string(),
  detail: z.string().optional(),
});

export const careSearchSchema = z.object({
  child_id: z.number().int(),
  q: z.string(),
  results: z.array(careSearchHitSchema),
});

export type ShareRead = z.infer<typeof shareReadSchema>;
export type ShareList = z.infer<typeof shareListSchema>;
export type PublicShareRead = z.infer<typeof publicShareSchema>;
export type CareSearchHit = z.infer<typeof careSearchHitSchema>;
export type CareSearchRead = z.infer<typeof careSearchSchema>;

export type ShareWrite = {
  recipient: string;
  expiry: ShareRead['expiry'];
  sections: Record<string, boolean>;
};

export type SharePatch = Partial<ShareWrite>;

export type MappedShare = {
  id: string;
  childId: number;
  recipient: string;
  expiry: ShareRead['expiry'];
  sections: Record<'about' | 'talks' | 'medical' | 'food' | 'calm' | 'daily' | 'medicines' | 'allergies' | 'seizure', boolean>;
  createdAt: string;
  createdBy: string;
  revoked?: boolean;
  revokedAt?: string;
  expiresLabel?: string;
  activityLabel?: string;
  token?: string;
  url?: string;
};

const SECTION_KEYS = ['about', 'talks', 'medical', 'food', 'calm', 'daily', 'medicines', 'allergies', 'seizure'] as const;

function expiryLabel(expiresAt: string | null | undefined, expiry: ShareRead['expiry']): string {
  if (expiry === 'until-revoked') return 'Until revoked';
  if (!expiresAt) return expiry === '24h' ? 'Expires in 24 hours' : 'Expires in 7 days';
  const when = new Date(expiresAt);
  if (Number.isNaN(when.getTime())) return expiry === '24h' ? 'Expires in 24 hours' : 'Expires in 7 days';
  return `Expires ${when.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`;
}

function activityLabel(row: ShareRead): string {
  if (row.revoked_at || !row.is_active) return 'Revoked';
  const views = row.view_count ?? 0;
  if (!views) return 'Not opened yet';
  if (views === 1) return 'Viewed once';
  return `Viewed ${views} times`;
}

export function mapShare(row: ShareRead): MappedShare {
  const sections = {
    about: false,
    talks: false,
    medical: false,
    food: false,
    calm: false,
    daily: false,
    medicines: false,
    allergies: false,
    seizure: false,
  };
  for (const key of SECTION_KEYS) {
    sections[key] = Boolean(row.sections?.[key]);
  }
  return {
    id: String(row.id),
    childId: row.child_id,
    recipient: row.recipient,
    expiry: row.expiry,
    sections,
    createdAt: row.created_at ?? '',
    createdBy: row.created_by_name ?? '',
    revoked: Boolean(row.revoked_at) || !row.is_active,
    revokedAt: row.revoked_at ?? undefined,
    expiresLabel: expiryLabel(row.expires_at, row.expiry),
    activityLabel: activityLabel(row),
    token: row.token ?? undefined,
    url: row.url ?? undefined,
  };
}

export function shareLinkUrl(token: string): string {
  return `${assertApiConfig()}/share/${encodeURIComponent(token)}`;
}

function sharesPath(childId: number): string {
  return `/api/care/children/${pathId(childId)}/shares`;
}

export function listShares(childId: number, signal?: AbortSignal) {
  return apiFetch('GET', sharesPath(childId), { schema: shareListSchema, signal });
}

export function createShare(childId: number, body: ShareWrite, signal?: AbortSignal) {
  return apiFetch('POST', sharesPath(childId), { body, schema: shareReadSchema, signal });
}

export function patchShare(childId: number, shareId: string | number, body: SharePatch, signal?: AbortSignal) {
  return apiFetch('PATCH', `${sharesPath(childId)}/${careItemId(shareId)}`, {
    body,
    schema: shareReadSchema,
    signal,
  });
}

export function revokeShareLink(childId: number, shareId: string | number, signal?: AbortSignal) {
  return apiFetch('POST', `${sharesPath(childId)}/${careItemId(shareId)}/revoke`, {
    schema: shareReadSchema,
    signal,
  });
}

export function getPublicShare(token: string, signal?: AbortSignal) {
  return apiFetch('GET', `/api/share/${encodeURIComponent(token)}`, {
    schema: publicShareSchema,
    auth: 'none',
    signal,
  });
}

export function searchCare(childId: number, q: string, signal?: AbortSignal) {
  return apiFetch('GET', `/api/care/children/${pathId(childId)}/search`, {
    query: { q },
    schema: careSearchSchema,
    signal,
  });
}
