import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { setSessionRevokedHandler } from '@/api/client';
import { enterChildMode, getChildMode, logout, startEmail, verifyChildPin, verifyEmail } from '@/api/endpoints/auth';
import { listChildren } from '@/api/endpoints/children';
import { getMe } from '@/api/endpoints/me';
import { ApiError, messageFor } from '@/api/errors';
import type { AuthResult, ChildRead, EmailStartResult, Me } from '@/api/schemas';
import { useToast } from '@/components/ui/toast';
import { queryClient } from '@/queries/client';
import { keys } from '@/queries/keys';
import { clearOfflineStore } from '@/offline/store';
import { clearActiveChildId, readActiveChildId, writeActiveChildId, writeLastEmail } from '@/session/prefs';

async function clearLocal(): Promise<void> {
  await clearOfflineStore();
  await clearActiveChildId();
  queryClient.clear();
}

type Status = 'restoring' | 'signed-out' | 'signed-in';

type SessionApi = {
  ready: boolean;
  status: Status;
  me: Me | null;
  children: ChildRead[];
  activeChild: ChildRead | null;
  childMode: boolean;
  applyMe: (next: Me) => void;
  setActiveChildId: (id: number) => void;
  sendCode: (email: string) => Promise<EmailStartResult>;
  verifyCode: (email: string, code: string) => Promise<AuthResult>;
  refreshChildren: () => Promise<ChildRead[]>;
  signOut: () => Promise<void>;
  signOutQuiet: () => Promise<void>;
  enterChild: (childId: number) => Promise<void>;
  leaveChild: (pin: string) => Promise<void>;
  finishChildMode: () => void;
};

const SessionContext = createContext<SessionApi | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { show } = useToast();
  const client = useQueryClient();
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [kids, setKids] = useState<ChildRead[]>([]);
  const [activeId, setActiveId] = useState<number>(0);
  const [childMode, setChildMode] = useState(false);
  const [status, setStatus] = useState<Status>('restoring');
  const statusRef = useRef(status);

  useEffect(() => {
    statusRef.current = status;
    setSessionRevokedHandler(() => {
      const wasSignedIn = statusRef.current === 'signed-in';
      setMe(null);
      setKids([]);
      setActiveId(0);
      setChildMode(false);
      setStatus('signed-out');
      void clearOfflineStore();
      void clearActiveChildId();
      client.clear();
      // A cold start with no cookie is not a revoked session. Public screens
      // (invite links) must stay put. Only leave the app when a live session dies.
      if (wasSignedIn) router.replace('/(auth)/welcome' as Href);
    });
    return () => setSessionRevokedHandler(() => undefined);
  }, [client, status]);

  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      try {
        const next = await getMe();
        if (cancelled) return;
        const listed = await listChildren().catch(() => ({ children: [] as ChildRead[] }));
        if (cancelled) return;
        const stored = await readActiveChildId();
        const first = listed.children[0]?.id ?? 0;
        const chosen =
          stored && listed.children.some((row) => row.id === stored) ? stored : first;
        const mode = await getChildMode().catch(() => ({ active: false, child: null }));
        if (cancelled) return;
        client.setQueryData(keys.me, next);
        client.setQueryData(keys.children, listed);
        const playing = mode.active && mode.child?.id ? mode.child.id : 0;
        setMe(next);
        setKids(listed.children);
        setActiveId(playing || chosen);
        if (playing) void writeActiveChildId(playing);
        setChildMode(mode.active);
        setStatus('signed-in');
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.code === 'child_mode') {
          // Child mode blocks /auth/user/me. The child-mode route still answers and
          // carries the child, so a restart stays inside child mode behind the PIN.
          const mode = await getChildMode().catch(() => null);
          if (cancelled) return;
          if (mode?.active && mode.child) {
            setKids([mode.child]);
            setActiveId(mode.child.id);
            setChildMode(true);
            setStatus('signed-in');
            return;
          }
        }
        if (error instanceof ApiError && error.status === 401) {
          setStatus('signed-out');
          return;
        }
        if (error instanceof ApiError && error.code === 'offline') {
          setStatus('signed-out');
          show({ title: messageFor('offline') });
          return;
        }
        setStatus('signed-out');
      }
    };
    const done = restore().catch(() => undefined);
    const cap = new Promise<void>((resolve) => {
      setTimeout(resolve, 5000);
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
      childMode,
      applyMe: (next) => {
        client.setQueryData(keys.me, next);
        setMe(next);
        setStatus('signed-in');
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
        const result = await verifyEmail({ email, code });
        void writeLastEmail(email);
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
        client.setQueryData(keys.me, next);
        setMe(next);
        setStatus('signed-in');
        try {
          const listed = await listChildren();
          client.setQueryData(keys.children, listed);
          setKids(listed.children);
          const first = listed.children[0]?.id ?? 0;
          if (first) {
            setActiveId(first);
            void writeActiveChildId(first);
          }
        } catch {
          // Children load can wait; routing still works from AuthResult.
        }
        return result;
      },
      refreshChildren: async () => {
        const listed = await listChildren();
        client.setQueryData(keys.children, listed);
        setKids(listed.children);
        return listed.children;
      },
      signOut: async () => {
        try {
          await logout();
        } catch {
          // Still clear local session.
        }
        await clearLocal();
        setMe(null);
        setKids([]);
        setActiveId(0);
        setChildMode(false);
        setStatus('signed-out');
        router.replace('/(auth)/welcome' as Href);
      },
      signOutQuiet: async () => {
        try {
          await logout();
        } catch {
          // Still clear local session.
        }
        await clearLocal();
        setMe(null);
        setKids([]);
        setActiveId(0);
        setChildMode(false);
        setStatus('signed-out');
      },
      enterChild: async (childId) => {
        const mode = await enterChildMode(childId);
        if (mode.child?.id) {
          setKids((rows) => rows.map((row) => (row.id === mode.child?.id ? { ...row, ...mode.child } : row)));
          setActiveId(mode.child.id);
          void writeActiveChildId(mode.child.id);
        } else {
          setActiveId(childId);
          void writeActiveChildId(childId);
        }
        setChildMode(mode.active);
        router.replace('/child' as Href);
      },
      leaveChild: async (pin) => {
        await verifyChildPin({ pin });
        setChildMode(false);
        router.replace('/(tabs)/today' as Href);
      },
      finishChildMode: () => {
        setChildMode(false);
        router.replace('/(tabs)/today' as Href);
      },
    }),
    [activeChild, childMode, client, kids, me, ready, status],
  );

  return <SessionContext.Provider value={api}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionApi {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used within SessionProvider');
  return value;
}
