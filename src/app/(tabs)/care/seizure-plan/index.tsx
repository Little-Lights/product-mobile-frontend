import { SeizurePlanScreen } from '@/features/care/seizure-plan-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareSeizurePlan() {
  const { activeChild } = useSession();
  return <SeizurePlanScreen key={activeChild?.id ?? 0} />;
}
