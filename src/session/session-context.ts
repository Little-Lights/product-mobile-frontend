import { createContext, useContext } from 'react';

import type { AuthResult, ChildRead, EmailStartResult, Me } from '@/api/schemas';

export type SessionStatus = 'restoring' | 'signed-out' | 'signed-in';

export type SessionApi = {
  ready: boolean;
  status: SessionStatus;
  me: Me | null;
  children: ChildRead[];
  activeChild: ChildRead | null;
  childMode: boolean;
  applyMe: (next: Me) => void;
  setActiveChildId: (id: number) => void;
  sendCode: (email: string) => Promise<EmailStartResult>;
  verifyCode: (email: string, code: string) => Promise<AuthResult>;
  refreshChildren: (timeoutMs?: number) => Promise<ChildRead[]>;
  signOut: () => Promise<void>;
  signOutQuiet: () => Promise<void>;
  enterChild: (childId: number) => Promise<void>;
  leaveChild: (pin: string) => Promise<void>;
  finishChildMode: () => void;
};

type SessionContextRef = ReturnType<typeof createContext<SessionApi | null>>;

const sessionGlobal = globalThis as typeof globalThis & {
  __llSessionContext?: SessionContextRef;
};

const isClient =
  typeof document !== 'undefined' ||
  (typeof navigator !== 'undefined' && navigator.product === 'ReactNative');

function getSessionContext(): SessionContextRef {
  if (!isClient) return createContext<SessionApi | null>(null);
  sessionGlobal.__llSessionContext ??= createContext<SessionApi | null>(null);
  return sessionGlobal.__llSessionContext;
}

export const SessionContext = getSessionContext();

export function useSession(): SessionApi {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used within SessionProvider');
  return value;
}
