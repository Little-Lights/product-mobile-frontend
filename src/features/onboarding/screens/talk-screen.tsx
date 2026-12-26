import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { limits } from '@/api/limits';
import { messageFor } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { OfflineBanner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import {
  talkOptions,
  uniqueLabels,
} from '@/constants/profile-catalog';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import {
  LoadingSetup,
  NeedChild,
  SaveError,
  SetupScreen,
  childLabel,
  failureText,
  leave,
  lovesHref,
  persistDetails,
  practiceHref,
  talkArt,
} from '@/features/onboarding/components/setup-chrome';

export function TalkScreen() {
  const session = useSession();
  const router = useRouter();
  if (!session.ready) return <LoadingSetup onBack={() => leave(router, lovesHref)} />;
  if (!session.activeChild) return <NeedChild />;
  return <TalkBody child={session.activeChild} />;
}

function TalkBody({ child }: { child: ChildRead }) {
  const router = useRouter();
  const session = useSession();
  const client = useQueryClient();
  const online = useOnline();
  const layout = useLayout();
  const name = childLabel(child);
  const [picked, setPicked] = useState<string[]>(() => (child.communication ?? []).filter((item): item is string => !!item));
  const [other, setOther] = useState(child.communication_note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(title: string) {
    setPicked((current) => (current.includes(title) ? current.filter((item) => item !== title) : [...current, title]));
  }

  async function save() {
    if (!online) {
      setError(messageFor('offline'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const somethingElse = picked.includes('Something else');
      await persistDetails(client, session, child.id, {
        communication: uniqueLabels(picked),
        communication_note: somethingElse ? other.trim().slice(0, limits.communicationNote.max) || null : null,
      });
      router.push(practiceHref);
    } catch (caught) {
      setError(failureText(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SetupScreen
      keyboard
      onBack={() => leave(router, lovesHref)}
      onSkip={() => router.push(practiceHref)}
      footer={<Button label="Continue" loading={saving} onPress={() => void save()} />}>
      {!online ? <OfflineBanner onRetry={() => setError(null)} /> : null}
      <Text
        accessibilityRole="header"
        variant="title"
        style={{ marginTop: 8, fontSize: layout.s(28), lineHeight: layout.s(34), letterSpacing: -1 }}>
        How does {name} tell you things?
      </Text>
      <Text variant="onbSub" style={{ marginTop: 8 }}>
        Pick all that fit. We'll show activities in the same way.
      </Text>
      {error ? <SaveError body={error} /> : null}
      <View style={{ gap: 8, marginTop: 20 }}>
        {talkOptions.map(([id, title, line]) => {
          const on = picked.includes(title);
          return (
            <View
              key={id}
              style={{
                borderRadius: 20,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? parent.color.ink : parent.color.border,
                backgroundColor: parent.color.surface,
                paddingHorizontal: 14,
                paddingVertical: on ? 11.5 : 12,
                ...(on ? shadow('e2') : shadow('e1')),
              }}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={title}
                onPress={() => toggle(title)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Image source={talkArt[id]} style={{ width: 50, height: 50 }} contentFit="contain" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fontFamily.geist600, fontSize: 16, lineHeight: 21, letterSpacing: -0.2, color: parent.color.ink }}>
                    {title}
                  </Text>
                  <Text style={{ marginTop: 2, fontSize: 13.5, lineHeight: 18, color: parent.color.ink3 }}>{line}</Text>
                </View>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 8,
                    borderWidth: 1.5,
                    borderColor: on ? parent.color.ink : parent.color.border2,
                    backgroundColor: on ? parent.color.ink : parent.color.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {on ? <Icon name="tick" size={13} color="#FFFFFF" /> : null}
                </View>
              </Pressable>
              {title === 'Something else' && on ? (
                <View style={{ marginTop: 12 }}>
                  <TextField
                    value={other}
                    onChangeText={(value) => setOther(value.slice(0, limits.communicationNote.max))}
                    placeholder="In your own words"
                    multiline
                    autoFocus
                    maxLength={limits.communicationNote.max}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </SetupScreen>
  );
}
