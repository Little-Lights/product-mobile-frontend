import { MedicinesHistoryScreen } from '@/features/care/medicines-history-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareMedicinesHistory() {
  const { activeChild } = useSession();
  return <MedicinesHistoryScreen key={activeChild?.id ?? 0} />;
}
