import { ShareQrScreen } from '@/features/care/screens/share-qr-screen';
import { useSession } from '@/providers/session-provider';

export default function CareShareQr() {
  const { activeChild } = useSession();
  return <ShareQrScreen key={activeChild?.id ?? 0} />;
}
