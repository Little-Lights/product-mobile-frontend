import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useAudioPlayer } from 'expo-audio';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useQueryClient } from '@tanstack/react-query';

import { markCheerSeen } from '@/api/endpoints/coins';
import type { cheerSchema } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { ApiError, messageFor } from '@/api/errors';
import { useToast } from '@/components/ui/toast';
import {
  KidBody,
  KidButton,
  KidButton2,
  KidDisplay,
  KidHome,
  KidLock,
  KidScreen,
  PlayMark,
  kidAcc,
  usePx,
} from '@/features/child-mode/components/kit';
import { speak } from '@/features/child-mode/lib/speech';
import { sprite } from '@/features/child-mode/lib/sprites';
import { useCheers } from '@/queries/use-kid';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';
import type { z } from 'zod';

type Cheer = z.infer<typeof cheerSchema>;

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function ByYourself() {
  return (
    <KidScreen bg="warm" foot={<SeeJar />}>
      <StarBody />
    </KidScreen>
  );
}

function SeeJar() {
  const router = useRouter();
  return <KidButton label="See my jar" onPress={() => router.replace('/child/day')} />;
}

function StarBody() {
  const px = usePx();
  return (
    <>
      <View style={{ width: px(220), height: px(220), alignItems: 'center', justifyContent: 'center' }}>
        <Image source={sprite.star} style={{ width: px(200), height: px(200) }} contentFit="contain" />
        <Image source={sprite.jump} style={{ position: 'absolute', right: -px(10), bottom: -px(8), width: px(96), height: px(96) }} contentFit="contain" />
      </View>
      <KidDisplay size={40}>{`You did it\nby yourself!`}</KidDisplay>
      <KidBody>A gold star for you.</KidBody>
    </>
  );
}

export function CheerFrom() {
  const params = useLocalSearchParams<{ id?: string }>();
  const cheerId = Number(one(params.id) ?? 0);
  const session = useSession();
  const child = session.activeChild;
  const childId = child?.id ?? 0;
  const cheers = useCheers(childId, false);
  const online = useOnline();
  const cheer = cheers.data?.cheers.find((row) => row.id === cheerId) ?? cheers.data?.cheers[0];
  const caller = firstWord(child?.calls_you);
  const sender = firstWord(cheer?.from?.name);
  const mine = cheer?.from?.user_id != null && cheer.from.user_id === session.me?.user.id;
  const name = (mine && caller) || sender || 'a grown-up';

  return (
    <KidScreen
      bg="warm"
      left={<KidHome />}
      right={<KidLock />}
      foot={cheer ? <ThankYou childId={childId} cheerId={cheer.id} name={name} /> : <SeeJar />}>
      {cheers.isPending && !cheer ? <KidBody>Loading the cheer.</KidBody> : null}
      {cheers.isError && !cheer ? (
        <View style={{ alignItems: 'center', gap: 12 }}>
          <KidDisplay size={32}>{online ? "The cheer didn't load" : "You're offline"}</KidDisplay>
          <KidBody size={16}>Try again when this phone is online.</KidBody>
        </View>
      ) : null}
      {!cheers.isPending && !cheer ? (
        <View style={{ alignItems: 'center' }}>
          <KidDisplay size={32}>No cheer yet</KidDisplay>
          <KidBody>A grown-up can send one.</KidBody>
        </View>
      ) : null}
      {cheer ? <CheerBody cheer={cheer} name={name} childName={firstWord(child?.name)} /> : null}
    </KidScreen>
  );
}

function ThankYou({ childId, cheerId, name }: { childId: number; cheerId: number; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <KidButton2
      label={busy ? 'One moment' : `Thank you, ${name}`}
      disabled={busy}
      onPress={() => {
        setBusy(true);
        void markCheerSeen(cheerId, childId)
          .then(() => {
            void client.invalidateQueries({ queryKey: ['cheers', childId] });
            router.replace('/child/day');
          })
          .catch((caught: unknown) => {
            toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
          })
          .finally(() => setBusy(false));
      }}
    />
  );
}

function CheerBody({ cheer, name, childName }: { cheer: Cheer; name: string; childName: string }) {
  const px = usePx();
  const text = cheer.text?.trim() ?? '';
  const quote = text || (childName ? `Well done, ${childName}!` : 'Well done!');
  return (
    <>
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(14), letterSpacing: 1.2, color: '#B59A7A' }}>A CHEER FROM</Text>
      <KidDisplay size={36}>{name}</KidDisplay>
      <CheerFace cheer={cheer} quote={quote} />
      <KidBody size={21}>{`“${quote}”`}</KidBody>
    </>
  );
}

function CheerFace({ cheer, quote }: { cheer: Cheer; quote: string }) {
  const px = usePx();
  const url = mediaUrl(cheer.media_url);
  const video = cheer.media_kind === 'video' && url;
  const audio = cheer.media_kind === 'audio' && url;
  return (
    <View style={{ marginTop: px(18), width: px(180), height: px(180) }}>
      {video && url ? <CheerVideo url={url} /> : <Avatar name={cheer.from?.name} size={px(164)} />}
      {audio && url ? <CheerAudio url={url} /> : video ? null : <SpeakButton text={quote} />}
    </View>
  );
}

function SpeakButton({ text }: { text: string }) {
  const px = usePx();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Play the cheer"
      onPress={() => speak(text)}
      style={{ position: 'absolute', right: 0, bottom: px(8), width: px(64), height: px(64), borderRadius: px(32), backgroundColor: kidAcc, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFFFFF' }}>
      <PlayMark size={px(26)} />
    </Pressable>
  );
}

function CheerAudio({ url }: { url: string }) {
  const px = usePx();
  const player = useAudioPlayer(url);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Play the cheer"
      onPress={() => player.play()}
      style={{ position: 'absolute', right: 0, bottom: px(8), width: px(64), height: px(64), borderRadius: px(32), backgroundColor: kidAcc, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFFFFF' }}>
      <PlayMark size={px(26)} />
    </Pressable>
  );
}

function CheerVideo({ url }: { url: string }) {
  const px = usePx();
  const player = useVideoPlayer(url, (ready) => {
    ready.loop = false;
  });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Play the cheer" onPress={() => player.play()} style={{ width: px(164), height: px(164), borderRadius: px(82), overflow: 'hidden', borderWidth: 6, borderColor: '#FFFFFF' }}>
      <VideoView player={player} style={{ width: '100%', height: '100%' }} contentFit="cover" nativeControls={false} />
    </Pressable>
  );
}
