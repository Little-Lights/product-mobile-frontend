import { SafetyScreen } from '@/features/care/screens/safety-screen';
import { useSession } from '@/providers/session-provider';

export default function CareSafety() {
  const { activeChild } = useSession();
  return <SafetyScreen key={activeChild?.id ?? 0} />;
}
