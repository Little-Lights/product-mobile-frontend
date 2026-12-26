import { MedicalHistoryScreen } from '@/features/care/screens/medical-history-screen';
import { useSession } from '@/providers/session-provider';

export default function CareMedicalHistory() {
  const { activeChild } = useSession();
  return <MedicalHistoryScreen key={activeChild?.id ?? 0} />;
}
