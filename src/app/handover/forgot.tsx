import { useLocalSearchParams } from 'expo-router';

import { ForgotPin } from '@/features/child-mode/screens/forgot';

export default function ForgotRoute() {
  const params = useLocalSearchParams<{ childId?: string }>();
  const childId = Number(params.childId);
  return <ForgotPin childId={Number.isInteger(childId) ? childId : 0} />;
}
