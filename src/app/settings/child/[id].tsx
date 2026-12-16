import { useLocalSearchParams } from 'expo-router';

import { ChildProfile } from '@/features/child/profile';

export default function ChildProfileRoute() {
  const params = useLocalSearchParams<{ id?: string }>();
  const childId = Number(params.id);
  return <ChildProfile childId={Number.isInteger(childId) ? childId : 0} />;
}
