import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { requestInvitation } from '@/api/endpoints/invites';
import { ApiError, messageFor } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Banner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { TopBar } from '@/components/ui/top-bar';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { fontFamily, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';
import {
  backOrStart,
  emailOk,
  ink,
  ink2,
  searchParam,
} from '@/features/invite/components/invite-chrome';

export function AskInvite() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ who?: string; name?: string; email?: string; parent?: string }>();
  const who = firstWord(searchParam(params.who));
  const [name, setName] = useState(() => searchParam(params.name));
  const [email, setEmail] = useState(() => searchParam(params.email));
  const [parentEmail, setParentEmail] = useState(() => searchParam(params.parent));
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [parentError, setParentError] = useState('');
  const [formError, setFormError] = useState('');
  const [offline, setOffline] = useState(false);
  const [sending, setSending] = useState(false);
  const filled = Boolean(name.trim() && email.trim() && parentEmail.trim());

  async function send() {
    const nextName = name.trim().replace(/\s+/g, ' ');
    const nextEmail = email.trim();
    const nextParent = parentEmail.trim();
    const nameProblem = !nextName ? 'Add your name' : nextName.length > 80 ? 'Use 80 characters or fewer' : '';
    const emailProblem = emailOk(nextEmail) ? '' : "That email doesn't look right";
    const parentProblem = !emailOk(nextParent)
      ? "That email doesn't look right"
      : nextEmail.toLowerCase() === nextParent.toLowerCase()
        ? "You can't send a request to yourself."
        : '';
    setNameError(nameProblem);
    setEmailError(emailProblem);
    setParentError(parentProblem);
    setFormError('');
    setOffline(false);
    if (nameProblem || emailProblem || parentProblem) return;
    setSending(true);
    try {
      await requestInvitation({
        requester_name: nextName,
        requester_email: nextEmail,
        parent_email: nextParent,
      });
      router.push({
        pathname: '/(invite)/sent',
        params: { parent: nextParent, email: nextEmail, ...(who ? { who } : {}) },
      } as Href);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'offline') setOffline(true);
      else if (caught instanceof ApiError && caught.code === 'same_email') setParentError(caught.message);
      else setFormError(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen
      column="onboarding"
      keyboard
      footer={<Button label="Send request" disabled={!filled || sending} loading={sending} onPress={() => void send()} />}>
      <TopBar onBack={() => backOrStart(router)} />
      <View style={{ marginTop: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ fontFamily: fontFamily.geist600, fontSize: 30, lineHeight: 36, letterSpacing: -1, color: ink }}>
          Ask for an invite
        </Text>
        <Text style={{ marginTop: 8, fontFamily: fontFamily.geist400, fontSize: 16, lineHeight: 23, letterSpacing: -0.1, color: ink2 }}>
          We'll email the parent for you. Nothing is shared until they add you.
        </Text>
      </View>
      {!online || offline ? (
        <View style={{ marginTop: 16 }}>
          <Banner body="You're offline. We'll keep trying." actionLabel="Try again" onAction={() => void send()} />
        </View>
      ) : null}
      {formError ? (
        <Text style={{ marginTop: 16, fontFamily: fontFamily.geist600, fontSize: 15, lineHeight: 21, color: parent.color.dangerInk }}>
          {formError}
        </Text>
      ) : null}
      <View style={{ marginTop: 22 }}>
        <TextField
          label="Your name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setNameError('');
            setFormError('');
          }}
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="next"
          maxLength={80}
          fontSize={17}
          letterSpacing={-0.2}
          error={nameError}
        />
      </View>
      <View style={{ marginTop: 16 }}>
        <TextField
          label="Your email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            setEmailError('');
            setFormError('');
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          maxLength={254}
          fontSize={17}
          letterSpacing={-0.2}
          error={emailError}
        />
      </View>
      <View style={{ marginTop: 16 }}>
        <TextField
          label="Parent's email"
          value={parentEmail}
          onChangeText={(value) => {
            setParentEmail(value);
            setParentError('');
            setFormError('');
            setOffline(false);
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="off"
          textContentType="none"
          returnKeyType="send"
          onSubmit={() => void send()}
          maxLength={254}
          fontSize={17}
          letterSpacing={-0.2}
          hint="The parent who looks after the child's space."
          error={parentError}
        />
      </View>
    </Screen>
  );
}
