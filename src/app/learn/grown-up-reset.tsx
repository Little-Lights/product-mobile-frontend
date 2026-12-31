import { useLocalSearchParams } from 'expo-router';

import { GrownUpResetScreen } from '@/features/games/screens/grown-up-reset';

export default function GrownUpResetRoute() {
  const { slug, topic, from } = useLocalSearchParams<{ slug?: string; topic?: string; from?: string }>();
  return <GrownUpResetScreen slug={slug} topic={topic} from={from} />;
}
