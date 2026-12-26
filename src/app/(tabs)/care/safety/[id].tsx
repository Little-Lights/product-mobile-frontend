import { ShareDetailScreen } from '@/features/care/screens/share-detail-screen';
import { useSession } from '@/providers/session-provider';

export default function CareShareDetail() {
  const { activeChild } = useSession();
  return <ShareDetailScreen key={activeChild?.id ?? 0} />;
}
