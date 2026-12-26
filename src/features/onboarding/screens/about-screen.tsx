import DateTimePicker from '@/components/ui/date-time-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { createChild, uploadChildAvatar } from '@/api/endpoints/children';
import { ApiError, messageFor } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { FitPhoto } from '@/features/photo/components/fit-photo';
import { PhotoFailBanner, PhotoPickSheet } from '@/features/photo/components/pick-sheet';
import { useSession } from '@/providers/session-provider';
import { writeActiveChildId } from '@/session/prefs';
import { Text } from '@/theme/text';
import { fontFamily, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

const PRONOUNS = ['He / him', 'She / her', 'They / them', 'Other', 'Prefer not to say'] as const;

function leave(router: ReturnType<typeof useRouter>, fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

function ageYears(born: Date, now = new Date()) {
  let years = now.getFullYear() - born.getFullYear();
  const beforeBirthday =
    now.getMonth() < born.getMonth() ||
    (now.getMonth() === born.getMonth() && now.getDate() < born.getDate());
  if (beforeBirthday) years -= 1;
  return Math.max(0, years);
}

function formatBirthday(date: Date) {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function toIsoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function pronounCode(label: string): string | undefined {
  switch (label) {
    case 'He / him':
      return 'HE';
    case 'She / her':
      return 'SHE';
    case 'They / them':
      return 'THEY';
    case 'Prefer not to say':
      return 'UNSAID';
    case 'Other':
      return 'OTHER';
    default:
      return label ? 'OTHER' : undefined;
  }
}

function mimeFromUri(uri: string) {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
export function AboutScreen() {
  const router = useRouter();
  const layout = useLayout();
  const session = useSession();
  const toast = useToast();
  const now = useMemo(() => new Date(), []);
  const [fullName, setFullName] = useState('');
  const [birthday, setBirthday] = useState<Date | null>(null);
  const [pronoun, setPronoun] = useState('');
  const [customPronoun, setCustomPronoun] = useState('');
  const [callsYou, setCallsYou] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [cropUri, setCropUri] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [dateSheet, setDateSheet] = useState(false);
  const [otherSheet, setOtherSheet] = useState(false);
  const [draft, setDraft] = useState(() => new Date(2020, 2, 14));
  const [saving, setSaving] = useState(false);
  const createdId = useRef<number | null>(null);

  const who = firstWord(fullName) || 'your child';
  const ready = fullName.trim().length > 0 && fullName.trim().length <= 80 && birthday != null;
  const customPronounChosen = pronoun.length > 0 && !(PRONOUNS as readonly string[]).includes(pronoun);

  function choosePronoun(item: (typeof PRONOUNS)[number]) {
    if (item === 'Other') {
      setOtherSheet(true);
      return;
    }
    setPronoun(pronoun === item ? '' : item);
  }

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
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.9,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.9,
          });
    if (result.canceled || !result.assets[0]?.uri) {
      setPhotoSheet(false);
      return;
    }
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > 8 * 1024 * 1024) {
      toast.show({ title: 'Please choose a photo under 8 MB.' });
      return;
    }
    setPhotoSheet(false);
    setCropUri(asset.uri);
  }

  if (cropUri) {
    return (
      <FitPhoto
        uri={cropUri}
        onRetake={() => setCropUri(null)}
        onUse={(next) => {
          setPhotoUri(next);
          setPhotoError(false);
          setCropUri(null);
        }}
      />
    );
  }

  return (
    <Screen
      column="onboarding"
      keyboard
      footer={
        <Button
          label="Continue"
          disabled={!ready || saving}
          loading={saving}
          onPress={() => {
            void (async () => {
              if (!birthday) return;
              const name = fullName.trim();
              const code = pronoun
                ? customPronounChosen
                  ? pronoun.slice(0, 40)
                  : pronounCode(pronoun)
                : undefined;
              setSaving(true);
              try {
                let childId = createdId.current;
                if (childId == null) {
                  const child = await createChild({
                    name,
                    birth_date: toIsoDate(birthday),
                    pronouns: code,
                    calls_you: callsYou.trim() ? callsYou.trim().slice(0, 40) : undefined,
                  });
                  childId = child.id;
                  createdId.current = child.id;
                  await writeActiveChildId(child.id);
                  session.setActiveChildId(child.id);
                }
                if (photoUri) {
                  try {
                    await uploadChildAvatar(childId, photoUri, mimeFromUri(photoUri));
                    setPhotoError(false);
                  } catch {
                    setPhotoError(true);
                    return;
                  }
                }
                await session.refreshChildren();
                router.push('/(setup)/story' as Href);
              } catch (caught) {
                toast.show({
                  title: caught instanceof ApiError ? caught.message : messageFor('internal_error'),
                });
              } finally {
                setSaving(false);
              }
            })();
          }}
        />
      }>
      <TopBar onBack={() => leave(router, '/(setup)/privacy' as Href)} />
      <Text variant="title">About your child</Text>
      {photoError ? (
        <PhotoFailBanner
          onRetry={() => {
            const childId = createdId.current;
            if (!childId || !photoUri) return;
            setSaving(true);
            void uploadChildAvatar(childId, photoUri, mimeFromUri(photoUri))
              .then(async () => {
                setPhotoError(false);
                await session.refreshChildren();
                router.push('/(setup)/story' as Href);
              })
              .catch(() => setPhotoError(true))
              .finally(() => setSaving(false));
          }}
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={photoUri ? 'Change photo' : 'Add a photo'}
        onPress={() => setPhotoSheet(true)}
        style={{ alignItems: 'center', marginTop: 18 }}>
        <View style={{ width: 104, height: 104 }}>
          {photoUri ? (
            <Image
              source={{ uri: photoUri }}
              style={{ width: 104, height: 104, borderRadius: 52 }}
              contentFit="cover"
            />
          ) : (
            <View style={{ width: 104, height: 104, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={104} height={104} style={{ position: 'absolute' }}>
                <Circle cx={52} cy={52} r={50} stroke="#CFC6B6" strokeWidth={1.5} strokeDasharray="4 5" fill="#F7F4EF" />
              </Svg>
              <Icon name="camera" size={26} color={parent.color.ink2} />
            </View>
          )}
          <View
            style={{
              position: 'absolute',
              right: 0,
              bottom: 2,
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: parent.color.ink,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 2,
              borderColor: parent.color.bg,
            }}>
            <Icon name={photoUri ? 'edit-pencil' : 'plus'} size={14} color="#FFFFFF" />
          </View>
        </View>
        <Text variant="t1" style={{ marginTop: 10 }}>
          {photoUri ? 'Change photo' : 'Add a photo'}
        </Text>
        {photoUri ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setPhotoUri(null)}
            hitSlop={8}
            style={{ marginTop: 6, minHeight: 32, justifyContent: 'center' }}>
            <Text variant="label" style={{ color: parent.color.ink2, textDecorationLine: 'underline' }}>
              Remove photo
            </Text>
          </Pressable>
        ) : (
          <Text variant="small" style={{ marginTop: 4 }}>
            Optional
          </Text>
        )}
      </Pressable>
      <View style={{ height: 18 }} />
      <TextField
        label="Their name"
        value={fullName}
        onChangeText={setFullName}
        hint="Just the name your child goes by"
        autoCapitalize="words"
        textContentType="name"
        autoComplete="name"
        returnKeyType="done"
        maxLength={80}
      />
      <Text variant="label" style={{ marginTop: 16, marginBottom: 8 }}>
        Date of birth
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Date of birth"
        onPress={() => {
          setDraft(birthday ?? new Date(2020, 2, 14));
          setDateSheet(true);
        }}
        style={{
          minHeight: 54,
          borderRadius: 16,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border2,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}>
        <Text
          style={{
            flex: 1,
            fontFamily: fontFamily.geist400,
            fontSize: 16,
            color: birthday ? parent.color.ink : parent.color.ink3,
          }}>
          {birthday ? formatBirthday(birthday) : 'Choose a date'}
        </Text>
        {birthday ? (
          <View
            style={{
              height: 28,
              paddingHorizontal: 10,
              borderRadius: 14,
              backgroundColor: parent.color.goldSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ fontFamily: fontFamily.geist600, fontSize: 13, color: parent.color.goldInk }}>
              Age {ageYears(birthday)}
            </Text>
          </View>
        ) : null}
        <Icon name="calendar" size={20} color={parent.color.ink2} />
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 }}>
        <Text variant="label">Pronouns</Text>
        <Text variant="small">Optional</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {PRONOUNS.map((item) => {
          const selected = item === 'Other' ? customPronounChosen : pronoun === item;
          const label = item === 'Other' && customPronounChosen ? pronoun : item;
          return <Chip key={item} label={label} selected={selected} onPress={() => choosePronoun(item)} />;
        })}
      </View>
      <View style={{ height: 16 }} />
      <TextField
        label={`What does ${who === 'your child' ? 'your child' : who} call you?`}
        value={callsYou}
        onChangeText={(value) => setCallsYou(value.slice(0, 40))}
        hint="Optional"
        autoCapitalize="words"
        returnKeyType="done"
        maxLength={40}
      />

      <PhotoPickSheet
        visible={photoSheet}
        title={`Add a photo of ${who}`}
        hint="Next, move and pinch to fit it in the circle."
        onClose={() => setPhotoSheet(false)}
        onTake={() => void pickPhoto('camera')}
        onLibrary={() => void pickPhoto('library')}
      />

      <BottomSheet visible={otherSheet} onClose={() => setOtherSheet(false)}>
        <Text variant="titleM">Pronouns</Text>
        <View style={{ height: 12 }} />
        <TextField
          value={customPronoun}
          onChangeText={(value) => setCustomPronoun(value.slice(0, 20))}
          placeholder="Pronouns, for example ze / zir"
          autoFocus
          maxLength={20}
        />
        <View style={{ height: 16 }} />
        <Button
          label="Save"
          disabled={!customPronoun.trim()}
          onPress={() => {
            setPronoun(customPronoun.trim());
            setOtherSheet(false);
          }}
        />
      </BottomSheet>

      <Modal visible={dateSheet} transparent animationType="fade" onRequestClose={() => setDateSheet(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable
            accessibilityLabel="Close"
            onPress={() => setDateSheet(false)}
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: parent.color.overlay }}
          />
          <View
            style={{
              backgroundColor: parent.color.bg,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: Math.max(layout.insets.bottom, 16) + 8,
            }}>
            <View
              style={{
                width: 40,
                height: 5,
                borderRadius: 3,
                backgroundColor: parent.color.border2,
                alignSelf: 'center',
                marginBottom: 14,
              }}
            />
            <Text variant="titleM" style={{ marginBottom: 8 }}>
              {who === 'your child' ? "Your child's date of birth" : `${who}'s date of birth`}
            </Text>
            <DateTimePicker
              value={draft}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              maximumDate={now}
              minimumDate={new Date(now.getFullYear() - 18, now.getMonth(), now.getDate())}
              onChange={(_, selected) => {
                if (Platform.OS === 'android') setDateSheet(false);
                if (selected) {
                  setDraft(selected);
                  if (Platform.OS === 'android') setBirthday(selected);
                }
              }}
            />
            {Platform.OS === 'ios' || Platform.OS === 'web' ? (
              <Button
                label="Done"
                onPress={() => {
                  setBirthday(draft);
                  setDateSheet(false);
                }}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
