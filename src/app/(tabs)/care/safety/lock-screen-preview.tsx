import { LockScreenPreviewScreen } from '@/features/care/lock-screen-preview-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareLockScreenPreview() {
  const { activeChild } = useSession();
  return <LockScreenPreviewScreen key={activeChild?.id ?? 0} />;
}
