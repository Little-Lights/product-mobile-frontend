import { MedicinesScreen } from '@/features/care/screens/medicines-screen';
import { useSession } from '@/providers/session-provider';

export default function CareMedicines() {
  const { activeChild } = useSession();
  return <MedicinesScreen key={activeChild?.id ?? 0} />;
}
