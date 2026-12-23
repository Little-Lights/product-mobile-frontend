import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';

import { sendIdea } from '@/api/endpoints/learning';
import { ApiError, messageFor } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { List } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { chooses, linesFor } from '@/features/child-lines';
import { InfoRow, SectionLabel } from '@/features/profile/parts';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { firstWord } from '@/utils/name';

const SUPPORT = 'hello@littlelights.app';

export function HelpScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild } = useSession();
  const words = linesFor(activeChild?.pronouns, firstWord(activeChild?.name));
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [idea, setIdea] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const questions: [string, string][] = [
    ['How do I get out of child mode?', 'Tap the lock in the corner, then type the grown-up PIN.'],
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
            leading={<Image source={require('../../../assets/images/profile/v12-screens-ico-lifebuoy.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
            onPress={() => void Linking.openURL(`mailto:${SUPPORT}`)}
          />
          <InfoRow
            title="Write to us"
            detail="Send an idea"
            last
            leading={<Image source={require('../../../assets/images/profile/settings-v2-ico-s-idea.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
            onPress={() => setIdea(true)}
          />
        </List>
      </View>
      <SectionLabel>About</SectionLabel>
      <List>
        <InfoRow title={`Version ${version}`} />
        <InfoRow title="What's new" />
        <InfoRow title="Terms of use" />
        <InfoRow title="Privacy policy" last />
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
    </Screen>
  );
}
