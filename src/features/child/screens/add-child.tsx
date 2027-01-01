import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { createChild, uploadChildAvatar } from '@/api/endpoints/children';
import { ApiError, messageFor } from '@/api/errors';
import { OfflineBanner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { FitPhoto } from '@/features/photo/components/fit-photo';
import { PhotoFailBanner, PhotoPickSheet } from '@/features/photo/components/pick-sheet';
import { DateSheet } from '@/features/child/components/date-sheet';
import { PRONOUNS, ageYears, formatBirthday, pronounCode, toIsoDate } from '@/features/child/lib/format';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function AddChildScreen({ from }: { from?: string }) {
  const router = useRouter();
  const online = useOnline();
  const toast = useToast();
  const session = useSession();
  const [name, setName] = useState('');
  const [nameFocus, setNameFocus] = useState(false);
  const [birthday, setBirthday] = useState<Date | null>(null);
  const [pronoun, setPronoun] = useState('');
  const [callsYou, setCallsYou] = useState('');
  const [dateOpen, setDateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [cropUri, setCropUri] = useState<string | null>(null);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const createdId = useRef<number | null>(null);
  const who = firstWord(name);
  const ready = name.trim().length > 0 && name.trim().length <= 80 && birthday != null && online && !saving;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace(from === 'today' ? ('/(tabs)/today' as Href) : from === 'care' ? ('/(tabs)/care' as Href) : ('/(tabs)/profile' as Href));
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
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    setPhotoSheet(false);
    if (!result.canceled && result.assets[0]?.uri) setCropUri(result.assets[0].uri);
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
      keyboard
      footer={
        <Button
          label="Continue"
          disabled={!ready}
          loading={saving}
          onPress={() => {
            if (!birthday) return;
            setSaving(true);
            void (async () => {
              try {
                let childId = createdId.current;
                if (childId == null) {
                  const child = await createChild({
                    name: name.trim(),
                    birth_date: toIsoDate(birthday),
                    pronouns: pronoun ? (pronounCode(pronoun) ?? undefined) : undefined,
                    calls_you: callsYou.trim() ? callsYou.trim().slice(0, 40) : undefined,
                  });
                  childId = child.id;
                  createdId.current = child.id;
                  session.setActiveChildId(child.id);
                }
                if (photoUri) {
                  try {
                    await uploadChildAvatar(childId, photoUri);
                    setPhotoError(false);
                  } catch {
                    setPhotoError(true);
                    return;
                  }
                }
                await session.refreshChildren();
                if (from === 'today') router.replace('/(tabs)/today' as Href);
                else router.replace({ pathname: '/settings/child/[id]', params: { id: String(childId) } });
              } catch (caught) {
                toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
              } finally {
                setSaving(false);
              }
            })();
          }}
        />
      }>
      <TopBar title="Add a child" onBack={close} close />
      {!online ? <OfflineBanner onRetry={() => undefined} /> : null}
      {photoError ? (
        <PhotoFailBanner
          onRetry={() => {
            const childId = createdId.current;
            if (!childId || !photoUri) return;
            setSaving(true);
            void uploadChildAvatar(childId, photoUri)
              .then(async () => {
                setPhotoError(false);
                await session.refreshChildren();
                if (from === 'today') router.replace('/(tabs)/today' as Href);
                else router.replace({ pathname: '/settings/child/[id]', params: { id: String(childId) } });
              })
              .catch(() => setPhotoError(true))
              .finally(() => setSaving(false));
          }}
        />
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={photoUri ? 'Change photo' : 'Add a photo'} onPress={() => setPhotoSheet(true)} style={{ alignItems: 'center', marginTop: 6 }}>
        <View>
          <View
            style={{
              width: 112,
              height: 112,
              borderRadius: 56,
              backgroundColor: '#F3EADC',
              borderWidth: 2,
              borderStyle: 'dashed',
              borderColor: '#D9C8AE',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={{ width: 112, height: 112, borderRadius: 56 }} contentFit="cover" />
            ) : (
              <Image source={require('../../../../assets/optimized/ico-camera.webp')} style={{ width: 47, height: 47 }} contentFit="contain" />
            )}
          </View>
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
        <Text style={{ marginTop: 8, ...geist('600'), fontSize: 14, color: parent.color.ink2 }}>{photoUri ? 'Change photo' : 'Add a photo'}</Text>
        {photoUri ? (
          <Pressable accessibilityRole="button" onPress={() => setPhotoUri(null)} hitSlop={8}>
            <Text style={{ marginTop: 4, ...geist('600'), fontSize: 14, color: parent.color.ink2, textDecorationLine: 'underline' }}>Remove photo</Text>
          </Pressable>
        ) : null}
      </Pressable>

      <View style={{ marginTop: 14 }}>
        <Text variant="label" style={{ marginBottom: 8 }}>
          Name
        </Text>
        <TextField
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          maxLength={80}
          hint={nameFocus ? 'Just the name your child goes by' : undefined}
          onFocusChange={setNameFocus}
        />
      </View>

      <View style={{ marginTop: 16 }}>
        <Text variant="label" style={{ marginBottom: 8 }}>
          Date of birth
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Date of birth"
          onPress={() => setDateOpen(true)}
          style={{
            height: 56,
            borderRadius: 16,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border2,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}>
          <Text style={{ flex: 1, fontSize: 17, letterSpacing: -0.2, color: birthday ? parent.color.ink : parent.color.ink3 }}>
            {birthday ? formatBirthday(birthday) : 'Choose a date'}
          </Text>
          {birthday ? (
            <View style={{ height: 26, paddingHorizontal: 9, borderRadius: 999, backgroundColor: parent.color.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...geist('600'), fontSize: 12, color: parent.color.goldInk }}>Age {ageYears(birthday)}</Text>
            </View>
          ) : null}
          <Icon name="calendar" size={20} color={parent.color.ink2} />
        </Pressable>
      </View>

      <View style={{ marginTop: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text variant="label">Pronouns</Text>
          <Text variant="small">Optional</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PRONOUNS.map((item) => {
            const on = pronoun === item;
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setPronoun(on ? '' : item)}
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
      </View>

      <View style={{ marginTop: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text variant="label">{who ? `What does ${who} call you?` : 'What does your child call you?'}</Text>
          <Text variant="small">Optional</Text>
        </View>
        <TextField value={callsYou} onChangeText={(next) => setCallsYou(next.slice(0, 40))} autoCapitalize="words" maxLength={40} />
      </View>

      <DateSheet visible={dateOpen} title="Date of birth" value={birthday} onClose={() => setDateOpen(false)} onDone={setBirthday} />
      <PhotoPickSheet
        visible={photoSheet}
        title={who ? `${who}'s picture` : 'Add a photo'}
        onClose={() => setPhotoSheet(false)}
        onTake={() => void pickPhoto('camera')}
        onLibrary={() => void pickPhoto('library')}
      />
    </Screen>
  );
}
