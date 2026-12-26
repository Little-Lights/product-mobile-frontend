import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { startPinReset, verifyPinReset } from '@/api/endpoints/auth';
import { ApiError, messageFor } from '@/api/errors';
import { OfflineBanner } from '@/components/ui/banner';
import { OtpInput } from '@/components/ui/otp-input';
import { IconButton } from '@/components/ui/top-bar';
import { ErrorState } from '@/components/ui/states';
import { clock } from '@/features/child/lib/format';
import { holdPinReset } from '@/features/child-mode/lib/pin-hold';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

export function ForgotPin({ childId }: { childId: number }) {
  const router = useRouter();
  const layout = useLayout();
  const online = useOnline();
  const session = useSession();
  const [email, setEmail] = useState(session.me?.user.email ?? '');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [problem, setProblem] = useState('');
  const [badCode, setBadCode] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setWait((left) => (left <= 1 ? 0 : left - 1)), 1000);
    return () => clearInterval(timer);
  }, [wait]);

  function applySent(sent: { email: string; resend_after_seconds: number }) {
    setEmail(sent.email);
    setWait(sent.resend_after_seconds);
    setPhase('ready');
  }

  function applyFailure(caught: unknown) {
    if (caught instanceof ApiError && caught.code === 'resend_too_soon') {
      setEmail(session.me?.user.email ?? '');
      setWait(caught.resendAfterSeconds ?? 60);
      setPhase('ready');
      return;
    }
    setProblem(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    setPhase('error');
  }

  async function send() {
    setPhase('loading');
    setProblem('');
    setBadCode(false);
    try {
      applySent(await startPinReset(childId > 0 ? childId : undefined));
    } catch (caught) {
      applyFailure(caught);
    }
  }

  useEffect(() => {
    let live = true;
    void startPinReset(childId > 0 ? childId : undefined)
      .then((sent) => {
        if (!live) return;
        setEmail(sent.email);
        setWait(sent.resend_after_seconds);
        setPhase('ready');
      })
      .catch((caught: unknown) => {
        if (!live) return;
        if (caught instanceof ApiError && caught.code === 'resend_too_soon') {
          setEmail(session.me?.user.email ?? '');
          setWait(caught.resendAfterSeconds ?? 60);
          setPhase('ready');
          return;
        }
        setProblem(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
        setPhase('error');
      });
    return () => {
      live = false;
    };
  }, [childId, session.me?.user.email]);

  async function check(next: string) {
    if (busy) return;
    setBusy(true);
    setBadCode(false);
    try {
      await verifyPinReset(next);
      holdPinReset(next);
      router.replace({ pathname: '/handover/pin', params: { childId: String(childId), intent: 'reset' } });
    } catch (caught) {
      setBadCode(true);
      setCode('');
      setProblem(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    } finally {
      setBusy(false);
    }
  }

  function close() {
    if (session.childMode) {
      router.replace('/child' as Href);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/profile' as Href);
  }

  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 7 }}>
      <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: layout.pad }}>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={close} />
        </View>
        {!online ? <OfflineBanner onRetry={() => void send()} /> : null}
        <Text accessibilityRole="header" variant="title" style={{ marginTop: 8 }}>
          Check your email
        </Text>
        <Text style={{ marginTop: 8, fontSize: 16, lineHeight: 23, color: parent.color.ink2 }}>
          We sent a 6-digit code to <Text style={{ ...geist('600'), color: parent.color.ink }}>{email || 'your email'}</Text>.
          {' Type it to set a new PIN.'}
        </Text>
        {phase === 'error' ? (
          <View style={{ marginTop: 24 }}>
            <ErrorState title="The code didn't send" body={problem || 'Check your internet and try again.'} onRetry={() => void send()} />
          </View>
        ) : (
          <View style={{ marginTop: 22, opacity: phase === 'loading' ? 0.5 : 1 }}>
            <OtpInput
              value={code}
              editable={phase === 'ready' && !busy}
              error={badCode}
              onChange={(next) => {
                setBadCode(false);
                setProblem('');
                setCode(next);
              }}
              onComplete={(next) => void check(next)}
            />
            {badCode && problem ? (
              <Text style={{ marginTop: 10, color: parent.color.dangerInk, ...geist('600'), fontSize: 14 }}>{problem}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, gap: 12 }}>
              <Text variant="small" style={{ flex: 1 }}>
                Not there? Check spam.
              </Text>
              {wait > 0 ? (
                <Text variant="small">Send a new code in {clock(wait)}</Text>
              ) : (
                <Pressable accessibilityRole="button" onPress={() => void send()} disabled={phase === 'loading'}>
                  <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>Send a new code</Text>
                </Pressable>
              )}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
