import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import { postOccurrence } from '@/api/endpoints/routine';
import type { RoutineStep } from '@/api/schemas';
import { itemArt } from '@/features/today/lib/art';
import {
  CheckMark,
  KidBody,
  KidButton,
  KidDisplay,
  KidHome,
  KidLock,
  KidScreen,
  usePx,
} from '@/features/child-mode/components/kit';
import { useRefreshDay, useRoutines } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { useToast } from '@/components/ui/toast';
import { speak, stopSpeaking } from '@/features/child-mode/lib/speech';
import { mediaUrl } from '@/utils/media';

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function RoutineRun() {
  const params = useLocalSearchParams<{ routineId?: string; itemId?: string; date?: string; index?: string; title?: string }>();
  const routineId = Number(one(params.routineId) ?? 0);
  const itemId = Number(one(params.itemId) ?? 0);
  const date = one(params.date) ?? '';
  const index = Number(one(params.index) ?? 0);
  const title = one(params.title) ?? '';
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const routines = useRoutines(childId);
  const routine = routines.data?.routines.find((row) => row.id === routineId);
  const steps = routine?.steps ?? [];
  const step = steps[index];
  const online = useOnline();
  const spoken = [step?.text, step?.say].filter(Boolean).join('. ');

  useEffect(() => {
    if (!spoken) {
      stopSpeaking();
      return;
    }
    speak(spoken);
    return () => stopSpeaking();
  }, [spoken]);

  if (routines.isPending && !routine) {
    return (
      <KidScreen left={<KidHome />} right={<KidLock />}>
        <KidBody>Loading this routine.</KidBody>
      </KidScreen>
    );
  }

  if (routines.isError || !routine) {
    return (
      <KidScreen left={<KidHome />} right={<KidLock />} foot={<KidButton label="Try again" onPress={() => void routines.refetch()} />}>
        <KidDisplay size={32}>{online ? "This routine didn't load" : "You're offline"}</KidDisplay>
        <KidBody size={16}>{online ? 'Check your internet and try again.' : 'Today will show when this phone is back online.'}</KidBody>
      </KidScreen>
    );
  }

  if (steps.length === 0 || !step) {
    return (
      <FinishStep
        childId={childId}
        itemId={itemId}
        date={date}
        routineId={routineId}
        title={routine.name || title}
        coins={routine.coins ?? 0}
        bonus={routine.bonus ?? 0}
        line={routine.name}
        say=""
      />
    );
  }

  return (
    <KidScreen
      left={<KidHome />}
      right={<KidLock />}
      foot={
        <StepButton
          childId={childId}
          itemId={itemId}
          date={date}
          routineId={routineId}
          title={routine.name || title}
          coins={routine.coins ?? 0}
          bonus={routine.bonus ?? 0}
          index={index}
          count={steps.length}
          step={step}
        />
      }>
      <StepPicture step={step} fallback={routine.pic} />
      <KidDisplay size={34}>{step.text}</KidDisplay>
      {step.say ? <KidBody>{step.say}</KidBody> : null}
    </KidScreen>
  );
}

function StepPicture({ step, fallback }: { step: RoutineStep; fallback?: string | null }) {
  const px = usePx();
  const remote = mediaUrl(step.photo_url);
  const local = itemArt(step.pic || fallback);
  return (
    <View style={{ width: '100%', height: px(372), borderRadius: px(36), overflow: 'hidden', backgroundColor: '#F4EEE6', marginBottom: px(18) }}>
      {remote ? (
        <Image source={{ uri: remote }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : local.source ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: local.fill }}>
          <Image source={local.source} style={{ width: px(180), height: px(180) }} contentFit="contain" />
        </View>
      ) : null}
    </View>
  );
}

function StepButton({
  childId,
  itemId,
  date,
  routineId,
  title,
  coins,
  bonus,
  index,
  count,
  step,
}: {
  childId: number;
  itemId: number;
  date: string;
  routineId: number;
  title: string;
  coins: number;
  bonus: number;
  index: number;
  count: number;
  step: RoutineStep;
}) {
  const px = usePx();
  const router = useRouter();
  const toast = useToast();
  const refresh = useRefreshDay(childId);
  const [busy, setBusy] = useState(false);
  const last = index >= count - 1;
  return (
    <KidButton
      label="I did it"
      loading={busy}
      icon={<CheckMark size={px(30)} />}
      onPress={() => {
        if (!last) {
          router.setParams({ index: String(index + 1) });
          return;
        }
        setBusy(true);
        void postOccurrence({ child_id: childId, day_item_id: itemId, on_date: date, state: 'DONE' })
          .then(() => {
            refresh();
            router.replace({
              pathname: '/child/done',
              params: {
                routineId: String(routineId),
                itemId: String(itemId),
                date,
                title,
                coins: String(coins),
                bonus: String(bonus),
                line: step.say || step.text,
              },
            });
          })
          .catch((caught: unknown) => {
            toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
          })
          .finally(() => setBusy(false));
      }}
    />
  );
}

function FinishStep({
  childId,
  itemId,
  date,
  routineId,
  title,
  coins,
  bonus,
  line,
  say,
}: {
  childId: number;
  itemId: number;
  date: string;
  routineId: number;
  title: string;
  coins: number;
  bonus: number;
  line: string;
  say: string;
}) {
  return (
    <KidScreen
      left={<KidHome />}
      right={<KidLock />}
      foot={
        <StepButton
          childId={childId}
          itemId={itemId}
          date={date}
          routineId={routineId}
          title={title}
          coins={coins}
          bonus={bonus}
          index={0}
          count={1}
          step={{ id: 0, position: 0, text: line, say, pic: null, photo_url: null }}
        />
      }>
      <KidDisplay size={34}>{title}</KidDisplay>
      <KidBody>You know this one.</KidBody>
    </KidScreen>
  );
}
