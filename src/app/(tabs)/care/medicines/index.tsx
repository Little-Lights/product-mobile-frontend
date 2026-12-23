import { MedicinesScreen } from '@/features/care/medicines-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareMedicines() {
  const { activeChild } = useSession();
  return <MedicinesScreen key={activeChild?.id ?? 0} />;
}
