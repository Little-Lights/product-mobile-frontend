import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { getFamily, listInviteRequests } from '@/api/endpoints/family';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';

export function useFamily() {
  const { activeChild, status } = useSession();
  const profileId = activeChild?.profile_id ?? 0;
  return useQuery({
    queryKey: [...keys.family, profileId],
    queryFn: ({ signal }) => getFamily(profileId > 0 ? profileId : undefined, signal),
    enabled: status === 'signed-in',
  });
}

export function useInviteRequests(enabled = true) {
  const { status } = useSession();
  return useQuery({
    queryKey: keys.inviteRequests,
    queryFn: ({ signal }) => listInviteRequests(signal),
    enabled: enabled && status === 'signed-in',
  });
}

export function useInviteCode(invitationId: number) {
  return useQuery({
    queryKey: keys.inviteCode(invitationId),
    queryFn: () => null as string | null,
    enabled: false,
    staleTime: Infinity,
  });
}

/** Keep a code from this session. A resend that omits the new code drops the old one. */
export function rememberInviteCode(client: QueryClient, invitationId: number, code: string | null | undefined) {
  const next = code?.trim() ?? '';
  if (next) client.setQueryData(keys.inviteCode(invitationId), next);
  else client.removeQueries({ queryKey: keys.inviteCode(invitationId) });
}

export function useRefreshFamily() {
  const client = useQueryClient();
  return (childId = 0) => {
    void client.invalidateQueries({ queryKey: keys.family });
    void client.invalidateQueries({ queryKey: keys.inviteRequests });
    if (childId > 0) void client.invalidateQueries({ queryKey: keys.people(childId) });
  };
}
