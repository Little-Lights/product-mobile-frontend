import { SharePreviewScreen } from '@/features/care/screens/share-preview-screen';
import { useSession } from '@/providers/session-provider';

export default function CareSharePreview() {
  const { activeChild } = useSession();
  return <SharePreviewScreen key={activeChild?.id ?? 0} />;
}
