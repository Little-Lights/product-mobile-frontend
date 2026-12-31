import { useLocalSearchParams } from 'expo-router';

import { HandToRickScreen } from '@/features/games/screens/hand-to-rick';

export default function HandToRickRoute() {
  const { slug, topic } = useLocalSearchParams<{ slug?: string; topic?: string }>();
  return <HandToRickScreen slug={slug} topic={topic} />;
}
