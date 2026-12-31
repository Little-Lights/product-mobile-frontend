import { useLocalSearchParams } from 'expo-router';

import { HandToRickScreen } from '@/features/games/screens/hand-to-rick';

export default function HandToLessonRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <HandToRickScreen lessonId={id} />;
}
