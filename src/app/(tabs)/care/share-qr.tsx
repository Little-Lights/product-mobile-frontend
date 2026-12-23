import { ShareQrScreen } from '@/features/care/share-qr-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareShareQr() {
  const { activeChild } = useSession();
  return <ShareQrScreen key={activeChild?.id ?? 0} />;
}
