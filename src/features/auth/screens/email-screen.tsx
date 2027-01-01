import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { ApiError, messageFor } from '@/api/errors';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { KeyboardSafeFooter } from '@/components/ui/keyboard-safe-footer';
import { SkeletonRows } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { readLastEmail } from '@/session/prefs';
import { emailMatchesHint, peekInvite } from '@/session/invite-hold';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, parent } from '@/theme/tokens';
import { AuthBody, Paper } from '@/features/auth/components/auth-chrome';
import { emailLooksValid } from '@/features/auth/lib/auth-helpers';

export function EmailScreen() {
  const router = useRouter();
  const session = useSession();
  const toast = useToast();
  const params = useLocalSearchParams<{ intent?: string; notice?: string; email?: string }>();
  const intent = params.intent === 'login' ? 'login' : 'signup';
  const routedEmail = typeof params.email === 'string' ? params.email : '';
  const joining = peekInvite();
  const login = intent === 'login';
  const [email, setEmail] = useState(routedEmail);
  const [emailReady, setEmailReady] = useState(!login || routedEmail.length > 0);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [offline, setOffline] = useState(false);
  const [dismissedNotice, setDismissedNotice] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const noAccount = login && params.notice === 'no-account' && !dismissedNotice;
  const valid = emailLooksValid(email);

  useEffect(() => {
    if (!login || routedEmail) return;
    let live = true;
    void readLastEmail()
      .then((saved) => {
        if (live && saved) setEmail(saved);
      })
      .finally(() => {
        if (live) setEmailReady(true);
      });
    return () => {
      live = false;
    };
  }, [login, routedEmail]);

  async function send() {
    if (!valid) {
      setError("That doesn't look like an email address");
      return;
    }
    if (joining && !emailMatchesHint(email, joining.emailMasked)) {
      setError('This invite was sent to a different email.');
      return;
    }
    setSending(true);
    setError('');
    setOffline(false);
    try {
      const started = await session.sendCode(email.trim());
      router.push({
        pathname: '/(auth)/email-code',
        params: {
          email: email.trim(),
          intent,
          invite: joining ? '1' : '',
          resend: String(started.resend_after_seconds ?? 60),
        },
      } as Href);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'offline') {
        setOffline(true);
        toast.show({ title: messageFor('offline') });
      } else {
        setError(caught instanceof ApiError ? caught.message : "That doesn't look like an email address");
      }
    } finally {
      setSending(false);
    }
  }

  async function tryAnother() {
    setDismissedNotice(true);
    setError('');
    router.setParams({ notice: '' });
    inputRef.current?.focus();
    await session.signOutQuiet();
  }

  if (login && !emailReady) {
    return (
      <Paper>
        <AuthBody band={196} gap={22} title="Log in" sub="We'll email you a 6-digit code. No password.">
          <SkeletonRows rows={2} />
        </AuthBody>
      </Paper>
    );
  }

  return (
    <Paper>
      <AuthBody
        band={196}
        gap={login ? 22 : 26}
        title={login ? 'Log in' : "What's your email?"}
        sub={
          noAccount
            ? undefined
            : joining
              ? "We'll send a code to the address this invite was sent to."
              : login
                ? "We'll email you a 6-digit code. No password."
                : "We'll send you a 6-digit code to sign in. There's no password to remember."
        }
        bareFooter={noAccount}
        footer={
          noAccount ? (
            <KeyboardSafeFooter>
              <View style={{ width: '100%', gap: 20 }}>
                <Button
                  label="Create account with this email"
                  onPress={() => router.replace('/(auth)/your-name' as Href)}
                />
                <Button label="Try another email" variant="secondary" onPress={() => void tryAnother()} />
              </View>
            </KeyboardSafeFooter>
          ) : (
            <Button label="Send code" disabled={!valid || sending} loading={sending} onPress={() => void send()} />
          )
        }>
        {offline ? (
          <View style={{ marginBottom: 12 }}>
            <Banner body="You're offline. We'll keep trying." />
          </View>
        ) : null}
        <TextField
          label="Email"
          value={email}
          inputRef={inputRef}
          onChangeText={(next) => {
            setEmail(next);
            setError('');
            setOffline(false);
            if (noAccount) setDismissedNotice(true);
          }}
          placeholder="you@email.com"
          autoFocus={!noAccount}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          autoCapitalize="none"
          returnKeyType="send"
          onSubmit={() => {
            if (!noAccount) void send();
          }}
          error={error}
          hint={joining?.emailMasked ? `The invite is for ${joining.emailMasked}.` : undefined}
          fontSize={login ? 17 : 16}
          letterSpacing={login ? -0.2 : undefined}
          right={
            email ? (
              <Pressable
                accessibilityLabel="Clear email"
                onPress={() => {
                  setEmail('');
                  if (noAccount) setDismissedNotice(true);
                }}
                hitSlop={8}>
                <Icon name="close-x-filled-circle" size={login ? 20 : 18} color={parent.color.ink3} />
              </Pressable>
            ) : null
          }
        />
        {noAccount ? (
          <View
            style={{
              marginTop: 12,
              padding: 14,
              borderRadius: 16,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              flexDirection: 'row',
              gap: 12,
              alignItems: 'flex-start',
            }}>
            <Image
              source={require('../../../../assets/optimized/ico-mail.webp')}
              style={{ width: 34, height: 34 }}
              contentFit="contain"
            />
            <View style={{ flex: 1 }}>
              <Text variant="t1">No account with this email</Text>
              <Text variant="t2" style={{ marginTop: 2 }}>
                Check it's spelled right, or make a new account with it.
              </Text>
            </View>
          </View>
        ) : login ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Create an account"
            hitSlop={8}
            onPress={() => router.push({ pathname: '/(auth)/email', params: { intent: 'signup' } } as Href)}
            style={{ marginTop: 10, alignSelf: 'flex-start' }}>
            <Text style={{ fontSize: 14, lineHeight: 20, color: parent.color.ink2 }}>
              New here?{' '}
              <Text
                style={{
                  fontFamily: fontFamily.geist600,
                  fontSize: 14,
                  lineHeight: 20,
                  color: parent.color.ink,
                  textDecorationLine: 'underline',
                  textDecorationColor: parent.color.border2,
                }}>
                Create an account
              </Text>
            </Text>
          </Pressable>
        ) : null}
      </AuthBody>
    </Paper>
  );
}
