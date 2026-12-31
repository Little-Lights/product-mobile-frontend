import { useLocalSearchParams } from 'expo-router';

import { ApplePathScreen } from '@/features/games/screens/apple-path';

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function ApplePathRoute() {
  const { glow } = useLocalSearchParams<{ glow?: string }>();
  const glowStop = Number(first(glow) ?? '');
  return <ApplePathScreen glowStop={Number.isFinite(glowStop) ? glowStop : undefined} />;
}
