import { ShareLighthouseScreen } from '@/features/care/screens/share-lighthouse-screen';
import { useSession } from '@/providers/session-provider';

export default function CareShare() {
  const { activeChild } = useSession();
  return <ShareLighthouseScreen key={activeChild?.id ?? 0} />;
}
