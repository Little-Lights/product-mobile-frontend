import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { deleteNote, patchNote } from '@/api/endpoints/notes';
import { ApiError, messageFor } from '@/api/errors';
import type { NoteRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { IconButton, TopBar } from '@/components/ui/top-bar';
import { useProfileExit } from '@/features/profile/lib/return-home';
import { addArt } from '@/features/add/lib/art';
import { itemArt } from '@/features/today/lib/art';
import { clockFromIso, localIsoDate } from '@/features/today/lib/format';
import { queryClient } from '@/queries/client';
import { keys } from '@/queries/keys';
import { useCachedNotes, useNotes } from '@/queries/use-notes';
import { useDay } from '@/queries/use-day';
import { useFamily } from '@/queries/use-family';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';
import { parseApiDate } from '@/utils/when';

type Filter = 'all' | 'note' | 'win';

function dayKey(iso: string | null | undefined): string {
  if (!iso) return localIsoDate();
  const date = parseApiDate(iso);
  if (!date) return localIsoDate();
  return localIsoDate(date);
}

function sectionLabel(key: string, today: string, yesterday: string): string {
  if (key === today) return 'Today';
  if (key === yesterday) return 'Yesterday';
  const [year, month, day] = key.split('-').map(Number);
  if (!year || !month || !day) return key;
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function NotesChrome({
  showPlus,
  showFilters,
  filter,
  onFilter,
}: {
  showPlus: boolean;
  showFilters: boolean;
  filter: Filter;
  onFilter: (next: Filter) => void;
}) {
  const router = useRouter();
  const { exit: back } = useProfileExit(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today' as Href);
  });
  return (
    <View>
      <TopBar
        title="Notes and wins"
        onBack={back}
        right={
          showPlus ? (
            <IconButton name="plus" label="Add" onPress={() => router.push('/add' as Href)} iconSize={20} />
          ) : (
            <View style={{ width: 44 }} />
          )
        }
      />
      {showFilters ? (
        <View
          style={{
            marginTop: 4,
            flexDirection: 'row',
            backgroundColor: parent.color.segTrack,
            borderRadius: 999,
            padding: 4,
            gap: 4,
          }}>
          {(
            [
              ['all', 'All'],
              ['note', 'Notes'],
              ['win', 'Little wins'],
            ] as const
          ).map(([key, label]) => {
            const on = filter === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={label}
                onPress={() => onFilter(key)}
                style={{
                  flex: 1,
                  height: 38,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? parent.color.surface : 'transparent',
                  ...(on ? { boxShadow: '0 1px 3px rgba(48,32,16,0.12)' } : null),
                }}>
                <Text
                  style={{
                    ...geist('600'),
                    fontSize: 14,
                    color: on ? parent.color.ink : parent.color.ink2,
                  }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

(NotesChrome as { llPinned?: boolean }).llPinned = true;

function EmptyNotes({
  onWin,
  onNote,
  which,
}: {
  onWin: () => void;
  onNote: () => void;
  which: Filter;
}) {
  const layout = useLayout();
  const wide = layout.device === 'tablet' ? 480 : undefined;
  return (
    <View style={{ alignItems: 'center', marginTop: 90 }}>
      <Image source={addArt.sticker} style={{ width: 120, height: 120 }} contentFit="contain" />
      <Text
        accessibilityRole="header"
        style={{
          marginTop: 14,
          ...geist('600'),
          fontSize: 21,
          letterSpacing: -0.5,
          color: parent.color.ink,
          textAlign: 'center',
        }}>
        Nothing written yet
      </Text>
      {which !== 'note' ? (
        <Text variant="onbSub" style={{ marginTop: 8, textAlign: 'center', maxWidth: 300 }}>
          Little wins are worth keeping. Write one down and the family can cheer it too.
        </Text>
      ) : null}
      <View style={{ width: '100%', maxWidth: wide, alignSelf: 'center', marginTop: 24, gap: 10 }}>
        {which !== 'note' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a little win"
            onPress={onWin}
            style={({ pressed }) => ({
              height: 56,
              borderRadius: 999,
              backgroundColor: parent.color.primary,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              opacity: pressed ? 0.85 : 1,
              ...shadow('btnPrimary'),
            })}>
            <Icon name="star-soft" size={17} color={parent.color.gold} />
            <Text variant="button" style={{ color: parent.color.onPrimary }}>
              Add a little win
            </Text>
          </Pressable>
        ) : null}
        {which !== 'win' ? (
          <Button label="Write a note" icon="write-note" variant="secondary" onPress={onNote} />
        ) : null}
      </View>
    </View>
  );
}

function NoteCard({
  note,
  highlight,
  mine,
  canEdit,
  myName,
  myAvatar,
  icon,
  onPress,
}: {
  note: NoteRead;
  highlight: boolean;
  mine: boolean;
  canEdit: boolean;
  myName: string;
  myAvatar: string | null;
  icon: string | null;
  onPress?: () => void;
}) {
  const who = mine ? 'You' : note.author?.name?.trim() || '';
  const time = clockFromIso(note.created_at);
  const tag = note.skill_title?.trim() || note.tag?.trim() || '';
  const art = itemArt(icon ?? tag);
  const photo = mediaUrl(note.photo_url);

  const inner = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar
          uri={mediaUrl(note.author?.avatar_url) ?? (mine ? myAvatar : null)}
          name={note.author?.name?.trim() || (mine ? myName : who)}
          size={30}
        />
        <Text style={{ flex: 1, fontSize: 14, lineHeight: 18, color: parent.color.ink2 }} numberOfLines={1}>
          {who ? (
            <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink }}>{who}</Text>
          ) : null}
          {who && time ? <Text style={{ fontSize: 14, color: parent.color.ink2 }}>{` · ${time}`}</Text> : null}
          {!who && time ? <Text style={{ fontSize: 14, color: parent.color.ink2 }}>{time}</Text> : null}
        </Text>
        {highlight ? (
          <View
            style={{
              height: 24,
              paddingHorizontal: 9,
              borderRadius: 999,
              backgroundColor: parent.color.ink,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 12, color: '#FFFFFF' }}>Just saved</Text>
          </View>
        ) : note.kind === 'win' ? (
          <View
            style={{
              height: 24,
              paddingHorizontal: 9,
              borderRadius: 999,
              backgroundColor: '#FCF1D9',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
            }}>
            <Icon name="star-gold" size={11} color="#E2A23B" />
            <Text style={{ ...geist('600'), fontSize: 12, color: '#83560A' }}>Little win</Text>
          </View>
        ) : null}
      </View>
      <Text style={{ marginTop: 8, fontSize: 15.5, lineHeight: 22, color: parent.color.ink }}>{note.body}</Text>
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={{
            marginTop: 10,
            width: '100%',
            height: 200,
            borderRadius: 16,
            backgroundColor: parent.color.surface2,
          }}
          contentFit="cover"
        />
      ) : null}
      {tag ? (
        <View style={{ marginTop: 10, flexDirection: 'row' }}>
          <View
            style={{
              height: 28,
              paddingLeft: 4,
              paddingRight: 10,
              borderRadius: 999,
              backgroundColor: parent.color.surface2,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}>
            {art.source ? <Image source={art.source} style={{ width: 22, height: 22 }} contentFit="contain" /> : null}
            <Text numberOfLines={1} style={{ ...geist('600'), fontSize: 12.5, color: parent.color.ink2, maxWidth: 220 }}>
              {tag}
            </Text>
          </View>
        </View>
      ) : null}
    </>
  );

  const cardStyle = {
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: parent.color.surface,
    borderWidth: highlight ? 2 : 1,
    borderColor: highlight ? '#F2C25B' : parent.color.border,
    ...(highlight
      ? { boxShadow: '0 0 0 2px #F2C25B, 0 10px 24px -14px rgba(160,110,20,0.5)' }
      : shadow('e1')),
  };

  if (canEdit && onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${note.kind === 'win' ? 'little win' : 'note'}`}
        onPress={onPress}
        style={({ pressed }) => ({ ...cardStyle, opacity: pressed ? 0.85 : 1 })}>
        {inner}
      </Pressable>
    );
  }

  return <View style={cardStyle}>{inner}</View>;
}

export function NotesScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ saved?: string }>();
  const saved = typeof params.saved === 'string' ? Number(params.saved) : 0;
  const highlight = Number.isInteger(saved) && saved > 0 ? saved : 0;
  const { me, activeChild, ready } = useSession();
  const online = useOnline();
  const childId = activeChild?.id ?? 0;
  const notes = useNotes(childId);
  const cached = useCachedNotes(childId);
  const day = useDay(childId);
  const family = useFamily();
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<NoteRead | null>(null);
  const [draftBody, setDraftBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const page = notes.data ?? (!online ? cached?.page : undefined);
  const savedAt = notes.dataUpdatedAt
    ? new Date(notes.dataUpdatedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : cached?.savedAt;
  const loading = !ready || (childId > 0 && notes.isPending && !page);
  const failed = ready && childId > 0 && notes.isError && !page;
  const rows = page?.notes ?? [];
  const filtered = rows.filter((note) => (filter === 'all' ? true : note.kind === filter));
  const hasAny = rows.length > 0;
  const today = localIsoDate();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = localIsoDate(yesterdayDate);
  const isManager = family.data?.can_manage === true;

  const groups = useMemo(() => {
    const buckets = new Map<string, NoteRead[]>();
    for (const note of filtered) {
      const key = dayKey(note.created_at);
      const list = buckets.get(key) ?? [];
      list.push(note);
      buckets.set(key, list);
    }
    return [...buckets.keys()]
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .map((key) => ({
        key,
        label: sectionLabel(key, today, yesterday),
        rows: buckets.get(key) ?? [],
      }));
  }, [filtered, today, yesterday]);

  const openWin = () => router.push('/add/win' as Href);
  const openNote = () => router.push('/add/note' as Href);
  const iconFor = (note: NoteRead) => {
    const item = day.data?.items.find((row) => row.id === note.day_item_id);
    return item?.icon ?? null;
  };

  const openEdit = (note: NoteRead) => {
    setEditing(note);
    setDraftBody(note.body);
    setConfirmDelete(false);
  };

  const closeEdit = () => {
    if (saving || deleting) return;
    setEditing(null);
    setConfirmDelete(false);
  };

  const refreshNotes = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.notes(childId) }),
      queryClient.invalidateQueries({ queryKey: keys.careNotes(childId) }),
      queryClient.invalidateQueries({ queryKey: keys.journey(childId) }),
    ]);
  };

  const saveEdit = async () => {
    if (!editing || !draftBody.trim() || saving || deleting) return;
    setSaving(true);
    try {
      await patchNote(editing.id, { body: draftBody.trim() });
      await refreshNotes();
      setEditing(null);
      setConfirmDelete(false);
      toast.show({ title: editing.kind === 'win' ? 'Little win updated' : 'Note updated', tick: true });
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setSaving(false);
    }
  };

  const removeEdit = async () => {
    if (!editing || saving || deleting) return;
    setDeleting(true);
    try {
      await deleteNote(editing.id);
      await refreshNotes();
      setEditing(null);
      setConfirmDelete(false);
      toast.show({ title: editing.kind === 'win' ? 'Little win deleted' : 'Note deleted', tick: true });
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen tabs>
      <NotesChrome showPlus={hasAny} showFilters={hasAny} filter={filter} onFilter={setFilter} />
      {!online ? (
        <View style={{ marginTop: 12 }}>
          <OfflineBanner savedAt={savedAt} onRetry={() => void notes.refetch()} />
        </View>
      ) : null}
      {loading ? (
        <View style={{ marginTop: 18 }}>
          <SkeletonRows rows={3} />
        </View>
      ) : null}
      {failed ? (
        <View style={{ marginTop: 20 }}>
          <ErrorState
            title="Notes didn't load"
            body={
              online
                ? 'Check your internet and try again.'
                : "You're offline. Notes and wins will show here once they have loaded on this phone."
            }
            onRetry={() => void notes.refetch()}
          />
        </View>
      ) : null}
      {!loading && !failed && !hasAny ? <EmptyNotes which="all" onWin={openWin} onNote={openNote} /> : null}
      {!loading && !failed && hasAny && filtered.length === 0 ? (
        <EmptyNotes which={filter} onWin={openWin} onNote={openNote} />
      ) : null}
      {!loading && !failed && filtered.length > 0
        ? groups.map((group) => (
            <View key={group.key}>
              <Text
                variant="label"
                style={{
                  marginTop: 18,
                  marginBottom: 6,
                  marginHorizontal: 2,
                  color: parent.color.ink3,
                  letterSpacing: 0.78,
                  textTransform: 'uppercase',
                }}>
                {group.label}
              </Text>
              {group.rows.map((note) => {
                const mine = me?.user.id === note.author?.user_id;
                const canEdit = mine || isManager;
                return (
                  <NoteCard
                    key={note.id}
                    note={note}
                    highlight={note.id === highlight}
                    mine={mine}
                    canEdit={canEdit}
                    myName={me?.profile.name?.trim() ?? ''}
                    myAvatar={mediaUrl(me?.profile.avatar_url)}
                    icon={iconFor(note)}
                    onPress={canEdit ? () => openEdit(note) : undefined}
                  />
                );
              })}
            </View>
          ))
        : null}

      <BottomSheet visible={editing != null} onClose={closeEdit}>
        <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.5, color: parent.color.ink }}>
          {editing?.kind === 'win' ? 'Edit little win' : 'Edit note'}
        </Text>
        <View style={{ marginTop: 14 }}>
          <TextField
            label={editing?.kind === 'win' ? 'What happened' : 'Note'}
            value={draftBody}
            onChangeText={setDraftBody}
            multiline
            maxLength={4000}
          />
        </View>
        <View style={{ marginTop: 18, gap: 10 }}>
          <Button
            label="Save changes"
            loading={saving}
            disabled={!draftBody.trim() || deleting || !online}
            onPress={() => void saveEdit()}
          />
          {confirmDelete ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button label="Cancel" variant="secondary" disabled={deleting} onPress={() => setConfirmDelete(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={deleting ? 'Deleting…' : 'Confirm delete'}
                  variant="red"
                  loading={deleting}
                  disabled={saving || !online}
                  onPress={() => void removeEdit()}
                />
              </View>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={editing?.kind === 'win' ? 'Delete little win' : 'Delete note'}
              disabled={saving || deleting || !online}
              onPress={() => setConfirmDelete(true)}
              style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.dangerInk }}>
                {editing?.kind === 'win' ? 'Delete little win' : 'Delete note'}
              </Text>
            </Pressable>
          )}
        </View>
      </BottomSheet>
    </Screen>
  );
}
