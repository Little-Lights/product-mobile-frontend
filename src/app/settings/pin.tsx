import { PinFlow } from '@/features/child-mode/screens/pin-flow';
import { useSession } from '@/providers/session-provider';

export default function ChangePinRoute() {
  const { activeChild } = useSession();
  return <PinFlow intent="change" childId={activeChild?.id ?? 0} />;
}
