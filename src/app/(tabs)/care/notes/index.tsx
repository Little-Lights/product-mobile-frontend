import { NotesScreen } from '@/features/care/screens/notes-screen';
import { useSession } from '@/providers/session-provider';

export default function CareNotes() {
  const { activeChild } = useSession();
  return <NotesScreen key={activeChild?.id ?? 0} />;
}
