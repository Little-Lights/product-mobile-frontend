import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CodeBoxes, LockNav, NumberPad } from '@/features/games/components/code-pad';
import { useChildFirstName } from '@/features/games/screens/games-tab';
import { checkCode, consumeCodeReset, isCodeResetAllowed, setCode } from '@/features/games/lib/grown-up-code';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

export type CodeSetupMode = 'setup' | 'change' | 'reset';

type Step = 'current' | 'create' | 'confirm';

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * Make, confirm, or change the 4-digit grown-up code.
 * - setup: first time, from Hand to Rick (Step 1 of 2, Step 2 of 2)
 * - change: from Settings, asks for the current code first
 * - reset: after the emailed code was checked, sets a new code
 * No Face ID or fingerprint anywhere.
 */
export function GrownUpCodeSetupScreen({
  mode: modeParam,
  slug: slugParam,
  topic: topicParam,
  lesson: lessonParam,
  from: fromParam,
}: {
  mode?: string | string[];
  slug?: string | string[];
  topic?: string | string[];
  lesson?: string | string[];
  from?: string | string[];
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const mode = (first(modeParam) || 'setup') as CodeSetupMode;
  const slug = first(slugParam);
  const topic = first(topicParam);
  const lesson = first(lessonParam);
  const from = first(fromParam);

  const [step, setStep] = useState<Step>(mode === 'change' ? 'current' : 'create');
  const [entry, setEntry] = useState('');
  const [firstCode, setFirstCode] = useState('');
  const [message, setMessage] = useState('');
  const [lockLeft, setLockLeft] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    if (lockLeft <= 0) return;
    const t = setTimeout(() => setLockLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [lockLeft]);

  const childName = useChildFirstName() || 'your child';

  useEffect(() => {
    if (mode === 'reset' && !isCodeResetAllowed()) router.replace('/learn/grown-up-reset' as Href);
  }, [mode, router]);

  const goBack = () => {
    if (step === 'confirm') {
      setStep('create');
      setEntry('');
      setMessage('');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/learn' as Href);
  };

  const finish = () => {
    // Came from the unlock pad in Hand to Rick: go back to the locked game.
    if (from === 'lock') {
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/learn' as Href);
      return;
    }
    if (lesson) {
      router.replace({ pathname: '/learn/hand-to-lesson/[id]', params: { id: lesson } } as unknown as Href);
      return;
    }
    if (slug) {
      router.replace({ pathname: '/learn/hand-to/[slug]', params: { slug, topic } } as unknown as Href);
      return;
    }
    if (from === 'settings' || mode !== 'setup') {
      if (router.canGoBack()) router.back();
      else router.replace('/settings/grown-up-code' as Href);
      return;
    }
    router.replace('/(tabs)/learn' as Href);
  };

  const onComplete = async (code: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (step === 'current') {
        const result = await checkCode(code);
        if (result.ok) {
          setStep('create');
          setEntry('');
          setMessage('');
        } else if (result.locked) {
          setLockLeft(result.secondsLeft);
          setEntry('');
          setMessage('');
        } else {
          setEntry('');
          setMessage(
            result.triesLeft === 1 ? "That code isn't right. 1 try left." : "That code isn't right. Try again.",
          );
        }
        return;
      }
      if (step === 'create') {
        setFirstCode(code);
        setStep('confirm');
        setEntry('');
        setMessage('');
        return;
      }
      if (code !== firstCode) {
        setEntry('');
        setMessage("Those codes don't match. Try again.");
        return;
      }
      if (mode === 'reset' && !consumeCodeReset()) {
        router.replace('/learn/grown-up-reset' as Href);
        return;
      }
      await setCode(code);
      finish();
    } finally {
      busy.current = false;
    }
  };

  const onDigit = (digit: string) => {
    if (lockLeft > 0 || entry.length >= 4) return;
    const next = entry + digit;
    setEntry(next);
    if (message) setMessage('');
    if (next.length === 4) setTimeout(() => void onComplete(next), 180);
  };

  const onDelete = () => {
    if (lockLeft > 0) return;
    setEntry((e) => e.slice(0, -1));
  };

  const isNew = mode === 'reset';
  const title =
    step === 'current'
      ? 'Enter your grown-up code'
      : step === 'confirm'
        ? isNew
          ? 'Confirm your new code'
          : 'Create your grown-up code'
        : isNew
          ? 'Set a new grown-up code'
          : mode === 'change'
            ? 'Choose a new grown-up code'
            : 'Create your grown-up code';
  const sub =
    step === 'current'
      ? 'So we know it is you.'
      : step === 'confirm'
        ? 'Enter it once more'
        : isNew
          ? "Choose 4 digits you'll remember.\nYou'll enter it once more to confirm."
          : mode === 'change'
            ? "You'll use this code to unlock the phone\nafter " + childName + ' plays.'
            : "You'll use this code to unlock the phone\nafter " + childName + ' plays.';

  const showSteps = mode === 'setup' && step !== 'current';
  const stepLabel = showSteps ? (step === 'create' ? 'Step 1 of 2' : 'Step 2 of 2') : undefined;
  const closeIcon = mode === 'setup' && step === 'create';

  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: insets.top, paddingHorizontal: 24 }}>
      <LockNav onBack={goBack} close={closeIcon} step={stepLabel} />
      <View style={{ flex: 1, paddingTop: 20, paddingBottom: Math.max(insets.bottom, 16) + 18 }}>
        <Text style={{ ...geist('700'), fontSize: 26, lineHeight: 32, letterSpacing: -0.6, color: parent.color.ink, textAlign: 'center' }}>
          {title}
        </Text>
        <Text style={{ ...geist('400'), fontSize: 15, lineHeight: 21, color: parent.color.ink2, textAlign: 'center', marginTop: 8 }}>
          {sub}
        </Text>
        <View style={{ marginTop: step === 'confirm' ? 36 : 40 }}>
          <CodeBoxes length={4} value={entry} />
        </View>
        <View style={{ height: 22, marginTop: 16, justifyContent: 'center' }}>
          {lockLeft > 0 ? (
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink2, textAlign: 'center' }}>
              Too many wrong tries. Try again in {lockLeft} {lockLeft === 1 ? 'second' : 'seconds'}.
            </Text>
          ) : message ? (
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.dangerInk, textAlign: 'center' }}>{message}</Text>
          ) : null}
        </View>
        <View style={{ marginTop: step === 'confirm' ? 22 : 26 }}>
          <NumberPad onDigit={onDigit} onDelete={onDelete} disabled={lockLeft > 0} />
        </View>
        {step === 'current' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Forgot your code? Reset it by email"
            onPress={() => router.push('/learn/grown-up-reset' as Href)}
            style={{ marginTop: 'auto', alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 }}>
            <Text style={{ ...geist('600'), fontSize: 15, color: '#B84E27' }}>Forgot your code? Reset it by email</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
