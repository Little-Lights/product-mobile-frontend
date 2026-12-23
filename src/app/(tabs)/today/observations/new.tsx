import { ObservationFormScreen } from '@/features/care/observation-form-screen';
import { useSession } from '@/session/SessionProvider';

export default function TodayObservationNew() {
  const { activeChild } = useSession();
  return <ObservationFormScreen key={activeChild?.id ?? 0} />;
}
