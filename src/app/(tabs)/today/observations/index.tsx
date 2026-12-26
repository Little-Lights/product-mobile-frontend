import { ObservationsScreen } from '@/features/care/screens/observations-screen';
import { useSession } from '@/providers/session-provider';

export default function TodayObservations() {
  const { activeChild } = useSession();
  return <ObservationsScreen key={activeChild?.id ?? 0} />;
}
