import { CareSearchScreen } from '@/features/care/screens/care-search-screen';
import { useSession } from '@/providers/session-provider';

export default function CareSearch() {
  const { activeChild } = useSession();
  return <CareSearchScreen key={activeChild?.id ?? 0} />;
}
