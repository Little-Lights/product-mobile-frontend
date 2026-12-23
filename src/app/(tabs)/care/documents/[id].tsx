import { DocumentDetailScreen } from '@/features/care/document-detail-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareDocumentDetail() {
  const { activeChild } = useSession();
  return <DocumentDetailScreen key={activeChild?.id ?? 0} />;
}
