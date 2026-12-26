import { SeizurePlanScreen } from '@/features/care/screens/seizure-plan-screen';
import { useSession } from '@/providers/session-provider';

export default function CareSeizurePlan() {
  const { activeChild } = useSession();
  return <SeizurePlanScreen key={activeChild?.id ?? 0} />;
}
