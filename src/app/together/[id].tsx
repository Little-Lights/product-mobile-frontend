import { useLocalSearchParams } from 'expo-router';

import { TogetherScreen } from '@/features/today/screens/together-screen';

export default function TogetherRoute() {
  const { id, on } = useLocalSearchParams<{ id: string; on?: string }>();
  const itemId = Number(id);
  const onDate = typeof on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : undefined;
  return <TogetherScreen itemId={Number.isInteger(itemId) ? itemId : 0} onDate={onDate} />;
}
