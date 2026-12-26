import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Avatar } from '@/components/ui/avatar';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { helpArt, isBreathHelp } from '@/features/care/lib/calm-plan-art';
import { pipHelps, useCalmPlan, type WhatHelps } from '@/features/care/stores/calm-plan-store';
import { HOLD_TO_EXIT_MS } from '@/features/child-mode/lib/pin-hold';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

export function CalmPlanPipScreen() {
  const router = useRouter();
  const { activeChild, ready } = useSession();
  const planQuery = useCalmPlan();
  const record = planQuery.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const [open, setOpen] = useState<WhatHelps | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/calm-plan' as Href));

  if (planQuery.isError) {
    return (
      <Screen background="#F7F1E8">
        <ErrorState
          title="Pip didn't load"
          body="The calm plan could not be loaded from the server."
          onRetry={() => void planQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen background="#F7F1E8">
        <Text variant="t2">Loading Pip…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen background="#F7F1E8">
        <Text variant="t2">Choose a child to preview Pip.</Text>
      </Screen>
    );
  }

  const helps = pipHelps(record);

  if (open) {
    return <HelpPrompt item={open} name={name} onClose={() => setOpen(null)} />;
  }

  return (
    <Screen background="#F7F1E8">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <HoldParentPill onDone={goBack} />
        <Avatar uri={mediaUrl(activeChild.avatar_url)} name={name} size={40} />
      </View>

      <Text style={{ ...geist('700'), fontSize: 28, lineHeight: 34, letterSpacing: -0.4, color: parent.color.ink }}>
        Take a calm break
      </Text>
      <Text style={{ ...geist('500'), marginTop: 6, fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>
        {`Tap what feels good right now, ${name}`}
      </Text>

      <View style={{ marginTop: 18, gap: 12 }}>
        {helps.length ? (
          helps.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => setOpen(item)}
              style={({ pressed }) => ({
                minHeight: 108,
                borderRadius: 24,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                opacity: pressed ? 0.9 : 1,
              })}>
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 20,
                  backgroundColor: '#F4EFE6',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Image source={helpArt(item.icon, item.title)} style={{ width: 56, height: 56 }} contentFit="contain" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('700'), fontSize: 20, color: parent.color.ink }}>{item.title}</Text>
                <Text style={{ ...geist('500'), marginTop: 4, fontSize: 15, color: parent.color.ink2 }}>{item.childCaption}</Text>
              </View>
            </Pressable>
          ))
        ) : (
          <View
            style={{
              padding: 18,
              borderRadius: 24,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
            }}>
            <Text style={{ ...geist('500'), fontSize: 16, color: parent.color.ink2 }}>
              Nothing is on Pip yet. Turn on Show on Pip in Edit Calm plan.
            </Text>
          </View>
        )}
      </View>
    </Screen>
  );
}

function HoldParentPill({ onDone }: { onDone: () => void }) {
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setProgress(0);
  };

  useEffect(() => stop, []);

  const start = () => {
    if (timer.current) return;
    const begun = Date.now();
    timer.current = setInterval(() => {
      const next = Math.min(1, (Date.now() - begun) / HOLD_TO_EXIT_MS);
      setProgress(next);
      if (next >= 1) {
        stop();
        onDone();
      }
    }, 40);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Hold 3 seconds for parent"
      accessibilityHint="Press and hold"
      onPressIn={start}
      onPressOut={stop}
      style={{
        height: 36,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        overflow: 'hidden',
        justifyContent: 'center',
      }}>
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: `${Math.round(progress * 100)}%`,
          backgroundColor: parent.color.successSoft,
        }}
      />
      <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>Hold 3s · Parent</Text>
    </Pressable>
  );
}

function HelpPrompt({ item, name, onClose }: { item: WhatHelps; name: string; onClose: () => void }) {
  if (isBreathHelp(item.icon, item.title)) {
    return <BreathPrompt caption={item.childCaption || 'Breathe in 4, out 4'} onClose={onClose} />;
  }

  return (
    <Screen background="#F7F1E8" scroll={false}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
        <View
          style={{
            width: '100%',
            borderRadius: 28,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            padding: 22,
            alignItems: 'center',
          }}>
          <Image source={helpArt(item.icon, item.title)} style={{ width: 88, height: 88 }} contentFit="contain" />
          <Text style={{ ...geist('700'), marginTop: 14, fontSize: 24, textAlign: 'center', color: parent.color.ink }}>{item.title}</Text>
          <Text style={{ ...geist('500'), marginTop: 8, fontSize: 16, textAlign: 'center', color: parent.color.ink2 }}>
            {item.childCaption}
          </Text>
          <Text style={{ ...geist('500'), marginTop: 10, fontSize: 14, textAlign: 'center', color: parent.color.ink3 }}>
            {`You're safe, ${name}. Take the time you need.`}
          </Text>
          <Pressable
            onPress={onClose}
            style={{
              marginTop: 18,
              height: 44,
              paddingHorizontal: 18,
              borderRadius: 999,
              backgroundColor: parent.color.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.onPrimary }}>Back to calm choices</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

function BreathPrompt({ caption, onClose }: { caption: string; onClose: () => void }) {
  const reduced = useReducedMotion();
  const [inn, setInn] = useState(true);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduced) return;
    let alive = true;
    let breathingIn = true;
    const cycle = () => {
      if (!alive) return;
      setInn(breathingIn);
      scale.value = withTiming(breathingIn ? 1 : 0.76, { duration: 4000 });
      breathingIn = !breathingIn;
      setTimeout(cycle, 4200);
    };
    cycle();
    return () => {
      alive = false;
    };
  }, [reduced, scale]);

  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Screen background="#E7F0FA" scroll={false}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ ...geist('700'), fontSize: 28, color: parent.color.ink }}>{inn ? 'Breathe in 4' : 'Breathe out 4'}</Text>
        <Text style={{ ...geist('500'), marginTop: 8, fontSize: 16, color: parent.color.ink2 }}>{caption}</Text>
        <View style={{ width: 220, height: 220, marginTop: 24, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: 200,
                height: 200,
                borderRadius: 100,
                backgroundColor: 'rgba(255,255,255,0.85)',
                borderWidth: 5,
                borderColor: '#A9C3EA',
              },
              anim,
            ]}
          />
          <Image source={inn ? sprite.flower : sprite.star} style={{ width: 96, height: 96 }} contentFit="contain" />
        </View>
        <Pressable
          onPress={onClose}
          style={{
            marginTop: 28,
            height: 44,
            paddingHorizontal: 18,
            borderRadius: 999,
            backgroundColor: parent.color.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.onPrimary }}>Back to calm choices</Text>
        </Pressable>
      </View>
    </Screen>
  );
}
