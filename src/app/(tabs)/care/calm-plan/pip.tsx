import { CalmPlanPipScreen } from '@/features/care/screens/calm-plan-pip-screen';
import { useSession } from '@/providers/session-provider';

export default function CareCalmPlanPip() {
  const { activeChild } = useSession();
  return <CalmPlanPipScreen key={activeChild?.id ?? 0} />;
}
