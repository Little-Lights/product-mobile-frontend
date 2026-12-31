import { useLocalSearchParams } from 'expo-router';

import { GamesTopicScreen } from '@/features/games/screens/topic';

export default function GamesTopicRoute() {
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const slug = Array.isArray(topic) ? topic[0] : topic;
  return <GamesTopicScreen topicSlug={slug ?? ''} />;
}
