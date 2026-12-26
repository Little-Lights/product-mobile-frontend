import { useLocalSearchParams } from 'expo-router';

import { LessonTogether } from '@/features/learn/screens/together';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function LessonTogetherRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const skillId = Number(one(id) ?? 0);
  return <LessonTogether skillId={Number.isInteger(skillId) ? skillId : 0} />;
}
