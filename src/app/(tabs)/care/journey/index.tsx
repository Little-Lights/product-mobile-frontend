import { JourneyScreen } from '@/features/care/journey-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareJourney() {
  const { activeChild } = useSession();
  return <JourneyScreen key={activeChild?.id ?? 0} />;
}
