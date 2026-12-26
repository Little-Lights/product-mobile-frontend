import { MedicinesHistoryScreen } from '@/features/care/screens/medicines-history-screen';
import { useSession } from '@/providers/session-provider';

export default function CareMedicinesHistory() {
  const { activeChild } = useSession();
  return <MedicinesHistoryScreen key={activeChild?.id ?? 0} />;
}
