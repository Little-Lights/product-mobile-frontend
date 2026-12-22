import { CareSearchScreen } from '@/features/care/care-search-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareSearch() {
  const { activeChild } = useSession();
  return <CareSearchScreen key={activeChild?.id ?? 0} />;
}
