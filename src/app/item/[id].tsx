import { useLocalSearchParams } from 'expo-router';

import { ItemSheet } from '@/features/today/item-sheet';

export default function ItemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);
  return <ItemSheet itemId={Number.isInteger(itemId) ? itemId : 0} />;
}
