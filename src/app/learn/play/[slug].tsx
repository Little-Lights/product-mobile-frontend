import { useLocalSearchParams } from 'expo-router';

import { COUNT_WITH_PIP_SLUG } from '@/features/games/lib/count-with-pip-stops';
import { ApplePathScreen } from '@/features/games/screens/apple-path';
import { FocusPlayScreen } from '@/features/games/screens/focus-play';
import { GameFrameScreen } from '@/features/games/screens/game-frame';

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function GamePlayRoute() {
  const { slug, mode, minutes, stop } = useLocalSearchParams<{ slug?: string; mode?: string; minutes?: string; stop?: string }>();
  const gameSlug = first(slug) ?? '';
  const stopIndex = Number(first(stop) ?? '');
  if (first(mode) === 'hand_to_child') return <FocusPlayScreen slug={gameSlug} minutes={first(minutes)} />;
  if (gameSlug === COUNT_WITH_PIP_SLUG && !Number.isFinite(stopIndex)) return <ApplePathScreen />;
  return <GameFrameScreen slug={gameSlug} stop={Number.isFinite(stopIndex) ? stopIndex : undefined} />;
}
