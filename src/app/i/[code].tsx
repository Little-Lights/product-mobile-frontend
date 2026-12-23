import { useLocalSearchParams } from 'expo-router';

import { normalizeInviteCode } from '@/api/invite-code';
import { InviteLanding } from '@/features/onboarding/invite-screens';

export default function InviteLink() {
  const params = useLocalSearchParams<{ code?: string }>();
  const raw = Array.isArray(params.code) ? params.code[0] : params.code;
  const code = normalizeInviteCode(raw ?? '') ?? (raw ?? '');
  return <InviteLanding code={code} />;
}
