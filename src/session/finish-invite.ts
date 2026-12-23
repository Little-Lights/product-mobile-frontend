import { acceptInvitation } from '@/api/endpoints/invites';
import { ApiError } from '@/api/errors';
import { clearInvite, peekInvite } from '@/session/invite-hold';
import type { SessionApi } from '@/session/session-context';

/** Accept a held invite if needed, open the shared child, then drop the hold. */
export async function finishHeldInvite(session: SessionApi, joinedChildId?: number | null): Promise<void> {
  const held = peekInvite();
  if (!held) return;
  let childId = joinedChildId ?? null;
  if (!childId) {
    try {
      const accepted = await acceptInvitation(held.code);
      childId = accepted.child_id ?? null;
    } catch (error) {
      const already =
        error instanceof ApiError && (error.status === 409 || error.code === 'invite_used' || error.code === 'conflict');
      if (!already) throw error;
    }
  }
  const kids = await session.refreshChildren();
  const chosen = childId && kids.some((row) => row.id === childId) ? childId : kids[0]?.id;
  if (chosen) session.setActiveChildId(chosen);
  clearInvite();
}
