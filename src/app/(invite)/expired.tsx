import { useLocalSearchParams } from 'expo-router';

import { ExpiredInvite } from '@/features/onboarding/invite-screens';

export default function Expired() {
  const params = useLocalSearchParams<{ who?: string }>();
  const who = Array.isArray(params.who) ? params.who[0] : params.who;
  return <ExpiredInvite inviterName={who ?? ''} />;
}
