import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { markSessionLive, markSessionSignedOut, setSessionRevokedHandler } from '@/api/client';
import { logout, startEmail, verifyEmail } from '@/api/endpoints/auth';
import { listChildren } from '@/api/endpoints/children';
import { getMe } from '@/api/endpoints/me';
import { ApiError, messageFor } from '@/api/errors';
import type { ChildRead, Me } from '@/api/schemas';
import { useToast } from '@/components/ui/toast';
import { unregisterForPush } from '@/features/notifications/lib/push';
import { queryClient } from '@/queries/client';
import { keys } from '@/queries/keys';
import { clearOfflineStore } from '@/offline/store';
import { clearActiveChildId, readActiveChildId, writeActiveChildId, writeLastEmail } from '@/session/prefs';
import { peekInvite, restoreInviteHold } from '@/session/invite-hold';
import { SessionContext, type SessionApi, type SessionStatus } from '@/session/session-context';
import { clearSessionSnapshot, readSessionSnapshot, writeSessionSnapshot } from '@/session/snapshot';

export { useSession } from '@/session/session-context';

async function clearLocal(): Promise<void> {
  await clearOfflineStore();
  await clearActiveChildId();
  await clearSessionSnapshot();
  queryClient.clear();
}

async function persistSnapshot(snapshot: {
  me: Me | null;
  children: ChildRead[];
  activeId: number;
}): Promise<void> {
  await writeSessionSnapshot(snapshot);
}

