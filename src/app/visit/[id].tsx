import { useLocalSearchParams } from 'expo-router';

import { VisitSheet } from '@/features/today/components/visit-sheet';

export default function VisitRoute() {
  const { id, on } = useLocalSearchParams<{ id: string; on?: string }>();
  const itemId = Number(id);
  const onDate = typeof on === 'string' ? on : '';
  return <VisitSheet itemId={Number.isInteger(itemId) ? itemId : 0} onDate={onDate} />;
}
