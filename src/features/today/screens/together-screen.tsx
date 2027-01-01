import { speak, stopSpeaking } from '@/shared/speech';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { createNote } from '@/api/endpoints/notes';
import { postOccurrence, type OccurrenceBody } from '@/api/endpoints/routine';
import { ApiError, isOffline, messageFor } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { IconButton } from '@/components/ui/top-bar';
import { helpArt, stepArt } from '@/features/today/lib/art';
import { himselfLabel, localIsoDate } from '@/features/today/lib/format';
import { Toggle } from '@/features/together/components/together-toggle';
import { enqueue, queuedAt } from '@/offline/queue';
import { useSession } from '@/providers/session-provider';
import { useDay, useDayItem, useRefreshDay, useRoutine } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';

type Help = OccurrenceBody['help'];

const HELP: { help: Help; state: 'DONE' | 'SKIPPED' }[] = [
  { help: 'HIMSELF', state: 'DONE' },
  { help: 'LITTLE_HELP', state: 'DONE' },
  { help: 'TOGETHER', state: 'DONE' },
  { help: 'NOT_TODAY', state: 'SKIPPED' },
];

export function TogetherScreen({ itemId, onDate }: { itemId: number; onDate?: string }) {
  const router = useRouter();
  const toast = useToast();
  const layout = useLayout();
  const online = useOnline();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const day = useDay(childId, onDate);
  const directItem = useDayItem(itemId);
  const refresh = useRefreshDay(childId);
  const item = day.data?.items.find((row) => row.id === itemId) ?? directItem.data;
  const activeDate = onDate ?? day.data?.date ?? localIsoDate();
  const routine = useRoutine(item?.routine_id ?? 0);
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<'step' | 'break' | 'finish' | 'how'>('step');
  const [helpIndex, setHelpIndex] = useState(2);
  const [win, setWin] = useState(true);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const leave = () => {
    stopSpeaking();
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today' as Href);
  };
  const steps = routine.data?.steps ?? [];
  const step = steps[index];
  const last = steps.length > 0 && index === steps.length - 1;
  const say = step?.say?.trim() || '';
  const spoken = [step?.text?.trim(), say].filter((part, index, parts) => Boolean(part) && parts.indexOf(part) === index).join('. ');
  const photo = mediaUrl(step?.photo_url) ?? stepArt(step?.pic);
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => { setPhotoFailed(false); }, [index, photo]);

  useEffect(() => {
    if (view !== 'step' || !spoken) {
      stopSpeaking();
      return;
    }
    speak(spoken);
    return () => stopSpeaking();
  }, [spoken, view]);
  const cardW = Math.min(Math.max(layout.column - 40, 240), 420);
  const cardH = Math.min(cardW * (410 / 350), Math.max(220, layout.height - 430));
  const max = layout.device === 'tablet' ? 480 : undefined;
  const labels = [
    himselfLabel(activeChild?.pronouns),
    'With a little help',
    'We did it together',
    'Not today, and that\u2019s ok',
  ];

  const save = async () => {
    if (!item || childId < 1 || saving) return;
    const choice = HELP[helpIndex] ?? HELP[2];
    if (!choice) return;
    const keepWin = win && choice.state === 'DONE';
    const written = note.trim();
    const body: OccurrenceBody = {
      child_id: childId,
      day_item_id: item.id,
      on_date: activeDate,
      state: choice.state,
      help: choice.help,
      note: written || null,
      win: keepWin,
    };
    setSaving(true);
    try {
      await postOccurrence(body);
      if (keepWin) {
        const winBody = written || labels[helpIndex] || item.title;
        await createNote({
          child_id: childId,
          kind: 'win',
          body: winBody,
          day_item_id: item.id,
          happened_on: activeDate,
          visible_to_family: true,
        });
      }
      refresh();
      toast.show({ title: keepWin ? 'Little win saved' : 'Saved' });
      leave();
    } catch (error) {
      if (isOffline(error)) {
        await enqueue({
          kind: 'occurrence',
          id: `occ-${item.id}-${activeDate}-together`,
          childId,
          dayItemId: item.id,
          onDate: activeDate,
          state: choice.state,
          help: choice.help,
          note: written || undefined,
          win: keepWin,
          createdAt: queuedAt(),
        });
        if (keepWin) {
          await enqueue({
            kind: 'note',
            id: `win-${item.id}-${activeDate}`,
            childId,
            dayItemId: item.id,
            body: written || labels[helpIndex] || item.title,
            happenedOn: activeDate,
            createdAt: queuedAt(),
          });
        }
        toast.show({ title: "You're offline. We'll keep trying." });
        leave();
        return;
      }
      const title = error instanceof ApiError ? messageFor(error.code, error.message) : messageFor('internal_error');
      toast.show({ title });
      setSaving(false);
    }
  };

  const frame = (children: ReactNode, foot?: ReactNode) => (
    <View style={{ flex: 1, backgroundColor: parent.color.bg }}>
      <View
        style={{
          flex: 1,
          paddingTop: layout.insets.top + 7,
          width: '100%',
          maxWidth: layout.device === 'tablet' ? 600 : undefined,
          alignSelf: 'center',
          paddingHorizontal: layout.pad,
        }}>
        {children}
      </View>
      {foot ? (
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: Math.max(layout.insets.bottom, 16),
            width: '100%',
            maxWidth: max,
            alignSelf: 'center',
            gap: 10,
          }}>
          {foot}
        </View>
      ) : null}
    </View>
  );

  if (((day.isPending || directItem.isPending) && !item) || (item?.routine_id && routine.isPending)) {
    return frame(
      <>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        <SkeletonRows rows={3} />
      </>,
    );
  }

  if ((!item && (day.isError || directItem.isError)) || routine.isError) {
    return frame(
      <>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        {!online ? (
          <Text style={{ marginBottom: 12, color: parent.color.ink2 }}>You&apos;re offline. We&apos;ll keep trying.</Text>
        ) : null}
        <ErrorState
          title="This didn't load"
          body="Check your internet and try again."
          onRetry={() => {
            void day.refetch();
            void directItem.refetch();
            void routine.refetch();
          }}
        />
      </>,
    );
  }

  if (!item || steps.length === 0) {
    return frame(
      <>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        <Text accessibilityRole="header" variant="display" style={{ textAlign: 'center', marginTop: 24 }}>
          {item?.title ?? 'Do it together'}
        </Text>
        <Text style={{ textAlign: 'center', marginTop: 8 }}>This one has no steps yet.</Text>
      </>,
      <Button label="Back" variant="secondary" onPress={leave} />,
    );
  }

  if (view === 'break' && step) {
    return frame(
      <>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        <View style={{ width: 200, height: 200, alignSelf: 'center', marginTop: 24 }}>
          <Image source={helpArt} style={{ width: 200, height: 200 }} contentFit="contain" accessibilityLabel="Take a break" />
        </View>
        <Text accessibilityRole="header" variant="display" style={{ textAlign: 'center', marginTop: 26 }}>
          Take a break
        </Text>
        <Text style={{ marginTop: 8, textAlign: 'center' }}>
          We&apos;ll wait here. When you&apos;re both ready, you&apos;ll start again at {step.text}.
        </Text>
      </>,
      <>
        <Button label="Carry on" onPress={() => setView('step')} />
        <Button
          label="Stop for today"
          variant="secondary"
          onPress={() => {
            toast.show({ title: 'Stopped for today' });
            leave();
          }}
        />
        <Text style={{ textAlign: 'center', fontSize: 13, lineHeight: 18, color: parent.color.ink3 }}>
          Stopping is fine. Nothing is marked as missed.
        </Text>
      </>,
    );
  }

  if ((view === 'finish' || view === 'how') && item) {
    return (
      <>
        {frame(
          <>
            <View style={{ height: 56, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' }}>
              <IconButton name="close-x" label="Close" onPress={leave} />
            </View>
            <View style={{ flex: 1 }} />
            <Text accessibilityRole="header" variant="display" style={{ textAlign: 'center' }}>
              {item.title}
            </Text>
            <Text
              style={{
                marginTop: 8,
                textAlign: 'center',
                ...geist('500'),
                fontSize: 25,
                lineHeight: 30,
                color: parent.color.accent,
              }}>
              Lovely work, you two.
            </Text>
            <Text style={{ marginTop: 8, textAlign: 'center' }}>Take a moment together first. There&apos;s no rush.</Text>
          </>,
          <>
            <Button label="How did it go?" onPress={() => setView('how')} />
            <Button label="Not now" variant="ghost" onPress={leave} />
          </>,
        )}
        <BottomSheet visible={view === 'how'} onClose={() => setView('finish')}>
          <Text accessibilityRole="header" variant="h3">
            How did it go?
          </Text>
          <Text style={{ marginTop: 4 }}>{item.title}</Text>
          <View style={{ marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {labels.map((label, choice) => {
              const on = helpIndex === choice;
              return (
                <Pressable
                  key={label}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={label}
                  onPress={() => setHelpIndex(choice)}
                  style={{
                    width: '48%',
                    flexGrow: 1,
                    minHeight: 88,
                    borderRadius: 20,
                    backgroundColor: on ? '#FFFDF8' : parent.color.surface,
                    borderWidth: on ? 1.5 : 1,
                    borderColor: on ? parent.color.ink : parent.color.border,
                    padding: on ? 11.5 : 12,
                    ...shadow('e1'),
                  }}>
                  <Text style={{ ...geist('600'), fontSize: 14.5, lineHeight: 18, letterSpacing: -0.2, color: parent.color.ink }}>
                    {label}
                  </Text>
                  {on ? (
                    <View
                      style={{
                        position: 'absolute',
                        right: 10,
                        top: 10,
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: parent.color.ink,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Icon name="tick" size={12} color="#FFFFFF" />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          <View style={{ marginTop: 12 }}>
            <TextField label="Add a note, if you like" value={note} onChangeText={setNote} placeholder="Add a note, if you like" maxLength={300} />
          </View>
          <View
            style={{
              marginTop: 10,
              minHeight: 60,
              borderRadius: 22,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingHorizontal: 14,
              ...shadow('e1'),
            }}>
            <Icon name="star-soft" size={22} color={parent.color.gold} />
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('500'), fontSize: 15.5, letterSpacing: -0.2, color: parent.color.ink }}>Save as a little win</Text>
              <Text variant="t2">Family can cheer it</Text>
            </View>
            <Toggle label="Save as a little win" value={win && helpIndex !== 3} onChange={setWin} />
          </View>
          <View style={{ marginTop: 14 }}>
            <Button label="Save" loading={saving} onPress={() => void save()} />
          </View>
        </BottomSheet>
      </>
    );
  }

  if (!step) return null;

  return frame(
    <>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center' }}>
        <IconButton name="close-x" label="Stop" onPress={leave} />
      </View>
      {!online ? (
        <Text style={{ marginBottom: 8, fontSize: 13, color: parent.color.ink3 }}>You&apos;re offline. Showing what was saved.</Text>
      ) : null}
      <View
        style={{
          marginTop: 12,
          alignSelf: 'center',
          width: cardW,
          height: cardH,
          borderRadius: 36,
          overflow: 'hidden',
          backgroundColor: parent.color.surface,
          ...shadow('e2'),
        }}>
        {photo && !photoFailed ? (
          <Image
            source={typeof photo === 'string' ? { uri: photo } : photo}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            accessibilityLabel={step.text}
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <View style={{ flex: 1, backgroundColor: parent.color.surface2, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: parent.color.ink3 }}>Picture unavailable</Text></View>
        )}
      </View>
      <View style={{ alignItems: 'center', marginTop: 22 }}>
        <Text accessibilityRole="header" style={{ textAlign: 'center', ...geist('600'), fontSize: 32, lineHeight: 37, letterSpacing: -1, color: parent.color.ink }}>
          {step.text}
        </Text>
        {say ? (
          <Text
            style={{
              marginTop: 10,
              textAlign: 'center',
              ...geist('500'),
              fontSize: 23,
              lineHeight: 28,
              color: parent.color.ink2,
            }}>
            {`Say \u201C${say}\u201D`}
          </Text>
        ) : null}
      </View>
    </>,
    <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {index > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back a step"
            onPress={() => setIndex(index - 1)}
            style={({ pressed }) => ({
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.85 : 1,
              ...shadow('e1'),
            })}>
            <Icon name="back-chevron-left" size={22} color={parent.color.ink} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={last ? 'All done' : 'Next'}
          onPress={() => (last ? setView('finish') : setIndex(index + 1))}
          style={({ pressed }) => ({
            flex: 1,
            height: 56,
            borderRadius: 999,
            backgroundColor: parent.color.ink,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            opacity: pressed ? 0.85 : 1,
            ...shadow('btnPrimary'),
          })}>
          <Text style={{ ...geist('600'), fontSize: 16, letterSpacing: -0.2, color: '#FFFFFF' }}>{last ? 'All done' : 'Next'}</Text>
          <Icon name={last ? 'tick' : 'chevron-right'} size={18} color="#FFFFFF" />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="We need a break"
        onPress={() => setView('break')}
        style={{ height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <Icon name="pause-circle" size={19} color={parent.color.ink2} />
        <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink2 }}>We need a break</Text>
      </Pressable>
    </>,
  );
}
