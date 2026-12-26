import { useLocalSearchParams } from 'expo-router';

import { LessonQuiz } from '@/features/learn/screens/lesson-quiz';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function LessonQuizRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const skillId = Number(one(id) ?? 0);
  return <LessonQuiz skillId={Number.isInteger(skillId) ? skillId : 0} />;
}
