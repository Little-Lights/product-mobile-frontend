import { useLocalSearchParams } from 'expo-router';

import { FocusLessonScreen } from '@/features/learn/screens/focus-lesson';

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function PlayLessonRoute() {
  const { id, minutes } = useLocalSearchParams<{ id?: string; minutes?: string }>();
  const lessonId = Number(first(id) ?? '');
  return <FocusLessonScreen lessonId={Number.isInteger(lessonId) ? lessonId : 0} minutes={first(minutes)} />;
}
