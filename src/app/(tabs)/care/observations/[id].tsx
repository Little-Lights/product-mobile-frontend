import { ObservationDetailScreen } from '@/features/care/screens/observation-detail-screen';
import { useSession } from '@/providers/session-provider';

export default function CareObservationDetail() {
  const { activeChild } = useSession();
  return <ObservationDetailScreen key={activeChild?.id ?? 0} />;
}
