import { useLocalSearchParams } from 'expo-router';

import { TogetherScreen } from '@/features/today/together-screen';

export default function TogetherRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);
  return <TogetherScreen itemId={Number.isInteger(itemId) ? itemId : 0} />;
}
