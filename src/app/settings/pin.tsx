import { PinFlow } from '@/features/kid/pin-flow';
import { useSession } from '@/session/SessionProvider';

export default function ChangePinRoute() {
  const { activeChild } = useSession();
  return <PinFlow intent="change" childId={activeChild?.id ?? 0} />;
}
