import { ObservationDetailScreen } from '@/features/care/observation-detail-screen';
import { useSession } from '@/session/SessionProvider';

export default function TodayObservationDetail() {
  const { activeChild } = useSession();
  return <ObservationDetailScreen key={activeChild?.id ?? 0} />;
}
