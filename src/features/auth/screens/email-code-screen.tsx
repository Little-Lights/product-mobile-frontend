import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ApiError, messageFor } from '@/api/errors';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { KeyboardSafeFooter } from '@/components/ui/keyboard-safe-footer';
import { OtpInput } from '@/components/ui/otp-input';
import { EmptyState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { peekInvite } from '@/session/invite-hold';
import { finishHeldInvite } from '@/session/finish-invite';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { firstWord } from '@/utils/name';
import { fontFamily, parent } from '@/theme/tokens';
import { AuthBody, Paper } from '@/features/auth/components/auth-chrome';
import { formatResend, leave } from '@/features/auth/lib/auth-helpers';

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
