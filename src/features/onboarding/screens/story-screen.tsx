import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, TextInput, View } from 'react-native';

import { messageFor } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { OfflineBanner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import {
  PICK_LENGTH,
  PICK_MAX,
  exactStoryMatch,
  storyCatalog,
  storyGroups,
  storyMatches,
  uniqueLabels,
} from '@/constants/profile-catalog';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import {
  AddChip,
  LoadingSetup,
  NeedChild,
  PickChip,
  SaveError,
  SectionLabel,
  SetupScreen,
  aboutHref,
  childLabel,
  failureText,
  leave,
  lovesHref,
  persistDetails,
} from '@/features/onboarding/components/setup-chrome';

export function StoryScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, aboutHref)} />;
  if (!session.activeChild) return <NeedChild />;
  return <StoryBody child={session.activeChild} />;
}

function StoryBody({ child }: { child: ChildRead }) {
  const router = useRouter();
  const session = useSession();
  const client = useQueryClient();
  const online = useOnline();
  const layout = useLayout();
  const name = childLabel(child);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);
  const initial = useMemo(() => splitStory(child.story), [child.story]);
  const [picked, setPicked] = useState<string[]>(initial.picked);
  const [extra, setExtra] = useState<string[]>(initial.extra);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const catalog = useMemo(() => [...storyCatalog(), ...extra], [extra]);
  const typed = query.trim().slice(0, PICK_LENGTH);
  const known = exactStoryMatch(catalog, typed);
  const active = focused || typed.length > 0;

  function toggle(item: string) {
    setPicked((current) => {
      if (current.includes(item)) return current.filter((entry) => entry !== item);
      if (current.length >= PICK_MAX) return current;
      return [...current, item];
    });
  }

  function addOwn(raw: string) {
    const label = raw.trim().slice(0, PICK_LENGTH);
    if (!label) {
      searchRef.current?.focus();
      return;
    }
    const match = exactStoryMatch(catalog, label);
    if (match) {
      setPicked((current) => (current.includes(match) || current.length >= PICK_MAX ? current : [...current, match]));
    } else {
      setExtra((current) => (current.some((item) => item.toLowerCase() === label.toLowerCase()) ? current : [...current, label]));
      setPicked((current) => (current.some((item) => item.toLowerCase() === label.toLowerCase()) || current.length >= PICK_MAX ? current : [...current, label]));
    }
    setQuery('');
    setFocused(false);
    Keyboard.dismiss();
  }

  async function save() {
    if (!online) {
      setError(messageFor('offline'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await persistDetails(client, session, child.id, { story: uniqueLabels(picked) });
      router.push(lovesHref);
    } catch (caught) {
      setError(failureText(caught));
    } finally {
      setSaving(false);
    }
  }

  const diagnosed = storyGroups['Diagnosed, or being looked at'].filter((item) => storyMatches(item, query));
  const day = [...storyGroups['Day to day'], ...extra].filter((item, index, list) => {
    return storyMatches(item, query) && list.findIndex((entry) => entry.toLowerCase() === item.toLowerCase()) === index;
  });

  return (
    <SetupScreen
      keyboard
      onBack={() => leave(router, aboutHref)}
      onSkip={() => router.push(lovesHref)}
      footer={<Button label="Continue" loading={saving} onPress={() => void save()} />}>
      {!online ? <OfflineBanner onRetry={() => setError(null)} /> : null}
      <Text
        accessibilityRole="header"
        variant="title"
        style={{ marginTop: 4, fontSize: layout.s(26), lineHeight: layout.s(32), letterSpacing: -1 }}>
        What's part of {name}'s story?
      </Text>
      <Text variant="onbSub" style={{ marginTop: 8 }}>
        Pick anything that fits, so we can suggest the right activities.
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 }}>
        <Icon name="verified-badge-green" size={18} color={parent.color.success} />
        <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, color: '#36643F' }}>
          No diagnosis needed. Pick what you've noticed.
        </Text>
      </View>
      <View
        style={{
          marginTop: 14,
          height: 48,
          borderRadius: 16,
          backgroundColor: focused ? parent.color.surface : parent.color.surface2,
          borderWidth: focused ? 1.5 : 0,
          borderColor: parent.color.ink,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          gap: 10,
          ...(focused ? { boxShadow: '0 0 0 4px rgba(27,24,21,0.07)' } : null),
        }}>
        <Icon name="search" size={19} color={parent.color.ink3} />
        <TextInput
          ref={searchRef}
          value={query}
          onChangeText={(value) => setQuery(value.slice(0, PICK_LENGTH))}
          placeholder="Search, or add your own"
          placeholderTextColor={parent.color.ink3}
          returnKeyType="done"
          onSubmitEditing={() => addOwn(query)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={PICK_LENGTH}
          style={[
            geist('400'),
            {
              flex: 1,
              fontSize: 16,
              color: parent.color.ink,
              paddingVertical: 0,
              ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
            },
          ]}
        />
        {active ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            onPress={() => {
              setQuery('');
              setFocused(false);
              searchRef.current?.blur();
            }}>
            <Text variant="label" style={{ fontSize: 15 }}>
              Cancel
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <SaveError body={error} /> : null}
      {typed && !known ? (
        <View style={{ marginTop: 16 }}>
          <AddChip label={`Add “${typed}”`} onPress={() => addOwn(typed)} />
        </View>
      ) : null}
      {diagnosed.length ? (
        <View>
          <SectionLabel>Diagnosed, or being looked at</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {diagnosed.map((item) => (
              <PickChip key={item} label={item} selected={picked.includes(item)} onPress={() => toggle(item)} />
            ))}
          </View>
        </View>
      ) : null}
      {day.length || !active ? (
        <View>
          <SectionLabel>Day to day</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {day.map((item) => (
              <PickChip key={item} label={item} selected={picked.includes(item)} onPress={() => toggle(item)} />
            ))}
            {!active ? <AddChip label="Add your own" onPress={() => searchRef.current?.focus()} /> : null}
          </View>
        </View>
      ) : null}
    </SetupScreen>
  );
}

function splitStory(saved: string[] | null | undefined) {
  const known = new Set(storyCatalog());
  const picked = uniqueLabels(saved ?? []);
  return { picked, extra: picked.filter((item) => !known.has(item)) };
}
