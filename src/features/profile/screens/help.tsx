import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';

import { sendIdea } from '@/api/endpoints/learning';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/legal';
import { openUrl } from '@/utils/open-url';
import { ApiError, messageFor } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { List } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { chooses, linesFor } from '@/utils/child-lines';
import { InfoRow, SectionLabel } from '@/features/profile/components/parts';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const SUPPORT = 'hello@littlelights.app';

type AboutTopic = 'whats-new' | 'terms' | 'privacy';

const ABOUT_CONTENT: Record<AboutTopic, { title: string; subtitle: string; items: string[] }> = {
  'whats-new': {
    title: "What's new",
    subtitle: 'Recent improvements in Little Lights',
    items: [
      'Custom per-member family access switches so parents can choose exactly which sections each invited person can see.',
      'Offline document caching on your phone and persistent offline syncing for Today actions.',
      'Inline routine editing, flexible scheduling (every day, specific days, or one date), and visit deletion.',
    ],
  },
  terms: {
    title: 'Terms of use',
    subtitle: 'Plain-language summary',
    items: [
      'Little Lights is a family planning, learning, and care organisation tool. It does not replace medical advice, diagnosis, or emergency services.',
      'You are responsible for the accuracy of care plans, medicines, and emergency contacts you enter, and for who you invite or share links with.',
      'You own the photos, notes, and documents you upload. You can export or delete your account and family data at any time from Settings.',
      'In a medical emergency, always contact your local emergency services immediately.',
    ],
  },
  privacy: {
    title: 'Privacy policy',
    subtitle: 'How your family data is handled',
    items: [
      'Your child profile, routines, notes, and documents are private to your family circle and anyone you explicitly grant access to.',
      'Temporary Lighthouse share links only show the sections you select and can be revoked immediately from Care → Safety & sharing.',
      'Documents are never included in temporary Lighthouse share links, and Little Lights does not sell or share your family data with advertisers.',
      'You can review your privacy consent, export your data, or request account deletion anytime in Settings → Privacy.',
    ],
  },
};

export function HelpScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild } = useSession();
  const words = linesFor(activeChild?.pronouns, firstWord(activeChild?.name));
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [idea, setIdea] = useState(false);
  const [about, setAbout] = useState<AboutTopic | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const questions: [string, string][] = [
    [
      'How do coins and treats work?',
      `You say yes before coins go in. They are spent only when ${words.subject} ${chooses(words)} a treat or something in Pip's shop. Coins are never taken away.`,
    ],
    [
      `How do I share ${words.possessive} passport with school?`,
      'Invite the school by email from Family. They see only what you allow.',
    ],
  ];
  const needle = query.trim().toLowerCase();
  const shown = questions
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => !needle || `${row[0]} ${row[1]}`.toLowerCase().includes(needle));

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await sendIdea(text);
      setDraft('');
      setIdea(false);
      toast.show({ title: 'Sent', dock: 'screen' });
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setSending(false);
    }
  };

  const aboutData = about ? ABOUT_CONTENT[about] : null;

  return (
    <Screen keyboard>
      <TopBar title="Help and feedback" onBack={() => router.back()} />
      <View style={{ marginTop: 8 }}>
        <TextField placeholder="Ask a question" value={query} onChangeText={setQuery} />
      </View>
      <SectionLabel>{needle ? (shown.length ? 'Answers' : 'Nothing found') : 'People often ask'}</SectionLabel>
      {shown.length ? (
        <List>
          {shown.map(({ row, index }, position) => (
            <InfoRow
              key={row[0]}
              title={row[0]}
              detail={open === index ? row[1] : undefined}
              last={position === shown.length - 1}
              onPress={() => setOpen(open === index ? null : index)}
            />
          ))}
        </List>
      ) : null}
      <View style={{ marginTop: 16 }}>
        <List>
          <InfoRow
            title="Talk to a person"
            detail="A real person answers, usually the same day."
            leading={<Image source={require('../../../../assets/images/profile/v12-screens-ico-lifebuoy.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
            onPress={() => {
              void openUrl(`mailto:${SUPPORT}`).then((opened) => {
                if (!opened) toast.show({ title: 'Could not open mail' });
              });
            }}
          />
          <InfoRow
            title="Write to us"
            detail="Send an idea"
            last
            leading={<Image source={require('../../../../assets/images/profile/settings-v2-ico-s-idea.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
            onPress={() => setIdea(true)}
          />
        </List>
      </View>
      <SectionLabel>About</SectionLabel>
      <List>
        <InfoRow title={`Version ${version}`} />
        <InfoRow title="What's new" onPress={() => setAbout('whats-new')} />
        <InfoRow
          title="Terms of use"
          onPress={() => {
            void openUrl(TERMS_URL).then((opened) => {
              if (!opened) setAbout('terms');
            });
          }}
        />
        <InfoRow
          title="Privacy policy"
          last
          onPress={() => {
            void openUrl(PRIVACY_POLICY_URL).then((opened) => {
              if (!opened) setAbout('privacy');
            });
          }}
        />
      </List>
      <BottomSheet visible={idea} onClose={() => setIdea(false)}>
        <Text variant="h3">Write to us</Text>
        <Text variant="t2" style={{ marginTop: 6, marginBottom: 12 }}>
          Send an idea
        </Text>
        <TextField label="Your idea" value={draft} onChangeText={setDraft} multiline autoFocus />
        <View style={{ marginTop: 16 }}>
          <Button label="Send" loading={sending} disabled={!draft.trim()} onPress={() => void send()} />
        </View>
      </BottomSheet>
      <BottomSheet visible={aboutData !== null} onClose={() => setAbout(null)}>
        {aboutData ? (
          <View>
            <Text variant="h3">{aboutData.title}</Text>
            <Text variant="t2" style={{ marginTop: 4, marginBottom: 14 }}>
              {aboutData.subtitle}
            </Text>
            <View style={{ gap: 10 }}>
              {aboutData.items.map((line) => (
                <View key={line} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <Text style={{ fontSize: 15, lineHeight: 21, color: parent.color.accent }}>•</Text>
                  <Text style={{ flex: 1, fontSize: 14.5, lineHeight: 21, color: parent.color.ink }}>{line}</Text>
                </View>
              ))}
            </View>
            <View style={{ marginTop: 18 }}>
              <Button label="Done" onPress={() => setAbout(null)} />
            </View>
          </View>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}
