import { useEffect } from 'react';
import { BackHandler } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';

import { isChildModePath, isChildSpacePath, isChildUnlockPath } from '@/features/child-mode/lib/routes';
import { useSession } from '@/providers/session-provider';

/** Keep the whole app inside child mode until a grown-up types the PIN. */
export function ChildModeGate() {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!session.ready || session.status !== 'signed-in' || !session.childMode) return;
    if (isChildModePath(pathname)) return;
    router.replace('/child' as Href);
  }, [pathname, router, session.childMode, session.ready, session.status]);

  useEffect(() => {
    if (!session.childMode) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isChildUnlockPath(pathname)) {
        router.replace('/child' as Href);
        return true;
      }
      if (pathname === '/child' || !isChildSpacePath(pathname)) {
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [pathname, router, session.childMode]);

  return null;
}
