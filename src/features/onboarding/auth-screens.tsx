import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';

import { ApiError, messageFor } from '@/api/errors';
import { updateProfileName } from '@/api/endpoints/me';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { KeyboardSafeFooter } from '@/components/ui/keyboard-safe-footer';
import { IconButton } from '@/components/ui/top-bar';
import { OtpInput } from '@/components/ui/otp-input';
import { EmptyState, SkeletonRows } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { readLastEmail } from '@/session/prefs';
import { clearInvite, emailMatchesHint, peekInvite } from '@/session/invite-hold';
import { finishHeldInvite } from '@/session/finish-invite';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { firstWord } from '@/utils/name';
import { fontFamily, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

function leave(router: ReturnType<typeof useRouter>, fallback: Href = '/(auth)/welcome' as Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

function emailLooksValid(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 3 && trimmed.includes('@') && trimmed.includes('.');
}

function formatResend(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function Paper({ children, warm }: { children: ReactNode; warm?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg }}>
      <LinearGradient
        colors={
          warm
            ? ['#F7E4C4', '#F7E4C4', '#F4E8D6']
            : ['#F6E2C2', '#F7E6CB', '#F6EEE2', parent.color.bg]
        }
        locations={warm ? [0, 0.55, 1] : [0, 0.24, 0.5, 0.83]}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
      {children}
    </View>
  );
}

/** Cropped house hero used on auth screens (sizes follow the 390-wide design). */
export function House({
  height,
  left = 0,
  top,
  w = 390,
  h = 520,
  fade,
  fadeTo = '#F7E4C4',
  fadeStop = 1,
  scale = 1,
}: {
  height: number;
  left?: number;
  top: number;
  w?: number;
  h?: number;
  fade: number;
  fadeTo?: string;
  fadeStop?: number;
  scale?: number;
}) {
  const layout = useLayout();
  const k = Math.max(1, layout.width / 390) * scale;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: height * k, overflow: 'hidden', zIndex: 0 }}>
      <Image
        source={require('../../../assets/images/hero-house.jpg')}
        style={{
          position: 'absolute',
          left: left * k + (layout.width - 390 * k) / 2,
          top: top * k,
          width: w * k,
          height: h * k,
        }}
        contentFit="cover"
        contentPosition="center"
      />
      <LinearGradient
        colors={['rgba(247,228,196,0)', fadeTo]}
        locations={[0, fadeStop]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: fade }}
      />
    </View>
  );
}

function AuthBody({
  band,
  title,
  sub,
  children,
  footer,
  onBack,
  gap = 26,
  bareFooter = false,
}: {
  band: number;
  title: string;
  sub?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
  gap?: number;
  bareFooter?: boolean;
}) {
  const layout = useLayout();
  const router = useRouter();
  const short = band < 150;
  return (
    <View style={{ flex: 1 }}>
      <House height={band} top={-62} fade={88} fadeTo="#F7E6CB" />
      <KeyboardAwareScrollView
        bottomOffset={110}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: layout.insets.top + 7,
          paddingHorizontal: layout.pad,
          paddingBottom: 24,
          maxWidth: 480,
          width: '100%',
          alignSelf: 'center',
        }}>
        <View style={{ height: 56, flexDirection: 'row', alignItems: 'center' }}>
          <IconButton name="back-chevron-left" label="Back" onPress={onBack ?? (() => leave(router))} />
        </View>
        <View style={{ height: short ? 8 : band - 114 }} />
        {title ? (
          <Text
            accessibilityRole="header"
            style={{
              marginTop: 14,
              fontFamily: fontFamily.geist600,
              fontSize: layout.width < 360 ? 27 : 30,
              lineHeight: 36,
              letterSpacing: -1,
              color: parent.color.ink,
            }}>
            {title}
          </Text>
        ) : null}
        {sub ? (
          typeof sub === 'string' ? (
            <Text
              style={{
                fontFamily: fontFamily.geist400,
                fontSize: 16,
                lineHeight: 23,
                letterSpacing: -0.1,
                color: parent.color.ink2,
                marginTop: 8,
              }}>
              {sub}
            </Text>
          ) : (
            <View style={{ marginTop: 8 }}>{sub}</View>
          )
        ) : null}
        <View style={{ marginTop: gap }}>{children}</View>
      </KeyboardAwareScrollView>
      {footer ? (
        bareFooter ? (
          footer
        ) : (
        <KeyboardStickyView offset={{ closed: 0, opened: 12 }}>
          <View
            style={{
              paddingHorizontal: layout.pad,
              paddingTop: 8,
              paddingBottom: Math.max(layout.insets.bottom, 12),
              maxWidth: 480,
              width: '100%',
              alignSelf: 'center',
            }}>
            {footer}
          </View>
        </KeyboardStickyView>
        )
      ) : null}
    </View>
  );
}

