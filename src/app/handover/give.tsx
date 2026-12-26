import { useLocalSearchParams } from 'expo-router';

import { GivePhone } from '@/features/child-mode/screens/give';

export default function GiveRoute() {
  const params = useLocalSearchParams<{ childId?: string }>();
  const childId = Number(params.childId);
  return <GivePhone childId={Number.isInteger(childId) ? childId : 0} />;
}
