import { useEffect } from 'react';
import { usePathname, useRouter, type Href } from 'expo-router';

import { useSession } from '@/providers/session-provider';
import { isPublicPath } from '@/session/public-path';

/** Keep signed-out users on public screens, even when a deep link opens a tab. */
export function SessionGate() {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!session.ready || session.status === 'restoring') return;
    if (session.status === 'signed-in') {
      if (pathname === '/welcome' || pathname.endsWith('/welcome')) router.replace('/' as Href);
      return;
    }
    if (isPublicPath(pathname)) return;
    router.replace('/(auth)/welcome' as Href);
  }, [pathname, router, session.ready, session.status]);

  return null;
}
