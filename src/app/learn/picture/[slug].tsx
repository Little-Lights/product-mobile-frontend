import { useLocalSearchParams } from 'expo-router';

import { PictureLearnScreen } from '@/features/games/screens/picture-learn';

export default function PictureLearnRoute() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const topicSlug = Array.isArray(slug) ? slug[0] : slug;
  return <PictureLearnScreen slug={topicSlug ?? ''} />;
}
