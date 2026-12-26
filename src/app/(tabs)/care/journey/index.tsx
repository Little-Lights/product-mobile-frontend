import { JourneyScreen } from '@/features/care/screens/journey-screen';
import { useSession } from '@/providers/session-provider';

export default function CareJourney() {
  const { activeChild } = useSession();
  return <JourneyScreen key={activeChild?.id ?? 0} />;
}
