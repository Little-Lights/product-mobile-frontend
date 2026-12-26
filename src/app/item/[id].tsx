import { useLocalSearchParams } from 'expo-router';

import { ItemSheet } from '@/features/today/components/item-sheet';

export default function ItemRoute() {
  const { id, on } = useLocalSearchParams<{ id: string; on?: string }>();
  const itemId = Number(id);
  const onDate = typeof on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : undefined;
  return <ItemSheet itemId={Number.isInteger(itemId) ? itemId : 0} onDate={onDate} />;
}
