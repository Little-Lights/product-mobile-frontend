import { ObservationsScreen } from '@/features/care/observations-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareObservations() {
  const { activeChild } = useSession();
  return <ObservationsScreen key={activeChild?.id ?? 0} />;
}
