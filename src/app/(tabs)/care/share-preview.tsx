import { SharePreviewScreen } from '@/features/care/share-preview-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareSharePreview() {
  const { activeChild } = useSession();
  return <SharePreviewScreen key={activeChild?.id ?? 0} />;
}
