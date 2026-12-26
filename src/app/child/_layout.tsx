import { Platform } from 'react-native';
import { Stack, usePreventRemove } from 'expo-router';

import { ChildOnly } from '@/features/child-mode/components/kit';
import { useSession } from '@/providers/session-provider';

export default function Layout() {
  const { childMode } = useSession();
  usePreventRemove(childMode && Platform.OS !== 'web');
  return (
    <ChildOnly>
      <Stack screenOptions={{ headerShown: false, gestureEnabled: true }} />
    </ChildOnly>
  );
}
