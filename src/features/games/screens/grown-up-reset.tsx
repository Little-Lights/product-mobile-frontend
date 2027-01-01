import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { sendGrownUpResetCode, verifyGrownUpResetCode } from '@/api/endpoints/auth';
import { ApiError } from '@/api/errors';
import { DarkButton, DigitBoxes, LockNav, NumberPad } from '@/features/games/components/code-pad';
import { allowCodeReset } from '@/features/games/lib/grown-up-code';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';

const lockArt = require('../../../../assets/optimized/games/priv-lock.webp');

const RESEND_SECONDS = 60;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** p•••@gmail.com */
export function maskEmail(email: string | null | undefined): string {
  const value = (email ?? '').trim();
  const at = value.indexOf('@');
  if (at <= 0) return 'your email';
  return `${value[0]}•••${value.slice(at)}`;
}

function clock(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

type Problem = { text: string; wait?: number; needsNewCode?: boolean };

/** Friendly words for the reset errors. Null when the error is not one we know. */
function problemFor(error: unknown): Problem | null {
  if (!(error instanceof ApiError)) return null;
  const code = error.code.toLowerCase();
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return { text: "Resetting by email isn't available yet. Please try again later." };
  }
  if (error.status === 503 || code === 'email_failed') {
    return { text: "We couldn't send the email right now. Please try again in a little while." };
  }
  if (error.status === 429 || code === 'rate_limited' || code === 'resend_too_soon' || code === 'too_many_attempts') {
    if (code === 'resend_too_soon') {
      const wait = error.resendAfterSeconds ?? (error.retryAfterMs ? Math.ceil(error.retryAfterMs / 1000) : RESEND_SECONDS);
      return { text: 'A code was sent a moment ago.', wait };
    }
    if (code === 'too_many_attempts') {
      return { text: 'Too many wrong codes. Please send a new code.', needsNewCode: true };
    }
    const wait = error.retryAfterMs ? Math.ceil(error.retryAfterMs / 1000) : error.resendAfterSeconds;
    return {
      text: wait ? `Too many tries. Please wait ${clock(wait)} and try again.` : 'Too many tries. Please wait a little and try again.',
      wait,
    };
  }
  if (code === 'offline') return { text: "You're offline. Connect to the internet and try again." };
  return { text: 'Something went wrong. Please try again.' };
}

/**
 * Forgot the grown-up code: send a 6-digit code by email, enter it, then set a
 * new grown-up code on this phone. The grown-up code itself never leaves the phone.
 */
