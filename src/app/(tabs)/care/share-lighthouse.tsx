import { ShareLighthouseScreen } from '@/features/care/share-lighthouse-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareShareLighthouse() {
  const { activeChild } = useSession();
  return <ShareLighthouseScreen key={activeChild?.id ?? 0} />;
}
