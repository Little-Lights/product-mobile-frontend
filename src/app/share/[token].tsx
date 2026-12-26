import { useLocalSearchParams } from 'expo-router';

import { PublicShareScreen } from '@/features/care/screens/public-share-screen';

export default function PublicShareLink() {
  const params = useLocalSearchParams<{ token?: string }>();
  const token = Array.isArray(params.token) ? params.token[0] : params.token;
  return <PublicShareScreen token={token ?? ''} />;
}
