import { DocumentsScreen } from '@/features/care/screens/documents-screen';
import { useSession } from '@/providers/session-provider';

export default function CareDocuments() {
  const { activeChild } = useSession();
  return <DocumentsScreen key={activeChild?.id ?? 0} />;
}
