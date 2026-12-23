import { ShareDetailScreen } from '@/features/care/share-detail-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareShareDetail() {
  const { activeChild } = useSession();
  return <ShareDetailScreen key={activeChild?.id ?? 0} />;
}
