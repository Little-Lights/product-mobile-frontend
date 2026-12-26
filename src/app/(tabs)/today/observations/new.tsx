import { ObservationFormScreen } from '@/features/care/screens/observation-form-screen';
import { useSession } from '@/providers/session-provider';

export default function TodayObservationNew() {
  const { activeChild } = useSession();
  return <ObservationFormScreen key={activeChild?.id ?? 0} />;
}
