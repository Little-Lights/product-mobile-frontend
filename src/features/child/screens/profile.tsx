import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { patchChildDetails, uploadChildAvatar, type ChildDetailsPatch } from '@/api/endpoints/children';
import { listSchedule } from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, MissingState, SkeletonRows } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { DateSheet } from '@/features/child/components/date-sheet';
import { FitPhoto } from '@/features/photo/components/fit-photo';
import { PhotoPickSheet } from '@/features/photo/components/pick-sheet';
import {
  LOVE_ART,
  PRONOUNS,
  TALK_ART,
  callsYouLabel,
  formatBirthday,
  lessonsTitle,
  loveChoices,
  lovesCardTitle,
  lovesHelp,
  lovesSheetTitle,
  parseIsoDate,
  pronounCode,
  pronounLabel,
  storyTitle,
  talkTitle,
  toIsoDate,
} from '@/features/child/lib/format';
import { storyGroups, talkOptions, uniqueLabels } from '@/constants/profile-catalog';
import { keys } from '@/queries/keys';
import { useChild } from '@/queries/use-children';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

type Sheet = 'name' | 'pronouns' | 'calls' | 'story' | 'loves' | 'talk' | null;

export function ChildProfile({ childId }: { childId: number }) {
  const router = useRouter();
  const online = useOnline();
  const toast = useToast();
  const client = useQueryClient();
  const session = useSession();
  const query = useChild(childId);
  const schedule = useQuery({
    queryKey: keys.schedule(childId),
    queryFn: ({ signal }) => listSchedule(childId, signal),
    enabled: childId > 0,
  });
  const child = query.data ?? session.children.find((row) => row.id === childId) ?? null;
  const [sheet, setSheet] = useState<Sheet>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [cropUri, setCropUri] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  async function pickPhoto(source: 'camera' | 'library') {
    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      toast.show({ title: 'Please allow photo access to continue.' });
      return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    setPhotoSheet(false);
    if (!result.canceled && result.assets[0]?.uri) setCropUri(result.assets[0].uri);
  }

  async function savePhoto(uri: string) {
    setPhotoBusy(true);
    try {
      const next = await uploadChildAvatar(childId, uri);
      client.setQueryData(keys.child(childId), next);
      await session.refreshChildren();
      setCropUri(null);
    } catch (caught) {
      toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function save(patch: ChildDetailsPatch) {
    const missingStory = patch.story !== undefined && child?.story === undefined;
    const missingLoves = patch.loves !== undefined && child?.loves === undefined;
    const missingTalk = patch.communication !== undefined && child?.communication === undefined;
    if (missingStory || missingLoves || missingTalk) {
      toast.show({
        title: "These details didn't load from the server. Saving now could overwrite what is already stored.",
      });
      return;
    }
    setSaving(true);
    try {
      const next = await patchChildDetails(childId, patch);
      if (
        (patch.story !== undefined && next.story === undefined) ||
        (patch.loves !== undefined && next.loves === undefined) ||
        (patch.communication !== undefined && next.communication === undefined)
      ) {
        toast.show({
          title: 'The server accepted the change but did not return the saved profile fields.',
        });
        return;
      }
      client.setQueryData(keys.child(childId), next);
      await session.refreshChildren();
      void client.invalidateQueries({ queryKey: keys.lighthouse(childId) });
      setSheet(null);
      setDateOpen(false);
    } catch (caught) {
      toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
    } finally {
      setSaving(false);
    }
  }

  const name = child?.name?.trim() ?? '';
  const birthday = parseIsoDate(child?.birth_date);
  const lessons = schedule.data?.schedule.length;

  if (cropUri) {
    return (
      <FitPhoto
        uri={cropUri}
        onRetake={() => setCropUri(null)}
        onUse={(next) => {
          if (!photoBusy) void savePhoto(next);
        }}
      />
    );
  }

  return (
    <Screen>
      <TopBar title={name || 'Child'} onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile' as Href))} />
      {childId < 1 ? <MissingState title="This child is missing" body="Open the profile from Settings." /> : null}
      {!online ? <OfflineBanner onRetry={() => void query.refetch()} /> : null}
      {query.isPending && !child ? <SkeletonRows /> : null}
      {query.isError && !child ? (
        <ErrorState
          title="This profile didn't load"
          body={online ? 'Check your internet and try again.' : "You're offline. Open this profile once while you're online."}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {child ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change photo"
            disabled={photoBusy}
            onPress={() => setPhotoSheet(true)}
            style={{ alignItems: 'center', marginTop: 6 }}>
            <View>
              <Avatar uri={mediaUrl(child.avatar_url)} name={name} size={96} />
              <View
                style={{
                  position: 'absolute',
                  right: -2,
                  bottom: 2,
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: parent.color.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 3,
                  borderColor: parent.color.bg,
                }}>
                <Icon name="camera" size={18} color="#FFFFFF" />
              </View>
            </View>
            <Text style={{ marginTop: 8, ...geist('600'), fontSize: 14, color: parent.color.ink2 }}>
              {photoBusy ? 'Saving photo…' : 'Change photo'}
            </Text>
          </Pressable>

          <View style={{ marginTop: 14, backgroundColor: parent.color.surface, borderRadius: 22, borderWidth: 1, borderColor: parent.color.border, overflow: 'hidden', ...shadow('e1') }}>
            <Field label="Name" value={name} onPress={() => setSheet('name')} />
            <Field label="Birthday" value={birthday ? formatBirthday(birthday) : ''} onPress={() => setDateOpen(true)} />
            <Field label="Pronouns" value={pronounLabel(child.pronouns)} onPress={() => setSheet('pronouns')} />
            <Field label={callsYouLabel(child.pronouns, name)} value={child.calls_you?.trim() ?? ''} onPress={() => setSheet('calls')} last />
          </View>

          <EditCard title={storyTitle(child.pronouns, name)} onEdit={() => setSheet('story')}>
            {(child.story ?? []).map((item) => (
              <Mini key={item} label={item} />
            ))}
          </EditCard>
          <EditCard title={lovesCardTitle(child.pronouns, name)} onEdit={() => setSheet('loves')}>
            {(child.loves ?? []).map((item) => (
              <Mini key={item} label={item} art={LOVE_ART[item]} />
            ))}
          </EditCard>
          <EditCard title={talkTitle(child.pronouns, name)} onEdit={() => setSheet('talk')}>
            {(child.communication ?? []).map((item) => (
              <Mini key={item} label={item === 'Pictures or symbols' ? 'Pictures' : item} art={TALK_ART[item]} />
            ))}
          </EditCard>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={lessonsTitle(child.pronouns, name)}
            onPress={() => router.navigate('/(tabs)/learn' as Href)}
            style={{
              marginTop: 8,
              minHeight: 66,
              paddingHorizontal: 14,
              paddingVertical: 9,
              borderRadius: 22,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 13,
              ...shadow('e1'),
            }}>
            <View style={{ width: 44, height: 44, borderRadius: 13, backgroundColor: '#ECE8F5', alignItems: 'center', justifyContent: 'center' }}>
              <Image source={require('../../../../assets/optimized/day/lessons-play.webp')} style={{ width: 36, height: 36 }} contentFit="contain" />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="t1">{lessonsTitle(child.pronouns, name)}</Text>
              <Text variant="t2">
                {typeof lessons === 'number' ? `${lessons} ${lessons === 1 ? 'lesson' : 'lessons'} · manage in Learn` : 'manage in Learn'}
              </Text>
            </View>
          </Pressable>
          {sheet ? (
        <Editors child={child} sheet={sheet} saving={saving} onClose={() => setSheet(null)} onSave={(patch) => void save(patch)} />
      ) : null}
          <DateSheet
            visible={dateOpen}
            title="Birthday"
            value={birthday}
            onClose={() => setDateOpen(false)}
            onDone={(date) => void save({ birth_date: toIsoDate(date) })}
          />
          <PhotoPickSheet
            visible={photoSheet}
            title="Change photo"
            onClose={() => setPhotoSheet(false)}
            onTake={() => void pickPhoto('camera')}
            onLibrary={() => void pickPhoto('library')}
          />
        </>
      ) : null}
    </Screen>
  );
}

function Field({ label, value, onPress, last }: { label: string; value: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 54,
        paddingHorizontal: 14,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
        backgroundColor: pressed ? parent.color.surface2 : 'transparent',
      })}>
      <Text style={{ flex: 1, ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>{label}</Text>
      <Text style={{ maxWidth: '46%', fontSize: 15, color: parent.color.ink2 }} numberOfLines={1}>
        {value}
      </Text>
      <Icon name="chevron-right" size={16} color={parent.color.ink3} />
    </Pressable>
  );
}

function EditCard({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <View
      style={{
        marginTop: 8,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 22,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        ...shadow('e1'),
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="t1">{title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${title}`} onPress={onEdit} hitSlop={8}>
          <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.accent }}>Edit</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>{children}</View>
    </View>
  );
}

function Mini({ label, art }: { label: string; art?: number }) {
  return (
    <View
      style={{
        height: 34,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: parent.color.border2,
        backgroundColor: parent.color.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingLeft: art ? 4 : 13,
        paddingRight: 13,
      }}>
      {art ? <Image source={art} style={{ width: 24, height: 24 }} contentFit="contain" /> : null}
      <Text style={{ fontSize: 13.5, color: parent.color.ink }}>{label}</Text>
    </View>
  );
}

function Editors({
  child,
  sheet,
  saving,
  onClose,
  onSave,
}: {
  child: ChildRead;
  sheet: Sheet;
  saving: boolean;
  onClose: () => void;
  onSave: (patch: ChildDetailsPatch) => void;
}) {
  const name = child.name?.trim() ?? '';
  return (
    <>
      <NameSheet visible={sheet === 'name'} name={name} saving={saving} onClose={onClose} onSave={(next) => onSave({ name: next })} />
      <PronounSheet
        visible={sheet === 'pronouns'}
        current={pronounLabel(child.pronouns)}
        saving={saving}
        onClose={onClose}
        onSave={(label) => onSave({ pronouns: label ? pronounCode(label) : null })}
      />
      <CallsSheet
        visible={sheet === 'calls'}
        value={child.calls_you?.trim() ?? ''}
        saving={saving}
        onClose={onClose}
        onSave={(next) => onSave({ calls_you: next || null })}
      />
      <PickSheet
        visible={sheet === 'story'}
        title={storyTitle(child.pronouns, name)}
        help="Pick all that fit."
        choices={[...storyGroups['Diagnosed, or being looked at'], ...storyGroups['Day to day']]}
        selected={child.story ?? []}
        saving={saving}
        allowCustom
        onClose={onClose}
        onSave={(items) => onSave({ story: items })}
      />
      <PickSheet
        visible={sheet === 'loves'}
        title={lovesSheetTitle(name)}
        help={lovesHelp(child.pronouns, name)}
        choices={loveChoices()}
        art={LOVE_ART}
        selected={child.loves ?? []}
        saving={saving}
        allowCustom
        onClose={onClose}
        onSave={(items) => onSave({ loves: items })}
      />
      <PickSheet
        visible={sheet === 'talk'}
        title={talkTitle(child.pronouns, name)}
        help="Pick all that fit."
        choices={talkOptions.map((row) => row[1])}
        art={TALK_ART}
        selected={child.communication ?? []}
        note={child.communication_note ?? ''}
        saving={saving}
        onClose={onClose}
        onSave={(items, note) => onSave({ communication: items, communication_note: note ?? null })}
      />
    </>
  );
}

function NameSheet({
  visible,
  name,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  name: string;
  saving: boolean;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const [value, setValue] = useState(name);
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text variant="titleM">Name</Text>
      <View style={{ height: 12 }} />
      <TextField value={value} onChangeText={setValue} autoFocus maxLength={80} />
      <View style={{ height: 16 }} />
      <Button label="Save" loading={saving} disabled={!value.trim()} onPress={() => onSave(value.trim())} />
    </BottomSheet>
  );
}

function CallsSheet({
  visible,
  value: initial,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  value: string;
  saving: boolean;
  onClose: () => void;
  onSave: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text variant="titleM">What they call you</Text>
      <View style={{ height: 12 }} />
      <TextField value={value} onChangeText={(next) => setValue(next.slice(0, 40))} autoFocus maxLength={40} />
      <View style={{ height: 16 }} />
      <Button label="Save" loading={saving} onPress={() => onSave(value.trim())} />
    </BottomSheet>
  );
}

function PronounSheet({
  visible,
  current,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  current: string;
  saving: boolean;
  onClose: () => void;
  onSave: (label: string) => void;
}) {
  const [value, setValue] = useState(current);
  const shown = value;
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text variant="titleM">Pronouns</Text>
      <View style={{ height: 12 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {PRONOUNS.map((item) => {
          const on = shown === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setValue(on ? '' : item)}
              style={{
                height: 42,
                borderRadius: 999,
                paddingHorizontal: on ? 13 : 17,
                backgroundColor: on ? parent.color.ink : parent.color.surface,
                borderWidth: 1,
                borderColor: on ? parent.color.ink : parent.color.border2,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7,
              }}>
              {on ? <Icon name="tick" size={14} color="#FFFFFF" /> : null}
              <Text style={{ fontSize: 15, color: on ? '#FFFFFF' : parent.color.ink }}>{item}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ height: 16 }} />
      <Button label="Save" loading={saving} onPress={() => onSave(shown)} />
    </BottomSheet>
  );
}

function PickSheet({
  visible,
  title,
  help,
  choices,
  selected,
  art,
  note,
  saving,
  allowCustom,
  onClose,
  onSave,
}: {
  visible: boolean;
  title: string;
  help: string;
  choices: string[];
  selected: string[];
  art?: Record<string, number>;
  note?: string;
  saving: boolean;
  allowCustom?: boolean;
  onClose: () => void;
  onSave: (items: string[], note?: string | null) => void;
}) {
  const [picked, setPicked] = useState<string[]>(selected);
  const [own, setOwn] = useState('');
  const [adding, setAdding] = useState(false);
  const [noteValue, setNoteValue] = useState(note ?? '');
  const items = picked;
  const extras = items.filter((item) => !choices.includes(item));

  function toggle(item: string) {
    setPicked((current) => {
      if (current.includes(item)) return current.filter((row) => row !== item);
      if (current.length >= 30) return current;
      return [...current, item];
    });
  }

  function addOwn() {
    const label = own.trim().slice(0, 60);
    if (!label) return;
    setPicked((current) => uniqueLabels([...(current.length ? current : selected), label]));
    setOwn('');
    setAdding(false);
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text variant="titleM" style={{ flex: 1 }}>
          {title}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8}>
          <Icon name="close-x" size={18} color={parent.color.ink} />
        </Pressable>
      </View>
      <Text style={{ marginTop: 8, marginBottom: 14, fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>{help}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {[...choices, ...extras].map((item) => {
          const on = items.includes(item);
          const picture = art?.[item];
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => toggle(item)}
              style={{
                height: 42,
                borderRadius: 999,
                paddingLeft: picture ? 8 : 15,
                paddingRight: 15,
                backgroundColor: on ? parent.color.ink : parent.color.surface,
                borderWidth: 1,
                borderColor: on ? parent.color.ink : parent.color.border2,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7,
              }}>
              {picture ? <Image source={picture} style={{ width: 26, height: 26 }} contentFit="contain" /> : null}
              <Text style={{ fontSize: 15, color: on ? '#FFFFFF' : parent.color.ink }}>{item === 'Pictures or symbols' ? 'Pictures' : item}</Text>
            </Pressable>
          );
        })}
        {allowCustom ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add your own"
            onPress={() => setAdding(true)}
            style={{
              height: 42,
              borderRadius: 999,
              paddingHorizontal: 15,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: parent.color.border2,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}>
            <Icon name="plus-2" size={14} color={parent.color.ink2} />
            <Text style={{ fontSize: 15, color: parent.color.ink2 }}>Add your own</Text>
          </Pressable>
        ) : null}
      </View>
      {adding ? (
        <View style={{ marginTop: 12 }}>
          <TextField
            value={own}
            onChangeText={setOwn}
            placeholder="Add your own"
            autoFocus
            maxLength={60}
            onSubmit={addOwn}
            returnKeyType="done"
          />
        </View>
      ) : null}
      {items.includes('Something else') ? (
        <View style={{ marginTop: 12 }}>
          <TextField value={noteValue} onChangeText={(next) => setNoteValue(next.slice(0, 1000))} placeholder="In your own words" maxLength={1000} />
        </View>
      ) : null}
      <View style={{ height: 16 }} />
      <Button
        label="Save"
        loading={saving}
        onPress={() => {
          const next = uniqueLabels(items);
          onSave(next, items.includes('Something else') ? noteValue.trim() : noteValue.trim() || null);
        }}
      />
    </BottomSheet>
  );
}
