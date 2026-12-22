import { DocumentsScreen } from '@/features/care/documents-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareDocuments() {
  const { activeChild } = useSession();
  return <DocumentsScreen key={activeChild?.id ?? 0} />;
}
