import { useLocalSearchParams } from 'expo-router';

import { LighthouseScreen } from '@/features/care/screens/lighthouse-screen';
import { useSession } from '@/providers/session-provider';

export default function CareLighthouse() {
  const { activeChild } = useSession();
  const params = useLocalSearchParams<{ tab?: string }>();
  return <LighthouseScreen key={`${activeChild?.id ?? 0}:${params.tab ?? ''}`} />;
}