export function GrownUpResetScreen({
  slug: slugParam,
  topic: topicParam,
  from: fromParam,
}: {
  slug?: string | string[];
  topic?: string | string[];
  from?: string | string[];
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { me } = useSession();
  const email = maskEmail(me?.user.email);
  const slug = first(slugParam);
  const topic = first(topicParam);
  const from = first(fromParam);

  const [stage, setStage] = useState<'send' | 'enter'>('send');
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [entry, setEntry] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [resendLeft, setResendLeft] = useState(0);
  const [waitLeft, setWaitLeft] = useState(0);

  useEffect(() => {
    if (resendLeft <= 0 && waitLeft <= 0) return;
    const t = setTimeout(() => {
      setResendLeft((s) => Math.max(0, s - 1));
      setWaitLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(t);
  }, [resendLeft, waitLeft]);

  const goBack = () => {
    if (stage === 'enter') {
      setStage('send');
      setEntry('');
      setProblem(null);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/settings/grown-up-code' as Href);
  };

  const send = async (resend: boolean) => {
    if (sending || waitLeft > 0) return;
    setSending(true);
    setProblem(null);
    try {
      await sendGrownUpResetCode();
      setStage('enter');
      setEntry('');
      setResendLeft(RESEND_SECONDS);
    } catch (error) {
      const p = problemFor(error) ?? { text: 'Something went wrong. Please try again.' };
      if (p.wait && error instanceof ApiError && error.code.toLowerCase() === 'resend_too_soon') {
        // A code is already on its way: let the parent type it in.
        setStage('enter');
        setResendLeft(p.wait);
        setProblem({ text: `A code was sent a moment ago. You can ask for another in ${clock(p.wait)}.` });
      } else {
        if (p.wait) setWaitLeft(p.wait);
        setProblem(p);
        if (resend && p.needsNewCode) setProblem(p);
      }
    } finally {
      setSending(false);
    }
  };

  const verify = async (code: string) => {
    if (checking) return;
    setChecking(true);
    setProblem(null);
    try {
      const result = await verifyGrownUpResetCode(code);
      if (result.ok) {
        allowCodeReset();
        router.replace({
          pathname: '/learn/grown-up-code',
          params: { mode: 'reset', slug, topic, from },
        } as unknown as Href);
        return;
      }
      setEntry('');
      setProblem({ text: "That code isn't right. Check the email and try again." });
    } catch (error) {
      setEntry('');
      const p = problemFor(error) ?? { text: 'Something went wrong. Please try again.' };
      if (p.wait) setWaitLeft(p.wait);
      setProblem(p);
    } finally {
      setChecking(false);
    }
  };

  const onDigit = (digit: string) => {
    if (checking || entry.length >= 6 || problem?.needsNewCode) return;
    const next = entry + digit;
    setEntry(next);
    if (problem) setProblem(null);
    if (next.length === 6) setTimeout(() => void verify(next), 180);
  };

  const pad = { paddingTop: insets.top, paddingHorizontal: 24, flex: 1, backgroundColor: parent.color.bg } as const;

  if (stage === 'send') {
    return (
      <View style={pad}>
        <LockNav onBack={goBack} />
        <View style={{ flex: 1, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) }}>
          <Text style={{ ...geist('700'), fontSize: 25, lineHeight: 31, letterSpacing: -0.6, color: parent.color.ink, textAlign: 'center' }}>
            Reset your grown-up code
          </Text>
          <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 21, color: parent.color.ink2, textAlign: 'center', marginTop: 8 }}>
            We&apos;ll email a code to {email}
          </Text>
          <View
            style={{
              marginTop: 40,
              paddingTop: 32,
              paddingHorizontal: 20,
              paddingBottom: 28,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: '#EAE3D7',
              borderRadius: 22,
              alignItems: 'center',
              ...shadow('e1'),
            }}>
            <Image source={lockArt} style={{ width: 112, height: 112, marginBottom: 20 }} contentFit="contain" />
            <Text style={{ ...geist('700'), fontSize: 18, lineHeight: 24, letterSpacing: -0.2, color: parent.color.ink }}>Check your email</Text>
            <Text style={{ ...geist('400'), fontSize: 14.5, lineHeight: 21, color: parent.color.ink2, textAlign: 'center', marginTop: 6 }}>
              Enter the 6-digit code from the email.{'\n'}Then you can set a new grown-up code.
            </Text>
          </View>
          {problem ? (
            <Text style={{ ...geist('600'), fontSize: 14.5, lineHeight: 20, color: parent.color.dangerInk, textAlign: 'center', marginTop: 18 }}>
              {problem.text}
              {waitLeft > 0 && !problem.text.includes(clock(waitLeft)) ? ` Try again in ${clock(waitLeft)}.` : ''}
            </Text>
          ) : null}
          <View style={{ marginTop: 28 }}>
            <DarkButton
              label={waitLeft > 0 ? `Send code in ${clock(waitLeft)}` : sending ? 'Sending…' : 'Send code'}
              disabled={sending || waitLeft > 0}
              onPress={() => void send(false)}
            />
          </View>
        </View>
      </View>
    );
  }

  const canResend = resendLeft <= 0 && waitLeft <= 0 && !sending;
  return (
    <View style={{ ...pad, paddingHorizontal: 20 }}>
      <LockNav onBack={goBack} />
      <View style={{ flex: 1, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 22 }}>
        <Text style={{ ...geist('700'), fontSize: 28, lineHeight: 34, letterSpacing: -0.7, color: parent.color.ink, textAlign: 'center' }}>
          Enter the 6-digit code
        </Text>
        <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 21, color: parent.color.ink2, textAlign: 'center', marginTop: 8 }}>
          Sent to {email}
        </Text>
        <View style={{ marginTop: 40 }}>
          <DigitBoxes length={6} value={entry} />
        </View>
        <View style={{ minHeight: 22, marginTop: 14, justifyContent: 'center', paddingHorizontal: 8 }}>
          {problem ? (
            <Text style={{ ...geist('600'), fontSize: 14.5, lineHeight: 20, color: parent.color.dangerInk, textAlign: 'center' }}>
              {problem.text}
              {waitLeft > 0 && !problem.text.includes(clock(waitLeft)) ? ` Try again in ${clock(waitLeft)}.` : ''}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={canResend ? 'Resend code' : `Resend code in ${clock(Math.max(resendLeft, waitLeft))}`}
          accessibilityState={{ disabled: !canResend }}
          disabled={!canResend}
          onPress={() => void send(true)}
          style={{
            alignSelf: 'center',
            marginTop: 8,
            height: 44,
            paddingHorizontal: 20,
            borderRadius: 22,
            backgroundColor: canResend ? 'transparent' : '#EFEAE0',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('600'), fontSize: 15, color: canResend ? '#B84E27' : parent.color.ink3 }}>
            {canResend ? 'Resend code' : `Resend code in ${clock(Math.max(resendLeft, waitLeft))}`}
          </Text>
        </Pressable>
        <View style={{ marginTop: 'auto' }}>
          <NumberPad onDigit={onDigit} onDelete={() => setEntry((e) => e.slice(0, -1))} disabled={checking} />
        </View>
      </View>
    </View>
  );
}