async function restoreOfflineSession(): Promise<{
  me: Me | null;
  children: ChildRead[];
  activeId: number;
} | null> {
  const snapshot = await readSessionSnapshot();
  if (!snapshot) return null;
  if (!snapshot.me) return null;
  return snapshot;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { show } = useToast();
  const client = useQueryClient();
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [kids, setKids] = useState<ChildRead[]>([]);
  const [activeId, setActiveId] = useState<number>(0);
  const [childrenReady, setChildrenReady] = useState(false);
  const [status, setStatus] = useState<SessionStatus>('restoring');
  const statusRef = useRef(status);

  useEffect(() => {
    statusRef.current = status;
    setSessionRevokedHandler(() => {
      const wasSignedIn = statusRef.current === 'signed-in';
      markSessionSignedOut();
      setMe(null);
      setKids([]);
      setActiveId(0);
      setChildrenReady(true);
      setStatus('signed-out');
      void clearOfflineStore();
      void clearActiveChildId();
      void clearSessionSnapshot();
      client.clear();
      // A cold start with no cookie is not a revoked session. Public screens
      // (invite links) must stay put. Only leave the app when a live session dies.
      if (wasSignedIn) router.replace('/(auth)/welcome' as Href);
    });
    return () => {
      setSessionRevokedHandler(() => undefined);
    };
  }, [client, status]);

  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      await restoreInviteHold();
      try {
        const next = await getMe();
        if (cancelled) return;
        let listed;
        try {
          listed = await listChildren();
        } catch {
          listed = await listChildren();
        }
        if (cancelled) return;
        const stored = await readActiveChildId();
        const first = listed.children[0]?.id ?? 0;
        const chosen =
          stored && listed.children.some((row) => row.id === stored) ? stored : first;
        client.setQueryData(keys.me, next);
        client.setQueryData(keys.children, listed);
        markSessionLive();
        setMe(next);
        setKids(listed.children);
        setActiveId(chosen);
        setChildrenReady(true);
        setStatus('signed-in');
        void persistSnapshot({
          me: next,
          children: listed.children,
          activeId: chosen,
        });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          await clearSessionSnapshot();
          setChildrenReady(true);
          setStatus('signed-out');
          return;
        }
        const offlineSnapshot = await restoreOfflineSession();
        if (cancelled) return;
        if (offlineSnapshot) {
          markSessionLive();
          setMe(offlineSnapshot.me);
          setKids(offlineSnapshot.children);
          setActiveId(offlineSnapshot.activeId);
          setChildrenReady(true);
          setStatus('signed-in');
          if (error instanceof ApiError && error.code === 'offline') {
            show({ title: messageFor('offline') });
          }
          return;
        }
        if (error instanceof ApiError && error.code === 'offline') {
          setChildrenReady(true);
          setStatus('signed-out');
          show({ title: messageFor('offline') });
          return;
        }
        setChildrenReady(true);
        setStatus('signed-out');
      }
    };
    const done = restore().catch(() => undefined);
    const cap = new Promise<void>((resolve) => {
      setTimeout(resolve, 15000);
    });
    void Promise.race([done, cap]).finally(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [client, show]);

  const activeChild = kids.find((row) => row.id === activeId) ?? kids[0] ?? null;

  const api = useMemo<SessionApi>(
    () => ({
      ready,
      status,
      me,
      children: kids,
      activeChild,
      childrenReady,
      applyMe: (next) => {
        client.setQueryData(keys.me, next);
        markSessionLive();
        setMe(next);
        setStatus('signed-in');
        void persistSnapshot({
          me: next,
          children: kids,
          activeId,
        });
      },
      setActiveChildId: (id) => {
        setActiveId(id);
        void writeActiveChildId(id);
      },
      sendCode: async (email) => {
        const started = await startEmail({ email });
        void writeLastEmail(email);
        return started;
      },
      verifyCode: async (email, code) => {
        const held = peekInvite();
        const result = await verifyEmail({
          email,
          code,
          ...(held?.code ? { invitation_code: held.code } : {}),
        });
        void writeLastEmail(email);
        queryClient.clear();
        const next: Me = {
          user: {
            id: result.user.id ?? 0,
            email: result.user.email ?? email,
            is_verified: result.user.is_verified ?? true,
          },
          profile: {
            id: result.profile.id,
            name: result.profile.name ?? null,
            role: result.profile.role,
          },
        };
        markSessionLive();
        client.setQueryData(keys.me, next);
        setMe(next);
        setChildrenReady(false);
        setStatus('signed-in');
        void persistSnapshot({
          me: next,
          children: kids,
          activeId,
        });
        try {
          const listed = await listChildren();
          client.setQueryData(keys.children, listed);
          setKids(listed.children);
          const joinedId = result.joined?.child_id ?? 0;
          const first =
            joinedId && listed.children.some((row) => row.id === joinedId)
              ? joinedId
              : listed.children[0]?.id ?? 0;
          if (first) {
            setActiveId(first);
            void writeActiveChildId(first);
          }
          void persistSnapshot({
            me: next,
            children: listed.children,
            activeId: first,
          });
        } catch {
          // Children load can wait; routing still works from AuthResult.
        } finally {
          setChildrenReady(true);
        }
        return result;
      },
      refreshChildren: async (timeoutMs) => {
        const listed = await listChildren(undefined, timeoutMs);
        client.setQueryData(keys.children, listed);
        setKids(listed.children);
        setChildrenReady(true);
        void persistSnapshot({
          me,
          children: listed.children,
          activeId,
        });
        return listed.children;
      },
      signOut: async () => {
        try {
          await unregisterForPush();
        } catch {
          // Token removal is best-effort.
        }
        try {
          await logout();
        } catch {
          // Still clear local session.
        }
        markSessionSignedOut();
        await clearLocal();
        setMe(null);
        setKids([]);
        setActiveId(0);
        setChildrenReady(true);
        setStatus('signed-out');
        router.replace('/(auth)/welcome' as Href);
      },
      signOutQuiet: async () => {
        try {
          await unregisterForPush();
        } catch {
          // Token removal is best-effort.
        }
        try {
          await logout();
        } catch {
          // Still clear local session.
        }
        markSessionSignedOut();
        await clearLocal();
        setMe(null);
        setKids([]);
        setActiveId(0);
        setChildrenReady(true);
        setStatus('signed-out');
      },
    }),
    [activeChild, activeId, childrenReady, client, kids, me, ready, status],
  );

  return <SessionContext.Provider value={api}>{children}</SessionContext.Provider>;
}
