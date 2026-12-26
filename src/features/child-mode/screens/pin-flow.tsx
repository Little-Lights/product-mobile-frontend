import { useEffect, useState } from 'react';
import { useRouter, type Href } from 'expo-router';

import { changeChildPin, getChildPin, setChildPin, verifyChildPin, confirmPinReset } from '@/api/endpoints/auth';
import { ApiError, messageFor } from '@/api/errors';
import { newPinBody, pinIntro } from '@/features/child/lib/format';
import { clearPinReset, readPinReset } from '@/features/child-mode/lib/pin-hold';
import { PinScreen } from '@/features/child-mode/screens/pin-screen';
import { useSession } from '@/providers/session-provider';
import { firstWord } from '@/utils/name';

export type PinIntent = 'set' | 'exit' | 'change' | 'reset';

type Phase = 'a' | 'b' | 'c';

export function PinFlow({ intent, childId }: { intent: PinIntent; childId: number }) {
  const router = useRouter();
  const session = useSession();
  const child = session.children.find((row) => row.id === childId) ?? (session.activeChild?.id === childId ? session.activeChild : session.activeChild);
  const name = child?.name?.trim() ?? '';
  const pronouns = child?.pronouns;
  const [phase, setPhase] = useState<Phase>('a');
  const [digits, setDigits] = useState('');
  const [current, setCurrent] = useState('');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [lockFor, setLockFor] = useState(0);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    if (lockFor <= 0) return;
    const timer = setInterval(() => {
      setLockFor((left) => (left <= 1 ? 0 : left - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockFor]);

  useEffect(() => {
    if (intent !== 'exit' && intent !== 'change') return;
    let live = true;
    void getChildPin(childId > 0 ? childId : undefined)
      .then((status) => {
        if (!live) return;
        if (status.locked && (status.retry_after_seconds ?? 0) > 0) setLockFor(Math.ceil(status.retry_after_seconds ?? 0));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [childId, intent]);

  function close() {
    if (session.childMode || intent === 'exit') {
      router.replace('/child' as Href);
      return;
    }
    if (router.canGoBack()) router.back();
    else if (intent === 'change') router.replace('/(tabs)/profile' as Href);
    else router.replace('/(tabs)/today' as Href);
  }

  function mismatch() {
    setDigits('');
    setError("That's not it. Try again.");
    setShake((value) => value + 1);
  }

  function fromError(caught: unknown) {
    setDigits('');
    setShake((value) => value + 1);
    if (!(caught instanceof ApiError)) {
      setError(messageFor('internal_error'));
      return;
    }
    const wait = caught.resendAfterSeconds ?? (caught.retryAfterMs != null ? Math.ceil(caught.retryAfterMs / 1000) : 0);
    if (caught.code === 'pin_locked' || (caught.status === 429 && wait > 0 && caught.code !== 'resend_too_soon')) {
      setError('');
      setLockFor(wait || 30);
      return;
    }
    setError(caught.message);
  }

  async function accept(pin: string) {
    if (busy || lockFor > 0) return;
    if (intent === 'exit') {
      setBusy(true);
      try {
        await session.leaveChild(pin);
      } catch (caught) {
        fromError(caught);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (intent === 'set') {
      if (phase === 'a') {
        setCurrent(pin);
        setDigits('');
        setPhase('b');
        return;
      }
      if (pin !== current) {
        mismatch();
        return;
      }
      setBusy(true);
      try {
        await setChildPin({ pin, child_id: childId > 0 ? childId : undefined });
        router.replace({ pathname: '/handover/give', params: { childId: String(childId) } });
      } catch (caught) {
        if (caught instanceof ApiError && caught.code === 'pin_already_set') {
          router.replace({ pathname: '/handover/give', params: { childId: String(childId) } });
          return;
        }
        fromError(caught);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (intent === 'change') {
      if (phase === 'a') {
        setBusy(true);
        try {
          await verifyChildPin({ pin, child_id: childId > 0 ? childId : undefined });
          setCurrent(pin);
          setDigits('');
          setError('');
          setPhase('b');
        } catch (caught) {
          fromError(caught);
        } finally {
          setBusy(false);
        }
        return;
      }
      if (phase === 'b') {
        setDraft(pin);
        setDigits('');
        setPhase('c');
        return;
      }
      if (pin !== draft) {
        mismatch();
        return;
      }
      setBusy(true);
      try {
        await changeChildPin({
          current_pin: current,
          new_pin: pin,
          child_id: childId > 0 ? childId : undefined,
        });
        router.replace('/(tabs)/profile' as Href);
      } catch (caught) {
        fromError(caught);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (phase === 'a') {
      setDraft(pin);
      setDigits('');
      setPhase('b');
      return;
    }
    if (pin !== draft) {
      mismatch();
      return;
    }
    const code = readPinReset();
    if (!code) {
      setError('That code is too old. Send a new one.');
      return;
    }
    setBusy(true);
    try {
      const result = await confirmPinReset({
        code,
        new_pin: pin,
        child_id: childId > 0 ? childId : undefined,
      });
      clearPinReset();
      if (result.child_mode_ended || session.childMode) session.finishChildMode();
      else router.replace('/(tabs)/today' as Href);
    } catch (caught) {
      fromError(caught);
    } finally {
      setBusy(false);
    }
  }

  function onDigits(next: string) {
    if (busy || lockFor > 0) return;
    const clean = next.replace(/\D/g, '').slice(0, 4);
    setError('');
    setDigits(clean);
    if (clean.length === 4) void accept(clean);
  }

  const copy = copyFor(intent, phase, name, pronouns);
  const who = firstWord(name);

  return (
    <PinScreen
      title={copy.title}
      body={copy.body}
      digits={digits}
      onDigits={onDigits}
      error={error}
      lockSeconds={lockFor}
      showForgot={copy.forgot}
      onForgot={() =>
        router.push({
          pathname: '/handover/forgot',
          params: { childId: String(childId), from: intent === 'change' ? 'profile' : 'child' },
        })
      }
      onClose={close}
      busy={busy}
      shakeKey={shake}
      key={`${intent}-${phase}-${who}`}
    />
  );
}

function copyFor(intent: PinIntent, phase: Phase, name: string, pronouns: string | null | undefined) {
  if (intent === 'set' && phase === 'a') {
    return { title: 'Set a grown-up PIN', body: pinIntro(pronouns, name), forgot: false };
  }
  if (intent === 'exit') {
    return {
      title: 'Grown-ups only',
      body: 'Type your PIN to go back to the parent app.',
      forgot: true,
    };
  }
  if (intent === 'change' && phase === 'a') {
    return { title: 'Type your current PIN', body: "Then you'll pick a new one.", forgot: true };
  }
  if ((intent === 'change' && phase === 'b') || (intent === 'reset' && phase === 'a')) {
    return { title: 'Set a new PIN', body: newPinBody(name), forgot: false };
  }
  return { title: 'Type it again', body: "So we know it's right.", forgot: false };
}
