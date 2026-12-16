import { useLocalSearchParams } from 'expo-router';

import { ForgotPin } from '@/features/kid/forgot';

export default function ForgotRoute() {
  const params = useLocalSearchParams<{ childId?: string }>();
  const childId = Number(params.childId);
  return <ForgotPin childId={Number.isInteger(childId) ? childId : 0} />;
}
