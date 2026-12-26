import { CalmPlanScreen } from '@/features/care/screens/calm-plan-screen';
import { useSession } from '@/providers/session-provider';

export default function CareCalmPlan() {
  const { activeChild } = useSession();
  return <CalmPlanScreen key={activeChild?.id ?? 0} />;
}
