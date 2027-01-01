import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ApiError } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { Segmented, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { CarePageHeader, SheetTopBar } from '@/features/care/components/page-header';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import {
  addCareNote,
  NOTE_TAGS,
  noteSubtitle,
  removeCareNote,
  updateCareNote,
  useCareNotes,
  useCareNotesCache,
  type CareNote,
  type NoteTag,
  type NoteVisibility,
} from '@/features/care/stores/notes-store';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function NotesScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild, me, ready } = useSession();
  const notesQuery = useCareNotes();
  const cache = useCareNotesCache();
  const access = useCareAccess();
  const carer = isCarer(access);
  const record = notesQuery.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const author = firstWord(me?.profile.name) || 'Parent';
  const [query, setQuery] = useState('');
  // Keep the form mounted during exit; each opening gets a fresh session.
  const [sheetState, setSheetState] = useState<{ value: CareNote | 'new' | null; open: boolean; session: number }>({ value: null, open: false, session: 0 });
  const sheet = sheetState.value;
  const setSheet = (next: CareNote | 'new' | null) => setSheetState((previous) => next === null ? { ...previous, open: false } : { value: next, open: true, session: previous.session + 1 });

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'));

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (record?.notes ?? []).filter((note) => {
      if (carer && note.visibility === 'parents') return false;
      if (!needle) return true;
      return `${note.title} ${note.body} ${note.tag} ${note.author}`.toLowerCase().includes(needle);
    });
  }, [carer, query, record?.notes]);

  if (notesQuery.isError) {
    return (
      <Screen>
        <CarePageHeader title="Notes" childName={name} child={activeChild} onBack={goBack} />
        <ErrorState
          title="Care notes didn't load"
          body="Care notes could not be loaded from the server. Nothing here is saved until the request succeeds."
          error={notesQuery.error}
          onRetry={() => void notesQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <CarePageHeader title="Notes" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading notes…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <CarePageHeader title="Notes" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Choose a child to open Notes.</Text>
      </Screen>
    );
  }

  if (carer || record.forbidden) {
    return (
      <Screen>
        <CarePageHeader title="Notes" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Care notes stay with parents and therapists. Carers can view care details and log medicines.</Text>
      </Screen>
    );
  }

  const editing = sheet && sheet !== 'new' ? sheet : null;

  return (
    <Screen keyboard>
      <CarePageHeader title="Notes" childName={name} child={activeChild} onBack={goBack} onAdd={carer ? undefined : () => setSheet('new')} />

      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder="Search notes"
        left={<Icon name="search" size={18} color={parent.color.ink3} />}
        accessibilityLabel="Search notes"
      />

      <View style={{ marginTop: 14 }}>
        <WhiteCard>
          {visible.length ? (
            visible.map((note, index) => (
              <Pressable
                key={note.id}
                accessibilityRole="button"
                accessibilityLabel={note.title}
                onPress={() => (carer ? undefined : setSheet(note))}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderBottomWidth: index === visible.length - 1 ? 0 : 1,
                  borderBottomColor: parent.color.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{note.title}</Text>
                  <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                    {noteSubtitle(note)}
                  </Text>
                </View>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </Pressable>
            ))
          ) : (
            <View style={{ padding: 16 }}>
              <Text variant="small" style={{ color: parent.color.ink2 }}>
                {record.notes.length ? 'No notes match this search.' : `Add the first note for ${name}.`}
              </Text>
            </View>
          )}
        </WhiteCard>
      </View>

      <NoteSheet
        key={sheetState.session}
        visible={sheetState.open}
        childName={name}
        editing={editing}
        onClose={() => setSheet(null)}
        onSave={async (draft) => {
          try {
            if (editing) cache(await updateCareNote(activeChild.id, editing.id, draft));
            else cache(await addCareNote(activeChild.id, draft, author));
            setSheet(null);
          } catch (error) {
            toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that note.' });
          }
        }}
        onDelete={
          editing
            ? async () => {
                try {
                  cache(await removeCareNote(activeChild.id, editing.id));
                  setSheet(null);
                } catch (error) {
                  toast.show({ title: error instanceof ApiError ? error.message : 'Could not delete that note.' });
                }
              }
            : undefined
        }
      />
    </Screen>
  );
}

function NoteSheet({
  visible,
  childName,
  editing,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  childName: string;
  editing: CareNote | null;
  onClose: () => void;
  onSave: (draft: { title: string; body: string; tag: NoteTag; visibility: NoteVisibility }) => void;
  onDelete?: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <NoteSheetBody
        key={editing?.id ?? 'new'}
        childName={childName}
        editing={editing}
        onClose={onClose}
        onSave={onSave}
        onDelete={onDelete}
      />
    </BottomSheet>
  );
}

function NoteSheetBody({
  childName,
  editing,
  onClose,
  onSave,
  onDelete,
}: {
  childName: string;
  editing: CareNote | null;
  onClose: () => void;
  onSave: (draft: { title: string; body: string; tag: NoteTag; visibility: NoteVisibility }) => void;
  onDelete?: () => void;
}) {
  const [title, setTitle] = useState(editing?.title ?? '');
  const [body, setBody] = useState(editing?.body ?? '');
  const [tag, setTag] = useState<NoteTag>(editing?.tag ?? 'Home');
  const [visibility, setVisibility] = useState<NoteVisibility>(editing?.visibility ?? 'parents');
  const [confirm, setConfirm] = useState(false);

  return (
    <View>
      <SheetTopBar
        title={editing ? 'Edit note' : 'Add note'}
        childName={childName}
        canSave={Boolean(title.trim())}
        onCancel={onClose}
        onSave={() => onSave({ title, body, tag, visibility })}
      />
      <TextField label="Title" value={title} onChangeText={setTitle} placeholder="Speech therapy check-in" />
      <Text style={{ ...geist('600'), marginTop: 14, marginBottom: 8, fontSize: 13, color: parent.color.ink2 }}>Tag</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {NOTE_TAGS.map((item) => (
          <Chip key={item} label={item} selected={tag === item} onPress={() => setTag(item)} />
        ))}
      </View>
      <View style={{ height: 12 }} />
      <TextField label="Note" value={body} onChangeText={setBody} placeholder="What should the family remember?" multiline />
      <Text style={{ ...geist('600'), marginTop: 14, fontSize: 13, color: parent.color.ink2 }}>Who can see this note?</Text>
      <Segmented
        tabs={[
          { key: 'parents', label: 'Parents only' },
          { key: 'parents_therapist', label: 'Parents & Therapist' },
        ]}
        value={visibility}
        onChange={(key) => setVisibility(key as NoteVisibility)}
      />
      {onDelete ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          {confirm ? (
            <>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink, textAlign: 'center' }}>
                {`Delete ${editing?.title ?? 'this note'}?`}
              </Text>
              <Button label="Keep note" onPress={() => setConfirm(false)} />
              <Button
                label="Delete note"
                variant="red-soft"
                onPress={onDelete}
                style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: parent.color.danger, backgroundColor: '#FDF1EE' }}
              />
            </>
          ) : (
            <Button
              label="Delete note"
              variant="red-soft"
              onPress={() => setConfirm(true)}
              style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: parent.color.danger, backgroundColor: '#FDF1EE' }}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}
