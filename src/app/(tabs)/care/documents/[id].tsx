import { DocumentDetailScreen } from '@/features/care/screens/document-detail-screen';
import { useSession } from '@/providers/session-provider';

export default function CareDocumentDetail() {
  const { activeChild } = useSession();
  return <DocumentDetailScreen key={activeChild?.id ?? 0} />;
}
