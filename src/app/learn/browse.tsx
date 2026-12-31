import { useLocalSearchParams } from 'expo-router';

import { LearnBrowse } from '@/features/learn/screens/browse';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function BrowseRoute() {
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  return <LearnBrowse key={one(categoryId) ?? 'all'} />;
}
