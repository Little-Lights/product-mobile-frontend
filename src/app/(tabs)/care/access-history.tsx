import { AccessHistoryScreen } from '@/features/care/access-history-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareAccessHistory() {
  const { activeChild } = useSession();
  return <AccessHistoryScreen key={activeChild?.id ?? 0} />;
}
