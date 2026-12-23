import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import {
  invitationAcceptedSchema,
  invitePreviewSchema,
  inviteRequestResultSchema,
  memberLabelSchema,
  type InvitationAccepted,
  type InvitePreviewRaw,
} from '@/api/schemas';
import type { HeldInvite } from '@/session/invite-hold';

function text(value: string | null | undefined): string {
  return value?.trim() ?? '';
}

export function toHeldInvite(raw: InvitePreviewRaw, code: string): HeldInvite {
  const flags = [raw.can_day, raw.can_notes, raw.can_calm_plan, raw.can_passport, raw.can_documents];
  const known = flags.some((flag) => typeof flag === 'boolean');
  return {
    code,
    state: text(raw.state) || 'pending',
    inviterName: text(raw.inviter_name),
    childName: text(raw.child_first_name) || text(raw.child_name),
    role: text(raw.role),
    label: text(raw.label),
    emailMasked: text(raw.invited_email_masked) || text(raw.email_hint),
    expiresAt: text(raw.expires_at) || undefined,
    flagsKnown: known,
    canDay: raw.can_day === true,
    canNotes: raw.can_notes === true,
    canCalmPlan: raw.can_calm_plan === true,
    canPassport: raw.can_passport === true,
    canDocuments: raw.can_documents === true,
  };
}

export async function previewInvitation(code: string, signal?: AbortSignal): Promise<HeldInvite> {
  const raw = await apiFetch('GET', ROUTES.child.invitationsPreview.path, {
    auth: 'none',
    query: { code },
    schema: invitePreviewSchema,
    signal,
  });
  return toHeldInvite(raw, code);
}

export function acceptInvitation(code: string, signal?: AbortSignal): Promise<InvitationAccepted> {
  return apiFetch('POST', ROUTES.child.invitationsAccept.path, {
    body: { code },
    schema: invitationAcceptedSchema,
    signal,
  });
}

export function requestInvitation(
  body: { requester_name: string; requester_email: string; parent_email: string },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.child.invitationsRequest.path, {
    auth: 'none',
    body,
    schema: inviteRequestResultSchema,
    signal,
  });
}

export function updateMemberLabel(memberId: number, label: string, signal?: AbortSignal) {
  const path = ROUTES.child.familyMemberPatch.path.replace('{member_id}', pathId(memberId));
  return apiFetch('PATCH', path, {
    body: { label },
    schema: memberLabelSchema,
    signal,
  });
}
