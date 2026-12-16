import { useLocalSearchParams } from 'expo-router';

import { InviteLanding } from '@/features/onboarding/invite-screens';

export default function InviteLink() {
  const params = useLocalSearchParams<{ code?: string }>();
  const code = Array.isArray(params.code) ? params.code[0] : params.code;
  return <InviteLanding code={code ?? ''} />;
}
