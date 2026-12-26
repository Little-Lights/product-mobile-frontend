import { useLocalSearchParams } from 'expo-router';

import { AddChildScreen } from '@/features/child/screens/add-child';

export default function AddChildRoute() {
  const params = useLocalSearchParams<{ from?: string }>();
  return <AddChildScreen from={typeof params.from === 'string' ? params.from : undefined} />;
}
