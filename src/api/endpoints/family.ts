import { apiFetch } from '@/api/client';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import {
  familyLeftSchema,
  familyMemberSchema,
  familySchema,
  invitationSchema,
  inviteApproveSchema,
  inviteRequestListSchema,
  inviteRequestSchema,
  memberRemovedSchema,
  type FamilyMember,
  type InvitationRead,
} from '@/api/schemas';

export type InviteRole = 'PARENT' | 'FAMILY' | 'CARER' | 'THERAPIST' | 'SCHOOL';

export type InvitationBody = {
  email: string;
  role: InviteRole | string;
  label?: string;
  child_id?: number;
};

export function getFamily(profileId?: number, signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.child.family.path, {
    query: profileId && profileId > 0 ? { profile_id: profileId } : undefined,
    schema: familySchema,
    signal,
  });
}

export function createInvitation(body: InvitationBody, signal?: AbortSignal): Promise<InvitationRead> {
  return apiFetch('POST', ROUTES.child.invitationsCreate.path, {
    body,
    schema: invitationSchema,
    signal,
  });
}

export function resendInvitation(invitationId: number, signal?: AbortSignal): Promise<InvitationRead> {
  const path = ROUTES.child.invitationsResend.path.replace('{invitation_id}', pathId(invitationId));
  return apiFetch('POST', path, { schema: invitationSchema, signal });
}

export function cancelInvitation(invitationId: number, signal?: AbortSignal): Promise<InvitationRead> {
  const path = ROUTES.child.invitationsCancel.path.replace('{invitation_id}', pathId(invitationId));
  return apiFetch('POST', path, { schema: invitationSchema, signal });
}

export function listInviteRequests(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.child.inviteRequests.path, { schema: inviteRequestListSchema, signal });
}

export function approveInviteRequest(
  requestId: number,
  body: { role: string; label?: string; child_id?: number },
  signal?: AbortSignal,
) {
  const path = ROUTES.child.inviteRequestApprove.path.replace('{request_id}', pathId(requestId));
  return apiFetch('POST', path, { body, schema: inviteApproveSchema, signal });
}

export function declineInviteRequest(requestId: number, signal?: AbortSignal) {
  const path = ROUTES.child.inviteRequestDecline.path.replace('{request_id}', pathId(requestId));
  return apiFetch('POST', path, { schema: inviteRequestSchema, signal });
}

export function patchFamilyMember(
  memberId: number,
  body: {
    role?: string;
    label?: string;
    permissions?: Partial<Record<'day' | 'wins' | 'notes' | 'passport' | 'documents', boolean>>;
    reset_permissions?: boolean;
  },
  signal?: AbortSignal,
): Promise<FamilyMember> {
  const path = ROUTES.child.familyMemberPatch.path.replace('{member_id}', pathId(memberId));
  return apiFetch('PATCH', path, { body, schema: familyMemberSchema, signal });
}

export function removeFamilyMember(memberId: number, signal?: AbortSignal) {
  const path = ROUTES.child.familyMemberDelete.path.replace('{member_id}', pathId(memberId));
  return apiFetch('DELETE', path, { schema: memberRemovedSchema, signal });
}

export function leaveFamily(profileId: number, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.child.familyLeave.path, {
    body: { profile_id: profileId },
    schema: familyLeftSchema,
    signal,
  });
}
