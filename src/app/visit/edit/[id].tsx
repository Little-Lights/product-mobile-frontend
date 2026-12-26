import { useLocalSearchParams } from 'expo-router';

import { EditVisit } from '@/features/today/screens/edit-visit';

export default function EditVisitRoute() {
  const { id, on } = useLocalSearchParams<{ id: string; on?: string }>();
  const itemId = Number(id);
  const onDate = typeof on === 'string' ? on : '';
  return <EditVisit itemId={Number.isInteger(itemId) ? itemId : 0} onDate={onDate} />;
}
