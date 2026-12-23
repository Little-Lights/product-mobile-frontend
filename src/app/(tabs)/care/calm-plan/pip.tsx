import { CalmPlanPipScreen } from '@/features/care/calm-plan-pip-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareCalmPlanPip() {
  const { activeChild } = useSession();
  return <CalmPlanPipScreen key={activeChild?.id ?? 0} />;
}
