import { LockScreenPreviewScreen } from '@/features/care/screens/lock-screen-preview-screen';
import { useSession } from '@/providers/session-provider';

export default function CareLockScreenPreview() {
  const { activeChild } = useSession();
  return <LockScreenPreviewScreen key={activeChild?.id ?? 0} />;
}
