import { MedicalHistoryScreen } from '@/features/care/medical-history-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareMedicalHistory() {
  const { activeChild } = useSession();
  return <MedicalHistoryScreen key={activeChild?.id ?? 0} />;
}
