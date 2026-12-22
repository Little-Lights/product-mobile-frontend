import { CalmPlanScreen } from '@/features/care/calm-plan-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareCalmPlan() {
  const { activeChild } = useSession();
  return <CalmPlanScreen key={activeChild?.id ?? 0} />;
}