export function WelcomeScreen() {
  const layout = useLayout();
  const router = useRouter();
  const session = useSession();
  const bottomGap = Math.max(layout.insets.bottom, 16) + 8;
  useEffect(() => {
    if (session.status === 'signed-in') router.replace('/' as Href);
  }, [router, session.status]);
  return (
    <Paper warm>
      <View style={{ flex: 1 }}>
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <Image
          source={require('../../../assets/images/hero-house.jpg')}
          style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
          contentFit="cover"
          contentPosition="top"
        />
        <LinearGradient
          colors={['rgba(247,228,196,0)', '#F7E4C4']}
          locations={[0, 0.8]}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 140 }}
        />
      </View>
      {layout.height >= 700 ? (
        <View
          style={{
            position: 'absolute',
            top: layout.insets.top + 13,
            left: 0,
            right: 0,
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            zIndex: 3,
          }}>
          <Text style={{ color: '#E2A23B', fontSize: 16 }}>✦</Text>
          <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15, color: parent.color.ink }}>Little Lights</Text>
        </View>
      ) : null}
      <View
        style={{
          flexShrink: 0,
          paddingHorizontal: 24,
          paddingBottom: bottomGap,
          alignItems: 'center',
          zIndex: 4,
        }}>
        <View style={{ width: '100%', maxWidth: 432, alignItems: 'center' }}>
          <Text
            style={{
              alignSelf: 'stretch',
              fontFamily: fontFamily.geist600,
              fontSize: 36,
              lineHeight: 38,
              letterSpacing: -1.4,
              color: parent.color.ink,
              textAlign: 'center',
            }}>
            Every little step,
          </Text>
          <Text
            style={{
              alignSelf: 'stretch',
              fontFamily: fontFamily.serifItalic,
              fontSize: 44,
              lineHeight: 44,
              letterSpacing: -0.5,
              color: parent.color.ink,
              textAlign: 'center',
            }}>
            together.
          </Text>
          <Text
            style={{
              fontFamily: fontFamily.geist400,
              fontSize: 15.5,
              lineHeight: 21,
              color: parent.color.ink2,
              alignSelf: 'stretch',
              textAlign: 'center',
              marginTop: 8,
              maxWidth: 320,
            }}>
            A calm place to care for your child, practise together, and keep the whole family close.
          </Text>
          <View style={{ width: '100%', marginTop: 20, gap: 10 }}>
            <Button
              label="Create account"
              onPress={() => {
                clearInvite();
                router.push({ pathname: '/(auth)/email', params: { intent: 'signup' } } as Href);
              }}
            />
            <Button
              label="Log in"
              variant="secondary"
              onPress={() => {
                clearInvite();
                router.push({ pathname: '/(auth)/email', params: { intent: 'login' } } as Href);
              }}
            />
          </View>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Join a family"
            onPress={() => router.push('/(invite)/join' as Href)}
            style={{ marginTop: 14, minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontSize: 14.5, color: parent.color.ink2, textAlign: 'center' }}>
              Have an invite code?{' '}
              <Text
                style={{
                  fontFamily: fontFamily.geist600,
                  fontSize: 14.5,
                  color: parent.color.ink,
                  textDecorationLine: 'underline',
                  textDecorationColor: parent.color.border2,
                }}>
                Join a family
              </Text>
            </Text>
          </Pressable>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', alignItems: 'center', marginTop: 16 }}>
            <Text style={{ fontSize: 13, color: parent.color.ink3 }}>Coming soon:</Text>
            <View
              style={{
                flexDirection: 'row',
                gap: 6,
                height: 32,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.55)',
                borderWidth: 1,
                borderColor: 'rgba(160,130,90,0.18)',
                alignItems: 'center',
              }}>
              <Icon name="brand-apple" size={15} color={parent.color.ink3} />
              <Text style={{ fontSize: 13, fontFamily: fontFamily.geist500, color: parent.color.ink3 }}>Apple</Text>
            </View>
            <View
              style={{
                flexDirection: 'row',
                gap: 6,
                height: 32,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.55)',
                borderWidth: 1,
                borderColor: 'rgba(160,130,90,0.18)',
                alignItems: 'center',
              }}>
              <Icon name="brand-google" size={15} color={parent.color.ink3} />
              <Text style={{ fontSize: 13, fontFamily: fontFamily.geist500, color: parent.color.ink3 }}>Google</Text>
            </View>
          </View>
        </View>
      </View>
      </View>
    </Paper>
  );
}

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
              source={require('../../../assets/images/ico-mail.png')}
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

