import DateTimePicker from '@/components/ui/date-time-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { ApiError } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { careArt } from '@/features/care/lib/art';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { localDay } from '@/features/care/lib/device-record';
import {
  addMoment,
  JOURNEY_TAGS,
  journeyGroups,
  momentWhen,
  removeMoment,
  updateMoment,
  useJourney,
  useJourneyCache,
  type JourneyMoment,
  type JourneyTag,
} from '@/features/care/stores/journey-store';
import { CarePageHeader, SectionHead, SheetTopBar } from '@/features/care/components/page-header';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const FILTERS = ['All', 'Milestones', 'Medical', 'Everyday'] as const;
type JourneyFilter = (typeof FILTERS)[number];

const tagTone: Record<JourneyTag, { bg: string; fg: string }> = {
  Milestone: { bg: parent.color.goldSoft, fg: parent.color.goldInk },
  Progress: { bg: parent.pill.ok.bg, fg: parent.pill.ok.fg },
  Medical: { bg: parent.pill.accent.bg, fg: parent.pill.accent.fg },
  'From Today': { bg: parent.pill.grey.bg, fg: parent.pill.grey.fg },
  School: { bg: parent.pill.grey.bg, fg: parent.pill.grey.fg },
  Home: { bg: parent.pill.grey.bg, fg: parent.pill.grey.fg },
  Therapy: { bg: parent.pill.grey.bg, fg: parent.pill.grey.fg },
};

function matchesFilter(tag: JourneyTag, filter: JourneyFilter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Milestones') return tag === 'Milestone' || tag === 'Progress';
  if (filter === 'Medical') return tag === 'Medical';
  return tag === 'From Today' || tag === 'School' || tag === 'Home' || tag === 'Therapy';
}

