import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';

import { Icon } from '@/components/ui/icon';
import { ErrorState } from '@/components/ui/states';
import { setAutoReadAloud, speak } from '@/features/child-mode/lib/speech';
import { sprite } from '@/features/child-mode/lib/sprites';
import { isPastBedtime, useSpacePrefs } from '@/features/profile/stores/space-store';
import { useJar } from '@/queries/use-coins';
import { useCachedDay, useDay } from '@/queries/use-day';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { child as kid, fontFamily, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';

export function ChildHome() {
  const router = useRouter();
  const layout = useLayout();
  const online = useOnline();
  const session = useSession();
  const child = session.activeChild;
  const childId = child?.id ?? 0;
  const day = useDay(childId);
  const cached = useCachedDay(childId);
  const jar = useJar(childId);
  const { space } = useSpacePrefs(childId);
  const sleeping = isPastBedtime(space.sleepLabel);
  useEffect(() => {
    setAutoReadAloud(space.aloud);
  }, [space.aloud]);
  const name = firstWord(child?.name) || child?.name?.trim() || '';
  const plan = day.data ?? (!online ? cached?.day : undefined);
  const next = plan?.items.find((item) => item.id === plan.up_next_id);
  const coins = jar.data?.coins ?? plan?.jar?.coins ?? 0;
  const loading = session.ready && childId > 0 && day.isPending && !plan;
  const failed = session.ready && childId > 0 && day.isError && !plan;

  useEffect(() => {
    if (session.ready && !session.childMode) router.replace('/(tabs)/today' as Href);
  }, [router, session.childMode, session.ready]);

  if (!session.ready || !session.childMode) {
    return <View style={{ flex: 1, backgroundColor: kid.color.cream }} />;
  }

  if (child && sleeping) {
    return (
      <View style={{ flex: 1, backgroundColor: '#EAE4F3', padding: 24, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={sprite.sleepy} style={{ width: 180, height: 180 }} contentFit="contain" />
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: 32, color: kid.color.title, textAlign: 'center', marginTop: 12 }}>
          Pip is sleeping
        </Text>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: 18, color: '#6E6478', textAlign: 'center', marginTop: 8 }}>
          Goodnight! Pip wakes up at 6:00 am.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Grown-up lock"
          onPress={() => router.push({ pathname: '/handover/pin', params: { childId: String(childId), intent: 'exit' } })}
          style={{ marginTop: 28, width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,253,248,0.94)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="lock-child-mode-corner" size={22} color={kid.color.lockGrey} />
        </Pressable>
      </View>
    );
  }

  if (!child) {
    return (
      <View style={{ flex: 1, backgroundColor: kid.color.cream, padding: 24, justifyContent: 'center' }}>
        <Text style={{ textAlign: 'center', fontFamily: fontFamily.nunito, fontSize: 18, color: kid.color.title }}>
          This child isn't available right now.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Grown-up lock"
          onPress={() => router.push({ pathname: '/handover/pin', params: { intent: 'exit' } })}
          style={{ marginTop: 20, minHeight: 64, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fontFamily.nunito, fontSize: 16, color: kid.color.title }}>Grown-up lock</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: kid.color.cream }}>
      <Image
        source={require('../../../../assets/images/kid/home.jpg')}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: space.calm ? 0.35 : 1 }}
        contentFit="cover"
      />
      <View
        style={{
          flex: 1,
          paddingTop: layout.insets.top + 8,
          paddingBottom: Math.max(layout.insets.bottom, 12),
          paddingHorizontal: layout.device === 'tablet' ? 28 : 16,
          width: '100%',
          maxWidth: layout.device === 'tablet' ? 720 : undefined,
          alignSelf: 'center',
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Grown-up lock"
            onPress={() =>
              router.push({ pathname: '/handover/pin', params: { childId: String(childId), intent: 'exit' } })
            }
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: 'rgba(255,253,248,0.94)',
              borderWidth: 3,
              borderColor: kid.color.glowRing,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="lock-child-mode-corner" size={22} color={kid.color.lockGrey} />
          </Pressable>
          <View
            style={{
              minHeight: 50,
              minWidth: 64,
              paddingLeft: 8,
              paddingRight: 14,
              borderRadius: 25,
              backgroundColor: 'rgba(255,253,248,0.92)',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
            }}>
            <Image source={require('../../../../assets/images/kid/jar.png')} style={{ width: 32, height: 38 }} contentFit="contain" />
            <Text style={{ fontFamily: fontFamily.lilita, fontSize: 25, color: kid.color.lightsNumber, marginTop: 2 }}>
              {coins}
            </Text>
          </View>
        </View>

        {!online ? (
          <Text style={{ marginTop: 8, textAlign: 'center', fontFamily: fontFamily.nunito, fontSize: 14, color: kid.color.title }}>
            You're offline. Today's play will show when this phone has it saved.
          </Text>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 18 }}>
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: fontFamily.lilita,
              fontSize: layout.size === 'compact' ? 32 : 36,
              color: kid.color.title,
              letterSpacing: 0.2,
            }}>
            {name ? `Hi ${name}!` : 'Hi!'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Read aloud"
            hitSlop={8}
            onPress={() => speak(name ? `Hi ${name}!` : 'Hi!', { force: true })}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: kid.color.coral,
              alignItems: 'center',
              justifyContent: 'center',
              borderBottomWidth: 3,
              borderBottomColor: kid.color.coralLip,
            }}>
            <Icon name="sound-on" size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Today's play"
          onPress={() => router.push('/child/day' as Href)}
          style={{
            marginTop: 16,
            minHeight: 96,
            borderRadius: 28,
            backgroundColor: kid.color.card,
            flexDirection: 'row',
            alignItems: 'center',
            paddingLeft: 12,
            paddingRight: 12,
            gap: 10,
            ...shadow('e2'),
          }}>
          <Image source={require('../../../../assets/images/kid/basket.png')} style={{ width: 72, height: 72 }} contentFit="contain" />
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: fontFamily.nunito,
                fontSize: 13,
                letterSpacing: 1.2,
                color: kid.color.cap,
                fontWeight: '800',
              }}>
              TODAY'S PLAY
            </Text>
            {loading ? (
              <View style={{ height: 22, width: '70%', borderRadius: 8, backgroundColor: kid.color.panelChip, marginTop: 8 }} />
            ) : failed ? (
              <Text style={{ marginTop: 4, fontFamily: fontFamily.nunito, fontSize: 16, color: kid.color.title }}>
                Today's play didn't load
              </Text>
            ) : (
              <Text
                style={{
                  marginTop: 2,
                  fontFamily: fontFamily.nunito,
                  fontSize: 22,
                  lineHeight: 26,
                  color: kid.color.title,
                  fontWeight: '800',
                }}>
                {next?.title || (plan && plan.items.length > 0 ? 'All done for today' : 'Nothing planned yet')}
              </Text>
            )}
          </View>
          {next ? (
            <View
              accessibilityLabel="Play"
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: kid.color.coral,
                alignItems: 'center',
                justifyContent: 'center',
                borderBottomWidth: 4,
                borderBottomColor: kid.color.coralLip,
              }}>
              <Icon name="play-filled" size={26} color="#FFFFFF" />
            </View>
          ) : null}
        </Pressable>

        {failed ? (
          <View style={{ marginTop: 12, backgroundColor: 'rgba(255,253,248,0.92)', borderRadius: 22, padding: 8 }}>
            <ErrorState
              title="Today didn't load"
              body={online ? 'Check your internet and try again.' : "You're offline."}
              onRetry={() => void day.refetch()}
            />
          </View>
        ) : null}

        <View style={{ flex: 1 }} />

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <HomeCard label="Play" href="/child/games" art={require('../../../../assets/images/kid/sp/r-trike.png')} />
          <HomeCard label="Pip's room" href="/child/room" art={require('../../../../assets/images/kid/hut.png')} />
          <HomeCard label="Games" href="/child/game" art={require('../../../../assets/images/kid/sp/s-star.png')} />
          <HomeCard label="Stickers" href="/child/stickers" art={require('../../../../assets/images/kid/book.png')} />
        </View>
      </View>
    </View>
  );
}

function HomeCard({ label, art, href }: { label: string; art: number; href: string }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push(href as Href)}
      style={{
        flex: 1,
        minHeight: 118,
        borderRadius: 22,
        backgroundColor: 'rgba(255,253,248,0.96)',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        paddingHorizontal: 4,
        gap: 4,
        ...shadow('e1'),
      }}>
      <Image source={art} style={{ width: 52, height: 52 }} contentFit="contain" />
      <Text
        numberOfLines={2}
        style={{
          minHeight: 36,
          fontFamily: fontFamily.nunito,
          fontSize: 14,
          lineHeight: 18,
          fontWeight: '800',
          color: '#3A2A1E',
          textAlign: 'center',
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

