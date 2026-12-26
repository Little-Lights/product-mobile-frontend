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
  // Accept already succeeded. A slow children list must not leave the join
  // screen spinning, and the accepted child should open even if the list is late.
  let kids = session.children;
  try {
    kids = await session.refreshChildren(childId ? 20_000 : undefined);
  } catch (error) {
    if (!childId) throw error;
    try {
      kids = await session.refreshChildren(20_000);
    } catch {
      kids = session.children;
    }
  }
  const chosen = childId ?? kids[0]?.id;
  if (chosen) session.setActiveChildId(chosen);
  clearInvite();
}
