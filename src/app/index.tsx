import { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { clearInvite, emailMatchesHint, peekInvite } from '@/session/invite-hold';
import { useSession } from '@/providers/session-provider';
import { parent } from '@/theme/tokens';

export default function Index() {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!session.ready || session.status === 'restoring') return;
    if (session.status !== 'signed-in') {
      router.replace('/(auth)/welcome' as Href);
      return;
    }
    if (session.childMode) {
      router.replace('/child' as Href);
      return;
    }
    const held = peekInvite();
    if (held) {
      const email = session.me?.user.email ?? '';
      if (email && held.emailMasked && !emailMatchesHint(email, held.emailMasked)) {
        clearInvite();
      } else if (!session.me?.profile.name?.trim()) {
        router.replace({ pathname: '/(auth)/your-name', params: { invite: '1' } } as Href);
        return;
      } else {
        router.replace('/(invite)/hi' as Href);
        return;
      }
    }
    if (!session.me?.profile.name?.trim()) {
      router.replace('/(auth)/your-name' as Href);
      return;
    }
    if (session.children.length === 0 && !peekInvite()) {
      router.replace('/(setup)/about' as Href);
      return;
    }
    router.replace('/(tabs)/today' as Href);
  }, [
    router,
    session.childMode,
    session.children.length,
    session.me?.profile.name,
    session.me?.user.email,
    session.ready,
    session.status,
  ]);

  return <View style={{ flex: 1, backgroundColor: parent.color.bg }} />;
}