const WRONG_COPY = "That code isn't right. Check the email and try again.";
const EXPIRED_COPY = 'This code is more than 10 minutes old, so it stopped working. Get a new one.';
const SENT_COPY = "New code sent. The old one won't work now.";

type CodeNotice = 'wrong' | 'expired' | 'sent' | 'other';

function noticeFor(error: ApiError): Exclude<CodeNotice, 'sent'> {
  if (error.code === 'wrong_code') return 'wrong';
  if (error.code === 'code_expired') return 'expired';
  const text = error.message.toLowerCase();
  if (text.includes('expired') || text.includes('too old') || text.includes('10 minute')) return 'expired';
  if (
    text.includes("isn't right") ||
    text.includes('not right') ||
    text.includes("doesn't match") ||
    text.includes('wrong code')
  ) {
    return 'wrong';
  }
  return 'other';
}

function waitSeconds(error: ApiError): number | undefined {
  if (typeof error.resendAfterSeconds === 'number') return error.resendAfterSeconds;
  if (typeof error.retryAfterMs === 'number' && error.retryAfterMs > 0) {
    return Math.ceil(error.retryAfterMs / 1000);
  }
  return undefined;
}

export function EmailCodeScreen() {
  const router = useRouter();
  const session = useSession();
  const toast = useToast();
  const params = useLocalSearchParams<{ email?: string; intent?: string; resend?: string; invite?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';
  const joining = peekInvite();
  const inviteMode = params.invite === '1' || joining !== null;
  const inviter = firstWord(joining?.inviterName);
  const intent = params.intent === 'login' ? 'login' : 'signup';
  const initialResend = Number(params.resend);
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState<CodeNotice | null>(null);
  const [detail, setDetail] = useState('');
  const [left, setLeft] = useState(Number.isFinite(initialResend) && initialResend > 0 ? initialResend : 60);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [offline, setOffline] = useState(false);
  const [waitToResend, setWaitToResend] = useState(false);
  const submitted = useRef('');
  const row = notice !== null;
  const boxesWrong = notice === 'wrong' || notice === 'expired' || notice === 'other';
  const holding = waitToResend && left > 0;

  useEffect(() => {
    const id = setInterval(() => setLeft((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, []);

  function changeEmail() {
    router.replace({
      pathname: '/(auth)/email',
      params: { intent, email, invite: inviteMode ? '1' : '' },
    } as Href);
  }

  async function resend() {
    if (!email || resending || holding) return;
    setResending(true);
    setOffline(false);
    try {
      const started = await session.sendCode(email);
      setCode('');
      setDetail('');
      setNotice('sent');
      setWaitToResend(false);
      submitted.current = '';
      setLeft(started.resend_after_seconds ?? 60);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'offline') {
        setOffline(true);
        toast.show({ title: messageFor('offline') });
      } else if (caught instanceof ApiError && (caught.code === 'resend_too_soon' || caught.code === 'rate_limited')) {
        const wait = waitSeconds(caught) ?? 60;
        setLeft(wait > 0 ? wait : 60);
        setWaitToResend(true);
      } else {
        toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
      }
    } finally {
      setResending(false);
    }
  }

  async function submit(next: string) {
    if (!email || busy || submitted.current === next) return;
    submitted.current = next;
    setBusy(true);
    setOffline(false);
    if (notice === 'wrong' || notice === 'other') {
      setNotice(null);
      setDetail('');
    }
    try {
      const result = await session.verifyCode(email, next);
      if (peekInvite()) {
        if (!result.profile.name?.trim()) {
          router.replace({ pathname: '/(auth)/your-name', params: { invite: '1' } } as Href);
          return;
        }
        try {
          await finishHeldInvite(session, result.joined?.child_id);
          router.replace('/(tabs)/today' as Href);
        } catch (caught) {
          submitted.current = '';
          toast.show({
            title: caught instanceof ApiError ? caught.message : messageFor('internal_error'),
          });
        }
        return;
      }
      if (result.is_new_user && intent === 'login') {
        router.replace({
          pathname: '/(auth)/email',
          params: { intent: 'login', notice: 'no-account', email },
        } as Href);
        return;
      }
      if (result.is_new_user) {
        router.replace('/(auth)/your-name' as Href);
        return;
      }
      let kids;
      try {
        kids = await session.refreshChildren();
      } catch (caught) {
        submitted.current = '';
        toast.show({
          title: caught instanceof ApiError ? caught.message : "Your children didn't load. Try the code again.",
        });
        return;
      }
      if (kids.length > 0) {
        router.replace('/(tabs)/today' as Href);
        return;
      }
      if (!result.profile.name?.trim()) {
        router.replace('/(auth)/your-name' as Href);
        return;
      }
      router.replace('/(setup)/privacy' as Href);
    } catch (caught) {
      submitted.current = '';
      if (caught instanceof ApiError && caught.code === 'offline') {
        setOffline(true);
        toast.show({ title: messageFor('offline') });
      } else if (caught instanceof ApiError) {
        const kind = noticeFor(caught);
        setNotice(kind);
        setDetail(kind === 'wrong' ? WRONG_COPY : kind === 'expired' ? EXPIRED_COPY : caught.message);
        if (kind === 'wrong' || kind === 'other') {
          setLeft((value) => {
            if (value > 0) return value;
            const wait = waitSeconds(caught);
            return wait && wait > 0 ? wait : 60;
          });
        }
      } else {
        setNotice('other');
        setDetail(messageFor('internal_error'));
        setLeft((value) => (value > 0 ? value : 60));
      }
    } finally {
      setBusy(false);
    }
  }

  if (!email) {
    return (
      <Paper>
        <AuthBody band={196} title="Check your email" sub="We need the email address this code was sent to.">
          <EmptyState
            title="No email yet"
            body="Go back and enter your email, then we'll send a code."
            actionLabel="Back to email"
            onAction={() => router.replace({ pathname: '/(auth)/email', params: { intent } } as Href)}
          />
        </AuthBody>
      </Paper>
    );
  }

  const timerLabel =
    notice === 'sent' ? `Send another in ${formatResend(left)}` : `Send a new code in ${formatResend(left)}`;

  return (
    <Paper>
      <AuthBody
        band={196}
        gap={row ? 22 : 26}
        title="Check your email"
        bareFooter={notice === 'expired'}
        onBack={() => leave(router, { pathname: '/(auth)/email', params: { intent, email } } as Href)}
        sub={
          row ? (
            inviteMode && inviter ? `We sent a code to ${email}, the address ${inviter} invited.` : `We sent a code to ${email}`
          ) : (
            <View>
              <Text
                style={{
                  fontFamily: fontFamily.geist400,
                  fontSize: 16,
                  lineHeight: 23,
                  color: parent.color.ink2,
                }}>
                We sent a code to{' '}
                <Text style={{ fontFamily: fontFamily.geist600, color: parent.color.ink }}>{email}</Text>
                {inviteMode && inviter ? `, the address ${inviter} invited.` : null}
              </Text>
              <Pressable
                accessibilityRole="link"
                onPress={changeEmail}
                style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: inviteMode ? 2 : 0 }}>
                <Text
                  style={{
                    fontFamily: fontFamily.geist600,
                    fontSize: inviteMode ? 14.5 : 15,
                    color: parent.color.ink,
                    textDecorationLine: 'underline',
                    textDecorationColor: parent.color.border2,
                  }}>
                  {inviteMode ? 'Use a different email' : 'Wrong email? Change it'}
                </Text>
              </Pressable>
            </View>
          )
        }
        footer={
          notice === 'expired' ? (
            <KeyboardSafeFooter>
              <Button
                label={holding ? timerLabel : 'Send a new code'}
                disabled={resending || holding}
                loading={resending}
                onPress={() => void resend()}
              />
            </KeyboardSafeFooter>
          ) : null
        }>
        {offline ? (
          <View style={{ marginBottom: 12 }}>
            <Banner body="You're offline. We'll keep trying." />
          </View>
        ) : null}
        <OtpInput
          value={code}
          row={row}
          editable={!busy}
          error={boxesWrong}
          onChange={(next) => {
            setCode(next);
            setOffline(false);
            if (next.length < 6) submitted.current = '';
            if (notice === 'wrong' || notice === 'other') {
              setNotice(null);
              setDetail('');
            }
          }}
          onComplete={(next) => void submit(next)}
        />
        {notice === 'wrong' || notice === 'other' ? (
          <View style={{ marginTop: 12, gap: 12 }}>
            <Text style={{ fontFamily: fontFamily.geist600, fontSize: 15, lineHeight: 21, color: parent.color.dangerInk }}>
              {detail}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <Pressable accessibilityRole="link" onPress={changeEmail} style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, lineHeight: 20, color: inviteMode ? parent.color.ink : parent.color.ink3, fontFamily: inviteMode ? fontFamily.geist600 : fontFamily.geist400 }}>
                  {inviteMode ? 'Use a different email' : 'Wrong email? '}
                  {inviteMode ? null : (
                    <Text style={{ fontFamily: fontFamily.geist600, fontSize: 14, color: parent.color.ink }}>Change it</Text>
                  )}
                </Text>
              </Pressable>
              {left > 0 ? (
                <Text style={{ fontSize: 14, lineHeight: 20, color: parent.color.ink3, fontVariant: ['tabular-nums'] }}>
                  {timerLabel}
                </Text>
              ) : (
                <Pressable accessibilityRole="button" disabled={resending} onPress={() => void resend()}>
                  <Text
                    style={{
                      fontFamily: fontFamily.geist600,
                      fontSize: 14,
                      lineHeight: 20,
                      color: parent.color.ink,
                      textDecorationLine: 'underline',
                      textDecorationColor: parent.color.border2,
                    }}>
                    Send a new code
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}
        {notice === 'expired' ? (
          <View
            style={{
              marginTop: 12,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 14,
              backgroundColor: '#FCF1D9',
              flexDirection: 'row',
              gap: 10,
              alignItems: 'flex-start',
            }}>
            <Icon name="clock-time-gold" size={18} color="#8A5A00" />
            <Text style={{ flex: 1, fontSize: 14.5, lineHeight: 20, color: '#6B4A0E' }}>{EXPIRED_COPY}</Text>
          </View>
        ) : null}
        {notice === 'sent' ? (
          <View style={{ marginTop: 12, gap: 12 }}>
            <View
              style={{
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 14,
                backgroundColor: '#E1EEDF',
                flexDirection: 'row',
                gap: 10,
                alignItems: 'center',
              }}>
              <Icon name="tick-circle-green" size={18} color="#2A6636" />
              <Text style={{ flex: 1, fontSize: 14.5, lineHeight: 20, color: '#245B2F' }}>{SENT_COPY}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, color: parent.color.ink3 }}>Not there? Check spam.</Text>
              {left > 0 ? (
                <Text style={{ fontSize: 14, lineHeight: 20, color: parent.color.ink3, fontVariant: ['tabular-nums'] }}>
                  {timerLabel}
                </Text>
              ) : (
                <Pressable accessibilityRole="button" disabled={resending} onPress={() => void resend()}>
                  <Text
                    style={{
                      fontFamily: fontFamily.geist600,
                      fontSize: 14,
                      lineHeight: 20,
                      color: parent.color.ink,
                      textDecorationLine: 'underline',
                      textDecorationColor: parent.color.border2,
                    }}>
                    Send another
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : null}
        {notice === null ? (
          <View style={{ marginTop: 16, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Text variant="small" style={{ flex: 1 }}>
              Not there? Check your spam folder.
            </Text>
            {left > 0 ? (
              <Text variant="small">Resend in {formatResend(left)}</Text>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => void resend()}>
                <Text variant="label" style={{ textDecorationLine: 'underline' }}>
                  Resend code
                </Text>
              </Pressable>
            )}
          </View>
        ) : null}
      </AuthBody>
    </Paper>
  );
}

export function YourNameScreen() {
  const router = useRouter();
  const session = useSession();
  const toast = useToast();
  const joining = peekInvite();
  const [name, setName] = useState(session.me?.profile.name?.trim() || joining?.label || '');
  const [saving, setSaving] = useState(false);
  const trimmed = name.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= 80;

  return (
    <Paper>
      <AuthBody
        band={196}
        title="What should we call you?"
        sub={joining ? 'This is the name the family will see.' : 'This is the name family members will see when you invite them.'}
        footer={
          <Button
            label="Continue"
            disabled={!valid || saving}
            loading={saving}
            onPress={() => {
              void (async () => {
                setSaving(true);
                try {
                  const profile = await updateProfileName(trimmed);
                  if (session.me) {
                    session.applyMe({
                      ...session.me,
                      profile: {
                        ...session.me.profile,
                        name: profile.name,
                        avatar_url: profile.avatar_url ?? session.me.profile.avatar_url,
                        referral_code: profile.referral_code ?? session.me.profile.referral_code,
                      },
                    });
                  }
                  if (peekInvite()) {
                    await finishHeldInvite(session);
                    router.replace('/(tabs)/today' as Href);
                  } else router.replace('/(setup)/privacy' as Href);
                } catch (caught) {
                  toast.show({
                    title: caught instanceof ApiError ? caught.message : messageFor('internal_error'),
                  });
                } finally {
                  setSaving(false);
                }
              })();
            }}
          />
        }>
        <TextField
          label="Your name"
          value={name}
          onChangeText={setName}
          autoFocus
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="done"
          maxLength={80}
        />
      </AuthBody>
    </Paper>
  );
}
