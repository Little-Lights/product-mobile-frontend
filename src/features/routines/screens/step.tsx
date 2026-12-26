import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';

import { clearStepPhoto, replaceSteps, uploadStepPhoto, type StepWrite } from '@/api/endpoints/routine';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, OfflineBanner, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { itemArt, stepArt } from '@/features/today/lib/art';
import { explain } from '@/features/routines/lib/shared';
import { useRoutine } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { keys } from '@/queries/keys';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

export function StepEditor({ routineId, index }: { routineId: number; index: number }) {
  const router = useRouter();
  const online = useOnline();
  const queryClient = useQueryClient();
  const routine = useRoutine(routineId);
  const data = routine.data;
  const step = data && index >= 0 && index < data.steps.length ? data.steps[index] : undefined;
  const [text, setText] = useState<string | null>(null);
  const [say, setSay] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);
  const shownText = text ?? step?.text ?? '';
  const shownSay = say ?? step?.say ?? '';
  const photo = preview || mediaUrl(step?.photo_url);
  const pip = stepArt(step?.pic) ?? itemArt(step?.pic || data?.pic).source;
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/(tabs)/today/routine/${routineId}` as Href));

  function payload(nextText: string, nextSay: string): StepWrite[] {
    const steps: StepWrite[] = (data?.steps ?? []).map((row) => ({
      id: row.id,
      text: row.text,
      say: row.say,
      pic: row.pic,
    }));
    const next: StepWrite = { text: nextText, say: nextSay || null, pic: step?.pic ?? 'steps' };
    if (step) steps[index] = { ...next, id: step.id };
    else steps.push(next);
    return steps;
  }

  async function persist(nextText: string, nextSay: string) {
    const updated = await replaceSteps(routineId, payload(nextText.slice(0, 200), nextSay.slice(0, 200)));
    queryClient.setQueryData(keys.routine(routineId), updated);
    return updated;
  }

  async function retake() {
    if (busy || !data) return;
    const body = shownText.trim();
    if (!body) {
      setError('Write what the step says.');
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Please allow photo access to continue.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) return;
    setBusy(true);
    setError('');
    try {
      let stepId = step?.id;
      if (!stepId) {
        const updated = await persist(body, shownSay.trim());
        stepId = updated.steps[index]?.id;
      }
      if (!stepId) throw new Error('missing step');
      await uploadStepPhoto(stepId, asset.uri, asset.mimeType ?? 'image/jpeg');
      setPreview(asset.uri);
      void queryClient.invalidateQueries({ queryKey: keys.routine(routineId) });
    } catch (caught) {
      setError(explain(caught));
    } finally {
      setBusy(false);
    }
  }

  async function keepPips() {
    if (busy) return;
    setPreview(null);
    if (!step?.id || !step.photo_url) return;
    setBusy(true);
    setError('');
    try {
      await clearStepPhoto(step.id);
      void queryClient.invalidateQueries({ queryKey: keys.routine(routineId) });
    } catch (caught) {
      setError(explain(caught));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const body = shownText.trim();
    if (!body || busy || !data) return;
    setBusy(true);
    setError('');
    try {
      await persist(body, shownSay.trim());
      router.back();
    } catch (caught) {
      setError(explain(caught));
      setBusy(false);
    }
  }

  return (
    <Screen
      keyboard
      footer={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ flex: 1, ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>Pip reads this out loud</Text>
          <Button label="Save step" size="sm" onPress={() => void save()} disabled={!shownText.trim()} loading={busy} />
        </View>
      }>
      <TopBar title={`Step ${Math.max(index, 0) + 1}`} onBack={back} />
      {!online && data ? <OfflineBanner onRetry={() => void routine.refetch()} tone="saved" /> : null}
      {routine.isPending && !data ? (
        <View style={{ marginTop: 12 }}>
          <SkeletonRows rows={3} />
        </View>
      ) : null}
      {routine.isError && !data ? (
        <ErrorState
          title="This step didn't load"
          body={online ? 'Check your internet and try again.' : "You're offline. This step will show here once it has loaded on this phone."}
          onRetry={() => void routine.refetch()}
        />
      ) : null}
      {data ? (
        <>
          <View style={{ marginTop: 6, height: 200, borderRadius: 24, overflow: 'hidden', backgroundColor: itemArt(data.pic).fill }}>
            {photo ? (
              <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            ) : pip ? (
              <Image source={pip} style={{ width: '100%', height: '100%' }} contentFit="contain" />
            ) : null}
            <View style={{ position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => void retake()}
                style={chip}>
                <Icon name="camera" size={17} color={parent.color.ink} />
                <Text style={{ ...geist('500'), fontSize: 14, color: parent.color.ink }}>Retake</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void keepPips()} style={chip}>
                <Text style={{ ...geist('500'), fontSize: 14, color: parent.color.ink }}>{'Use Pip\u2019s'}</Text>
              </Pressable>
            </View>
          </View>
          <Text style={label}>What the step says</Text>
          <TextInput
            value={shownText}
            onChangeText={setText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            maxLength={200}
            accessibilityLabel="What the step says"
            style={[
              field,
              focused
                ? { borderWidth: 1.5, borderColor: parent.color.ink, boxShadow: '0px 0px 0px 4px rgba(27,24,21,0.07)' }
                : null,
            ]}
          />
          <Text style={label}>Pip says</Text>
          <TextInput value={shownSay} onChangeText={setSay} maxLength={200} accessibilityLabel="Pip says" style={field} />
          {error ? <Text style={{ marginTop: 12, ...geist('500'), fontSize: 13, color: parent.color.dangerInk }}>{error}</Text> : null}
        </>
      ) : null}
    </Screen>
  );
}

const chip = {
  height: 36,
  borderRadius: 999,
  backgroundColor: 'rgba(255,255,255,0.95)',
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 6,
  paddingHorizontal: 12,
};

const label = {
  marginTop: 16,
  marginBottom: 8,
  marginHorizontal: 2,
  ...geist('600'),
  fontSize: 13,
  lineHeight: 18,
  color: parent.color.ink2,
};

const field = {
  minHeight: 54,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: parent.color.border2,
  backgroundColor: parent.color.surface,
  paddingHorizontal: 16,
  ...geist('500'),
  fontSize: 16,
  color: parent.color.ink,
};
