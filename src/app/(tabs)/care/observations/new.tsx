import { ObservationFormScreen } from '@/features/care/observation-form-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareObservationNew() {
  const { activeChild } = useSession();
  return <ObservationFormScreen key={activeChild?.id ?? 0} />;
}
