import { useMemo, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';

import { createNote, uploadNotePhoto, type NoteBody } from '@/api/endpoints/notes';
import { listSchedule } from '@/api/endpoints/learning';
import { ApiError, isOffline, messageFor } from '@/api/errors';
import type { NoteList, NoteRead } from '@/api/schemas';
import { Icon } from '@/components/ui/icon';
import { useToast } from '@/components/ui/toast';
import { DockedSheet } from '@/features/add/components/sheet';
import { itemArt, starterArt } from '@/features/today/lib/art';
import { clockFromIso, localIsoDate } from '@/features/today/lib/format';
import { queryClient } from '@/queries/client';
import { keys } from '@/queries/keys';
import { useDay } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

type Kind = 'note' | 'win';

type About =
  | { type: 'item'; id: number; title: string; icon: string | null }
  | { type: 'skill'; id: number; title: string; icon: null };

type Link = About & { key: string };

function stashNote(childId: number, note: NoteRead) {
  queryClient.setQueryData<NoteList>(keys.notes(childId), (current) => ({
    child_id: childId,
    notes: [note, ...(current?.notes ?? []).filter((row) => row.id !== note.id)],
  }));
}

export function ComposerSheet({ kind }: { kind: Kind }) {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const day = useDay(childId);
  const schedule = useQuery({
    queryKey: keys.schedule(childId),
    queryFn: ({ signal }) => listSchedule(childId, signal),
    enabled: childId > 0,
  });
  const [text, setText] = useState('');
  const [family, setFamily] = useState(true);
  const [about, setAbout] = useState<About | null>(null);
  const [picking, setPicking] = useState(false);
  const [photo, setPhoto] = useState<{ uri: string; mime: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // A new note or win starts with no tag. The parent picks one only if they want to.
  const selected = about;
  const nothingLabel = kind === 'win' ? 'Nothing, just a win' : 'Nothing, just a note';
  const title = kind === 'note' ? 'Note' : 'Little win';
  const familyLabel = kind === 'note' ? 'Family can see' : 'Family can cheer';
  const when = `Today · ${clockFromIso(new Date().toISOString())}`;

  const links = useMemo(() => {
    const rows: Link[] = [];
    const seen = new Set<string>();
    for (const item of day.data?.items ?? []) {
      if (item.kind === 'LESSON') continue;
      const name = item.title.trim();
      if (!name) continue;
      seen.add(name.toLowerCase());
      rows.push({ key: `item-${item.id}`, type: 'item', id: item.id, title: name, icon: item.icon ?? null });
    }
    for (const row of schedule.data?.schedule ?? []) {
      const name = row.skill_title?.trim() ?? '';
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      rows.push({ key: `skill-${row.skill_id}`, type: 'skill', id: row.skill_id, title: name, icon: null });
    }
    return rows;
  }, [day.data, schedule.data]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href));
  const art = selected?.type === 'skill' ? starterArt.lessons : itemArt(selected?.icon);

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Please allow photo access to continue.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) return;
    setPhoto({ uri: asset.uri, mime: asset.mimeType ?? 'image/jpeg' });
    setError('');
  }

  async function save() {
    const body = text.trim();
    if (!body || busy) return;
    if (childId < 1) {
      setError(messageFor('internal_error'));
      return;
    }
    setBusy(true);
    setError('');
    const payload: NoteBody = {
      child_id: childId,
      kind,
      body,
      happened_on: localIsoDate(),
      visible_to_family: family,
    };
    if (selected) {
      payload.tag = selected.title.slice(0, 40);
      if (selected.type === 'item' && selected.id > 0) payload.day_item_id = selected.id;
      else if (selected.type === 'skill') payload.skill_id = selected.id;
    }
    try {
      const created = await createNote(payload);
      if (kind === 'win' && photo) {
        try {
          const withPhoto = await uploadNotePhoto(created.id, photo.uri, photo.mime);
          stashNote(childId, withPhoto);
        } catch (error) {
          stashNote(childId, created);
          const titleText = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
          toast.show({ title: titleText });
        }
      } else {
        stashNote(childId, created);
      }
      void queryClient.invalidateQueries({ queryKey: keys.notes(childId) });
      router.replace(`/(tabs)/today/notes?saved=${created.id}` as Href);
    } catch (error) {
      setBusy(false);
      if (isOffline(error)) {
        setError(messageFor('offline'));
        return;
      }
      const titleText = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
      setError(titleText);
    }
  }

  function choose(link: Link) {
    if (selected && selected.type === link.type && selected.id === link.id) {
      setAbout(null);
    } else if (link.type === 'item') {
      setAbout({ type: 'item', id: link.id, title: link.title, icon: link.icon });
    } else {
      setAbout({ type: 'skill', id: link.id, title: link.title, icon: null });
    }
    setPicking(false);
  }

  function clearAbout() {
    setAbout(null);
    setPicking(false);
  }

  return (
    <DockedSheet onClose={close}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            accessibilityRole="header"
            style={{ ...geist('600'), fontSize: 23, lineHeight: 28, letterSpacing: -0.7, color: parent.color.ink }}>
            {title}
          </Text>
          <Text variant="small" style={{ marginTop: 2 }}>
            {when}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save"
          accessibilityState={{ disabled: busy || text.trim().length === 0 }}
          disabled={busy || text.trim().length === 0}
          onPress={() => void save()}
          style={({ pressed }) => ({
            height: 40,
            paddingHorizontal: 20,
            borderRadius: 999,
            backgroundColor: parent.color.primary,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: busy || text.trim().length === 0 ? 0.4 : pressed ? 0.85 : 1,
            ...shadow('btnPrimary'),
          })}>
          {busy ? (
            <ActivityIndicator color={parent.color.onPrimary} />
          ) : (
            <Text variant="buttonSm" style={{ color: parent.color.onPrimary }}>
              Save
            </Text>
          )}
        </Pressable>
      </View>

      <View
        style={{
          marginTop: 12,
          minHeight: kind === 'note' ? 96 : 84,
          maxHeight: 140,
          borderRadius: 18,
          backgroundColor: parent.color.surface,
          borderWidth: 1.5,
          borderColor: parent.color.ink,
          paddingHorizontal: 16,
          paddingVertical: 14,
          boxShadow: '0 0 0 4px rgba(27,24,21,0.06)',
        }}>
        <TextInput
          accessibilityLabel={title}
          value={text}
          onChangeText={setText}
          multiline
          autoFocus
          maxLength={4000}
          selectionColor={parent.color.ink}
          textAlignVertical="top"
          style={{
            ...geist('500'),
            fontSize: 16.5,
            lineHeight: 24,
            color: parent.color.ink,
            minHeight: kind === 'note' ? 68 : 56,
            padding: 0,
          }}
        />
      </View>

      <View style={{ marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {links.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={selected ? selected.title : 'Choose what this is about'}
            onPress={() => {
              Keyboard.dismiss();
              setPicking((open) => !open);
            }}
            style={{
              height: 36,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: parent.color.border2,
              backgroundColor: parent.color.surface,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 7,
              paddingLeft: selected ? 4 : 12,
              paddingRight: 12,
            }}>
            {selected && art.source ? (
              <Image source={art.source} style={{ width: 26, height: 26 }} contentFit="contain" />
            ) : null}
            <Text
              numberOfLines={1}
              style={{
                ...geist('500'),
                fontSize: 13.5,
                color: selected ? parent.color.ink : parent.color.ink2,
                maxWidth: 180,
              }}>
              {selected ? selected.title : 'Choose what this is about'}
            </Text>
            <Icon name="chevron-down-2" size={12} color={parent.color.ink3} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={familyLabel}
          accessibilityState={{ selected: family }}
          onPress={() => setFamily((on) => !on)}
          style={{
            height: 36,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: parent.color.border2,
            backgroundColor: parent.color.surface,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7,
            paddingHorizontal: 13,
            opacity: family ? 1 : 0.45,
          }}>
          <Icon name="family-group-2" size={15} color={parent.color.ink} />
          <Text style={{ ...geist('500'), fontSize: 13.5, color: parent.color.ink }}>{familyLabel}</Text>
        </Pressable>
        {kind === 'win' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={photo ? 'Change photo' : 'Add a photo'}
            onPress={() => void pickPhoto()}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: parent.color.border2,
              backgroundColor: parent.color.surface,
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}>
            {photo ? (
              <Image source={{ uri: photo.uri }} style={{ width: 36, height: 36 }} contentFit="cover" />
            ) : (
              <Icon name="camera" size={16} color={parent.color.ink} />
            )}
          </Pressable>
        ) : null}
      </View>

      {picking && links.length > 0 ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{
            marginTop: 8,
            maxHeight: 180,
            borderRadius: 16,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
          }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !selected }}
            accessibilityLabel={nothingLabel}
            onPress={clearAbout}
            style={{
              minHeight: 48,
              paddingHorizontal: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              backgroundColor: !selected ? parent.color.surface2 : 'transparent',
            }}>
            <View style={{ width: 26, height: 26 }} />
            <Text numberOfLines={1} style={{ flex: 1, ...geist('500'), fontSize: 15, color: parent.color.ink }}>
              {nothingLabel}
            </Text>
            {!selected ? <Icon name="tick" size={14} color={parent.color.ink} /> : null}
          </Pressable>
          {links.map((link) => {
            const on = selected?.type === link.type && selected.id === link.id;
            const tile = link.type === 'skill' ? starterArt.lessons : itemArt(link.icon);
            return (
              <Pressable
                key={link.key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={link.title}
                onPress={() => choose(link)}
                style={{
                  minHeight: 48,
                  paddingHorizontal: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  borderTopWidth: 1,
                  borderTopColor: parent.color.border,
                  backgroundColor: on ? parent.color.surface2 : 'transparent',
                }}>
                {tile.source ? (
                  <Image source={tile.source} style={{ width: 26, height: 26 }} contentFit="contain" />
                ) : (
                  <View style={{ width: 26, height: 26 }} />
                )}
                <Text numberOfLines={1} style={{ flex: 1, ...geist('500'), fontSize: 15, color: parent.color.ink }}>
                  {link.title}
                </Text>
                {on ? <Icon name="tick" size={14} color={parent.color.ink} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {!online ? (
        <Text variant="small" style={{ marginTop: 8 }}>
          {messageFor('offline')}
        </Text>
      ) : null}
      {error ? (
        <Text variant="small" style={{ marginTop: 8, color: parent.color.dangerInk }}>
          {error}
        </Text>
      ) : null}
    </DockedSheet>
  );
}
