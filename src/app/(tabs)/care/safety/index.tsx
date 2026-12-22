import { SafetyScreen } from '@/features/care/safety-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareSafety() {
  const { activeChild } = useSession();
  return <SafetyScreen key={activeChild?.id ?? 0} />;
}
