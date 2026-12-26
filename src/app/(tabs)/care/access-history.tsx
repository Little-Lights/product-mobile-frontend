import { AccessHistoryScreen } from '@/features/care/screens/access-history-screen';
import { useSession } from '@/providers/session-provider';

export default function CareAccessHistory() {
  const { activeChild } = useSession();
  return <AccessHistoryScreen key={activeChild?.id ?? 0} />;
}
