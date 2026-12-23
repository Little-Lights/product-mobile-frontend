import { NotesScreen } from '@/features/care/notes-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareNotes() {
  const { activeChild } = useSession();
  return <NotesScreen key={activeChild?.id ?? 0} />;
}