export function JourneyScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild, me, ready } = useSession();
  const journeyQuery = useJourney();
  const cache = useJourneyCache();
  const access = useCareAccess();
  const carer = isCarer(access);
  const record = journeyQuery.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const author = firstWord(me?.profile.name) || 'Parent';
  const [sheet, setSheet] = useState<JourneyMoment | 'new' | null>(null);
  const [filter, setFilter] = useState<JourneyFilter>('All');
  const filtered = useMemo(
    () => (record ? { ...record, moments: record.moments.filter((moment) => matchesFilter(moment.tag, filter)) } : null),
    [record, filter],
  );

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'));

  if (journeyQuery.isError) {
    return (
      <Screen>
        <CarePageHeader title={`${name}'s journey`} childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <ErrorState
          title="Journey didn't load"
          body="Journey could not be loaded from the server. Nothing here is saved until the request succeeds."
          error={journeyQuery.error}
          onRetry={() => void journeyQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <CarePageHeader title={`${name}'s journey`} childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Loading journey…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <CarePageHeader title={`${name}'s journey`} childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Choose a child to open Journey.</Text>
      </Screen>
    );
  }

  const groups = journeyGroups(filtered);
  const editing = sheet && sheet !== 'new' ? sheet : null;

  return (
    <Screen>
      <CarePageHeader
        title={`${name}'s journey`}
        childName={name}
        child={activeChild}
        onBack={goBack}
        showChildLine={false}
        addLabel={carer ? undefined : '+ Add'}
        onAdd={carer ? undefined : () => setSheet('new')}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
        {FILTERS.map((item) => {
          const on = filter === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={item}
              onPress={() => setFilter(item)}
              style={{
                height: 34,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: on ? parent.color.primary : parent.color.surface,
                borderWidth: 1,
                borderColor: on ? parent.color.primary : parent.color.border,
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('600'), fontSize: 13, color: on ? parent.color.onPrimary : parent.color.ink }}>{item}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {groups.length ? (
        groups.map((group) => (
          <View key={group.heading}>
            <SectionHead left={group.heading} />
            <View style={{ gap: 10 }}>
              {group.moments.map((moment) => (
                <Pressable
                  key={moment.id}
                  accessibilityRole="button"
                  accessibilityLabel={moment.title}
                  onPress={() => setSheet(moment)}
                  style={{
                    padding: 14,
                    borderRadius: 18,
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                  }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <View
                      style={{
                        height: 22,
                        paddingHorizontal: 8,
                        borderRadius: 999,
                        backgroundColor: tagTone[moment.tag].bg,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Text style={{ ...geist('600'), fontSize: 11, color: tagTone[moment.tag].fg }}>{moment.tag}</Text>
                    </View>
                    <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{momentWhen(moment.dateISO)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    {moment.photoUri ? (
                      <Image source={{ uri: moment.photoUri }} style={{ width: 44, height: 44, borderRadius: 12 }} contentFit="cover" />
                    ) : (
                      <Image source={careArt.journey} style={{ width: 44, height: 44 }} contentFit="contain" />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{moment.title}</Text>
                      {moment.body ? (
                        <Text style={{ ...geist('400'), marginTop: 4, fontSize: 14, lineHeight: 20, color: parent.color.ink2 }}>
                          {moment.body}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ))
      ) : (
        <View style={{ marginTop: 18, padding: 16, borderRadius: 18, backgroundColor: parent.color.surface, borderWidth: 1, borderColor: parent.color.border }}>
          <Text variant="small" style={{ color: parent.color.ink2 }}>
            {filter === 'All' ? `Add the first moment for ${name}.` : `No ${filter.toLowerCase()} moments yet.`}
          </Text>
        </View>
      )}

      <MomentSheet
        visible={Boolean(sheet)}
        childName={name}
        editing={editing}
        readOnly={carer}
        onClose={() => setSheet(null)}
        onSave={async (draft) => {
          try {
            if (editing) cache(await updateMoment(activeChild.id, editing.id, draft));
            else cache(await addMoment(activeChild.id, draft, author));
            setSheet(null);
          } catch (error) {
            toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that moment.' });
          }
        }}
        onDelete={
          editing
            ? async () => {
                try {
                  cache(await removeMoment(activeChild.id, editing.id));
                  setSheet(null);
                } catch (error) {
                  toast.show({ title: error instanceof ApiError ? error.message : 'Could not delete that moment.' });
                }
              }
            : undefined
        }
      />
    </Screen>
  );
}

function MomentSheet({
  visible,
  childName,
  editing,
  readOnly,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  childName: string;
  editing: JourneyMoment | null;
  readOnly?: boolean;
  onClose: () => void;
  onSave: (draft: { title: string; body: string; tag: JourneyTag; dateISO: string; photoUri?: string }) => void;
  onDelete?: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <MomentSheetBody
        key={editing?.id ?? (visible ? 'new' : 'closed')}
        childName={childName}
        editing={editing}
        readOnly={readOnly}
        onClose={onClose}
        onSave={onSave}
        onDelete={onDelete}
      />
    </BottomSheet>
  );
}

function MomentSheetBody({
  childName,
  editing,
  readOnly,
  onClose,
  onSave,
  onDelete,
}: {
  childName: string;
  editing: JourneyMoment | null;
  readOnly?: boolean;
  onClose: () => void;
  onSave: (draft: { title: string; body: string; tag: JourneyTag; dateISO: string; photoUri?: string }) => void;
  onDelete?: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(editing?.title ?? '');
  const [body, setBody] = useState(editing?.body ?? '');
  const [tag, setTag] = useState<JourneyTag>(editing?.tag === 'From Today' ? 'From Today' : (editing?.tag ?? 'Milestone'));
  const [dateISO, setDateISO] = useState(editing?.dateISO ?? localDay());
  const [photoUri, setPhotoUri] = useState(editing?.photoUri);
  const [picker, setPicker] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const dateValue = new Date(`${dateISO}T12:00:00`);

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      toast.show({ title: 'Please allow photo access to add a picture.' });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) return;
    setPhotoUri(asset.uri);
  };

  return (
    <View>
      <SheetTopBar
        title={readOnly ? 'Moment' : editing ? 'Edit moment' : 'Add moment'}
        childName={childName}
        canSave={!readOnly && Boolean(title.trim())}
        hideSave={readOnly}
        onCancel={onClose}
        onSave={() => {
          if (!readOnly) onSave({ title, body, tag, dateISO, photoUri });
        }}
      />
      {readOnly ? (
        <View style={{ gap: 10 }}>
          <Text style={{ ...geist('700'), fontSize: 20, color: parent.color.ink }}>{title}</Text>
          <Text style={{ ...geist('500'), fontSize: 14, color: parent.color.ink2 }}>{momentWhen(dateISO)}</Text>
          <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink2 }}>{tag}</Text>
          {body ? <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 22, color: parent.color.ink }}>{body}</Text> : null}
          {photoUri ? <Image source={{ uri: photoUri }} style={{ width: '100%', height: 180, borderRadius: 16 }} contentFit="cover" /> : null}
        </View>
      ) : (
        <>
      <TextField label="What happened?" value={title} onChangeText={setTitle} placeholder="Asked for ear defenders on their own" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Date"
        onPress={() => setPicker(true)}
        style={{
          marginTop: 12,
          height: 56,
          borderRadius: 16,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border2,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
        <Text style={{ ...geist('500'), fontSize: 15, color: parent.color.ink2 }}>Date</Text>
        <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{momentWhen(dateISO)}</Text>
      </Pressable>
      {picker ? (
        <DateTimePicker
          value={Number.isNaN(dateValue.getTime()) ? new Date() : dateValue}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, selected) => {
            if (Platform.OS === 'android') setPicker(false);
            if (selected) setDateISO(localDay(selected));
          }}
        />
      ) : null}
      {Platform.OS === 'ios' && picker ? <Button label="Done" size="sm" onPress={() => setPicker(false)} /> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add a photo"
        onPress={() => void pickPhoto()}
        style={{
          marginTop: 12,
          minHeight: 56,
          borderRadius: 16,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border2,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
        <Text style={{ ...geist('500'), fontSize: 15, color: parent.color.ink }}>Add a photo (optional)</Text>
        {photoUri ? <Image source={{ uri: photoUri }} style={{ width: 36, height: 36, borderRadius: 8 }} contentFit="cover" /> : null}
      </Pressable>

      <Text style={{ ...geist('600'), marginTop: 14, marginBottom: 8, fontSize: 13, color: parent.color.ink2 }}>Tag</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {JOURNEY_TAGS.filter((item) => item !== 'From Today' || editing?.tag === 'From Today').map((item) => (
          <Chip key={item} label={item} selected={tag === item} onPress={() => setTag(item)} />
        ))}
      </View>
      <View style={{ height: 12 }} />
      <TextField label="Details (optional)" value={body} onChangeText={setBody} placeholder="A short note about this moment" multiline />

      {onDelete && !readOnly ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          {confirm ? (
            <>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink, textAlign: 'center' }}>
                {`Delete ${editing?.title ?? 'this moment'}?`}
              </Text>
              <Button label="Keep moment" onPress={() => setConfirm(false)} />
              <Button
                label="Delete moment"
                variant="red-soft"
                onPress={onDelete}
                style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: parent.color.danger, backgroundColor: '#FDF1EE' }}
              />
            </>
          ) : (
            <Button
              label="Delete moment"
              variant="red-soft"
              onPress={() => setConfirm(true)}
              style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: parent.color.danger, backgroundColor: '#FDF1EE' }}
            />
          )}
        </View>
      ) : null}
        </>
      )}
    </View>
  );
}
