import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { messageFor } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import {
  loveTiles,
  strengths,
  uniqueLabels,
  wordsFor,
} from '@/constants/profile-catalog';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import {
  AddChip,
  LoadingSetup,
  NeedChild,
  PickChip,
  SaveError,
  SetupScreen,
  childLabel,
  failureText,
  greatHeading,
  greatSheetTitle,
  leave,
  loveArt,
  persistDetails,
  talkHref,
  useInnerWidth,
} from '@/features/onboarding/components/setup-chrome';

export function LovesScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, '/(setup)/story' as Href)} />;
  if (!session.activeChild) return <NeedChild />;
  return <LovesBody child={session.activeChild} />;
}

function LovesBody({ child }: { child: ChildRead }) {
  const router = useRouter();
  const session = useSession();
  const client = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const layout = useLayout();
  const estimated = useInnerWidth();
  const name = childLabel(child);
  const words = wordsFor(child.pronouns, name);
  const initial = useMemo(() => splitLoves(child.loves), [child.loves]);
  const [picked, setPicked] = useState<string[]>(initial.loves);
  const [great, setGreat] = useState<string[]>(initial.great);
  const [custom, setCustom] = useState<string[]>(initial.custom);
  const [grid, setGrid] = useState(0);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [holding, setHolding] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const card = ((grid > 0 ? grid : estimated) - 20) / 3;
  const choices = [...strengths.filter((item) => !custom.includes(item)), ...custom];

  function togglePicture(label: string) {
    setPicked((current) => (current.includes(label) ? current.filter((item) => item !== label) : [...current, label]));
  }

  function toggleGreat(label: string) {
    setGreat((current) => (current.includes(label) ? current.filter((item) => item !== label) : [...current, label]));
  }

  function closeAdd() {
    setAdding(false);
    setRenaming(null);
    setDraft('');
  }

  function addStrength() {
    const label = draft.trim().slice(0, 30);
    if (!label) return;
    const previous = renaming;
    const match = choices.find((item) => item.toLowerCase() === label.toLowerCase() && item !== previous);
    if (previous) {
      if (match) {
        setCustom((current) => current.filter((item) => item !== previous));
        setGreat((current) => {
          const next = current.filter((item) => item !== previous);
          return next.includes(match) ? next : [...next, match];
        });
      } else {
        setCustom((current) => current.map((item) => (item === previous ? label : item)));
        setGreat((current) => current.map((item) => (item === previous ? label : item)));
      }
      closeAdd();
      return;
    }
    if (match) {
      setGreat((current) => (current.includes(match) ? current : [...current, match]));
      closeAdd();
      return;
    }
    setCustom((current) => [...current, label]);
    setGreat((current) => [...current, label]);
    closeAdd();
    toast.show({
      title: `“${label}” added`,
      place: 'top',
      undo: () => {
        setCustom((current) => current.filter((item) => item !== label));
        setGreat((current) => current.filter((item) => item !== label));
      },
    });
  }

  async function save() {
    if (!online) {
      setError(messageFor('offline'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await persistDetails(client, session, child.id, { loves: uniqueLabels([...picked, ...great]) });
      router.push(talkHref);
    } catch (caught) {
      setError(failureText(caught));
    } finally {
      setSaving(false);
    }
  }

  const continueLabel = picked.length ? `Continue with ${picked.length}` : 'Continue';

  return (
    <SetupScreen
      onBack={() => leave(router, '/(setup)/story' as Href)}
      onSkip={() => router.push(talkHref)}
      footer={<Button label={continueLabel} loading={saving} onPress={() => void save()} />}>
      {!online ? <OfflineBanner onRetry={() => setError(null)} /> : null}
      <Text
        accessibilityRole="header"
        variant="title"
        style={{ marginTop: 8, fontSize: layout.s(28), lineHeight: layout.s(34), letterSpacing: -1 }}>
        What does {name} love?
      </Text>
      <Text variant="onbSub" style={{ marginTop: 8 }}>
        We'll bring {words.possessive} favourite things into games and practice, so it feels like play.
      </Text>
      {error ? <SaveError body={error} /> : null}
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 }}
        onLayout={(event) => setGrid(event.nativeEvent.layout.width)}>
        {loveTiles.map(([id, label]) => {
          const on = picked.includes(label);
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={label}
              onPress={() => togglePicture(label)}
              style={({ pressed }) => ({
                width: card,
                height: 100,
                borderRadius: 20,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? parent.color.ink : parent.color.border,
                backgroundColor: parent.color.surface,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                paddingHorizontal: 4,
                opacity: pressed ? 0.9 : 1,
                ...(on ? shadow('e2') : shadow('e1')),
              })}>
              {on ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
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
              <Image source={loveArt[id]} style={{ width: 62, height: 62 }} contentFit="contain" />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{
                  textAlign: 'center',
                  fontFamily: fontFamily.geist600,
                  fontSize: 13.5,
                  lineHeight: 17,
                  letterSpacing: -0.15,
                  color: parent.color.ink,
                }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text
        variant="h3"
        style={{ marginTop: 24, marginBottom: 12, marginHorizontal: 2, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 }}>
        {greatHeading(words)}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {choices.map((item) => (
          <PickChip
            key={item}
            label={item}
            height={42}
            fontSize={15}
            selected={great.includes(item)}
            onPress={() => toggleGreat(item)}
            onLongPress={custom.includes(item) ? () => setHolding(item) : undefined}
          />
        ))}
        <AddChip
          label="Add"
          height={42}
          onPress={() => {
            setRenaming(null);
            setDraft('');
            setAdding(true);
          }}
        />
      </View>
      <BottomSheet visible={adding} onClose={closeAdd}>
        <Text variant="h3" style={{ fontSize: 22, lineHeight: 28 }}>
          {greatSheetTitle(words)}
        </Text>
        <View style={{ height: 12 }} />
        <TextField
          value={draft}
          onChangeText={(value) => setDraft(value.slice(0, 30))}
          autoFocus
          maxLength={30}
          returnKeyType="done"
          onSubmit={addStrength}
          hint="A few words is perfect, like “climbing” or “making us laugh”."
        />
        <View style={{ height: 16 }} />
        <Button label="Add" disabled={!draft.trim()} onPress={addStrength} />
      </BottomSheet>
      <BottomSheet visible={holding != null} onClose={() => setHolding(null)}>
        <Text variant="h3">{holding}</Text>
        <View style={{ height: 16 }} />
        <Button
          label="Rename"
          onPress={() => {
            setDraft(holding ?? '');
            setRenaming(holding);
            setHolding(null);
            setAdding(true);
          }}
        />
        <View style={{ height: 10 }} />
        <Button
          label="Remove"
          variant="secondary"
          onPress={() => {
            const label = holding;
            setCustom((current) => current.filter((item) => item !== label));
            setGreat((current) => current.filter((item) => item !== label));
            setHolding(null);
          }}
        />
      </BottomSheet>
    </SetupScreen>
  );
}

function splitLoves(saved: string[] | null | undefined) {
  const pictures = new Set<string>(loveTiles.map((tile) => tile[1]));
  const known = new Set<string>(strengths);
  const loves: string[] = [];
  const great: string[] = [];
  const custom: string[] = [];
  for (const item of saved ?? []) {
    if (pictures.has(item)) loves.push(item);
    else {
      great.push(item);
      if (!known.has(item as (typeof strengths)[number])) custom.push(item);
    }
  }
  return { loves, great, custom };
}
