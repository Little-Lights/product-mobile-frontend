import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, type Href } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import type { ShopItem } from '@/api/schemas';
import { Icon } from '@/components/ui/icon';
import {
  BagMark,
  CheckMark,
  CoinPrice,
  KidBack,
  KidBody,
  KidButton,
  KidButton2,
  KidCard,
  KidDisplay,
  KidHome,
  KidJar,
  KidLock,
  KidScreen,
  KidSegmented,
  KidSheet,
  KidTitle,
  OfflineLine,
  SparkleMark,
  StickerMark,
  TargetMark,
  kidInk,
  kidInk2,
  usePx,
} from '@/features/kid/kit';
import { SaveBar } from '@/features/kid/jar-screens';
import { newId } from '@/features/kid/hold';
import { rewardArt, shopArt, sprite, type SpriteName } from '@/features/kid/sprites';
import { useBuyItem, useChildItems, useJar, useRewards, useSetWear, useShop, useTreats } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';

const PER_PAGE = 3;
const WEARABLE = 'pip';

export function PipsShop() {
  const [tab, setTab] = useState<'pip' | 'real'>('pip');
  const online = useOnline();
  return (
    <KidScreen left={<KidBack />} center={<KidTitle>Pip’s shop</KidTitle>} right={<KidJar />} scroll start>
      {!online ? <OfflineLine /> : null}
      <KidSegmented
        options={[
          { id: 'pip', label: 'Pip’s things' },
          { id: 'real', label: 'Real treats' },
        ]}
        value={tab}
        onChange={(id) => setTab(id === 'real' ? 'real' : 'pip')}
      />
      <View style={{ height: 18 }} />
      {tab === 'pip' ? <ShopThings /> : <RealTreats />}
    </KidScreen>
  );
}

function ShopThings() {
  const px = usePx();
  const online = useOnline();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const shop = useShop();
  const items = useChildItems(childId);
  const buy = useBuyItem(childId);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<ShopItem | null>(null);
  const [problem, setProblem] = useState('');
  const [buyId, setBuyId] = useState(() => newId());
  const rows = shop.data?.items ?? [];
  const owned = new Set((items.data?.owned ?? []).map((row) => row.item_id));
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const safePage = Math.min(page, pages - 1);
  const shown = rows.slice(safePage * PER_PAGE, safePage * PER_PAGE + PER_PAGE);
  const loading = shop.isPending && !shop.data;
  const failed = shop.isError && !shop.data;

  async function confirm(item: ShopItem) {
    setProblem('');
    try {
      await buy.mutateAsync({ id: buyId, itemId: item.id });
      setBuyId(newId());
      setOpen(null);
    } catch (caught) {
      setProblem(caught instanceof ApiError ? caught.message : messageFor('internal_error'));
    }
  }

  if (loading) return <ShopLoading />;
  if (failed) return <ShopFailed online={online} onRetry={() => void shop.refetch()} />;
  if (rows.length === 0) {
    return (
      <KidCard style={{ padding: px(24), alignItems: 'center' }}>
        <Image source={sprite.star} style={{ width: px(96), height: px(96) }} contentFit="contain" />
        <KidBody size={19}>The shop is empty right now.</KidBody>
      </KidCard>
    );
  }

  return (
    <>
      <View style={{ width: '100%', gap: px(14) }}>
        {shown.map((item) => (
          <ShopRow key={item.id} item={item} owned={owned.has(item.id)} picked={open?.id === item.id} onPress={() => setOpen(item)} />
        ))}
      </View>
      {pages > 1 ? (
        <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'flex-end', marginTop: px(22) }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={safePage > 0 ? 'Back' : 'More things'}
            onPress={() => setPage(safePage > 0 ? safePage - 1 : safePage + 1)}
            style={{
              height: px(64),
              borderRadius: px(32),
              paddingHorizontal: px(22),
              backgroundColor: '#FFFFFF',
              borderWidth: 1.5,
              borderColor: '#EEE6DA',
              flexDirection: 'row',
              alignItems: 'center',
              gap: px(10),
            }}>
            {safePage > 0 ? <Icon name="back-chevron-left" size={px(22)} color="#6F655C" /> : null}
            <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(19), color: kidInk }}>
              {safePage > 0 ? 'Back' : 'More things'}
            </Text>
            {safePage > 0 ? null : <Icon name="chevron-right" size={px(22)} color="#6F655C" />}
          </Pressable>
        </View>
      ) : null}
      {problem ? <KidBody size={16}>{problem}</KidBody> : null}
      {open ? (
        <KidSheet onClose={() => setOpen(null)}>
          <BuySheet item={open} busy={buy.isPending} online={online} onNo={() => setOpen(null)} onYes={() => void confirm(open)} />
        </KidSheet>
      ) : null}
    </>
  );
}

function ShopLoading() {
  const px = usePx();
  return (
    <View style={{ width: '100%', gap: px(14) }}>
      {Array.from({ length: 3 }, (_, index) => (
        <View key={index} style={{ height: px(124), borderRadius: px(30), backgroundColor: 'rgba(255,255,255,0.65)' }} />
      ))}
    </View>
  );
}

function ShopFailed({ online, onRetry }: { online: boolean; onRetry: () => void }) {
  const px = usePx();
  return (
    <KidCard style={{ padding: px(22), alignItems: 'center' }}>
      <KidDisplay size={30}>The shop didn't load</KidDisplay>
      <KidBody size={17}>{online ? 'Check your internet and try again.' : "You're offline."}</KidBody>
      <View style={{ marginTop: px(16), width: '100%' }}>
        <KidButton label="Try again" onPress={onRetry} />
      </View>
    </KidCard>
  );
}

function ShopRow({ item, owned, picked, onPress }: { item: ShopItem; owned: boolean; picked: boolean; onPress: () => void }) {
  const px = usePx();
  const art = shopArt[item.id];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.name}
      accessibilityState={{ disabled: owned }}
      disabled={owned}
      onPress={onPress}
      style={({ pressed }) => ({
        height: px(124),
        borderRadius: px(30),
        backgroundColor: '#FFFFFF',
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: px(12),
        paddingRight: px(20),
        gap: px(16),
        borderWidth: picked ? 4 : 0,
        borderColor: '#EC6A4C',
        opacity: pressed ? 0.92 : 1,
        boxShadow: '0px 14px 32px -22px rgba(70,50,30,0.3)',
      })}>
      <View style={{ width: px(100), height: px(100), borderRadius: px(26), backgroundColor: '#FBF4EA', alignItems: 'center', justifyContent: 'center' }}>
        {art ? <Image source={art} style={{ width: px(86), height: px(86) }} contentFit="contain" /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(24), letterSpacing: -0.2, color: kidInk }} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={{ marginTop: px(10) }}>
          {owned ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(6) }}>
              <View style={{ width: px(26), height: px(26), borderRadius: px(13), backgroundColor: '#3A9E86', alignItems: 'center', justifyContent: 'center' }}>
                <CheckMark size={px(16)} />
              </View>
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(17), color: '#3A9E86' }}>Mine</Text>
            </View>
          ) : (
            <CoinPrice count={item.cost} size={px(26)} />
          )}
        </View>
      </View>
    </Pressable>
  );
}

function BuySheet({
  item,
  busy,
  online,
  onNo,
  onYes,
}: {
  item: ShopItem;
  busy: boolean;
  online: boolean;
  onNo: () => void;
  onYes: () => void;
}) {
  const px = usePx();
  const art = shopArt[item.id];
  return (
    <>
      <View style={{ width: px(150), height: px(150), borderRadius: px(40), backgroundColor: '#FBF4EA', alignItems: 'center', justifyContent: 'center', marginTop: px(6) }}>
        {art ? <Image source={art} style={{ width: px(130), height: px(130) }} contentFit="contain" /> : null}
      </View>
      <Text
        accessibilityRole="header"
        style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(30), letterSpacing: -0.6, color: kidInk, textAlign: 'center' }}>
        {`Get the ${item.name.toLowerCase()}?`}
      </Text>
      <CoinPrice count={item.cost} size={px(32)} />
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(19), color: kidInk2, textAlign: 'center' }}>
        {item.for === WEARABLE ? 'Pip can wear it.' : 'It goes in Pip’s room.'}
      </Text>
      <View style={{ width: '100%', flexDirection: 'row', gap: px(12), marginTop: px(6) }}>
        <KidButton2 label="Not now" onPress={onNo} />
        <View style={{ flex: 1.3 }}>
          <KidButton label="Yes please" small loading={busy} disabled={!online} onPress={onYes} />
        </View>
      </View>
    </>
  );
}

function RealTreats() {
  const px = usePx();
  const router = useRouter();
  const online = useOnline();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const rewards = useRewards(childId);
  const jar = useJar(childId);
  const treats = useTreats(childId);
  const rows = (rewards.data?.rewards ?? []).filter((row) => row.active !== false);
  const coins = jar.data?.coins ?? rewards.data?.jar?.coins ?? 0;
  const goalId = jar.data?.goal_reward_id ?? null;
  const asked = new Set((treats.data?.treats ?? []).filter((row) => row.status === 'ASKED').map((row) => row.reward_id));
  const loading = childId > 0 && rewards.isPending && !rewards.data;
  const failed = childId > 0 && rewards.isError && !rewards.data;

  if (loading) return <ShopLoading />;
  if (failed) return <ShopFailed online={online} onRetry={() => void rewards.refetch()} />;
  if (rows.length === 0) {
    return (
      <KidCard style={{ padding: px(24), alignItems: 'center' }}>
        <Image source={sprite.star} style={{ width: px(96), height: px(96) }} contentFit="contain" />
        <KidBody size={19}>A grown-up adds treats you can save for.</KidBody>
      </KidCard>
    );
  }

  return (
    <View style={{ width: '100%', gap: px(14) }}>
      {rows.map((row) => {
        const art = row.pic ? rewardArt[row.pic] : undefined;
        const fraction = row.cost > 0 ? coins / row.cost : 0;
        const ready = fraction >= 1 && !asked.has(row.id);
        return (
          <Pressable
            key={row.id}
            accessibilityRole="button"
            accessibilityLabel={row.name}
            onPress={() => router.push({ pathname: '/child/swap', params: { rewardId: String(row.id) } })}
            style={({ pressed }) => ({
              height: px(116),
              borderRadius: px(30),
              backgroundColor: '#FFFFFF',
              flexDirection: 'row',
              alignItems: 'center',
              paddingLeft: px(10),
              paddingRight: px(18),
              gap: px(14),
              opacity: pressed ? 0.92 : 1,
              boxShadow: '0px 14px 32px -22px rgba(70,50,30,0.3)',
            })}>
            {art ? <Image source={art} style={{ width: px(96), height: px(96) }} contentFit="contain" /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(21), color: kidInk }} numberOfLines={1}>
                {row.name}
              </Text>
              <View style={{ marginTop: px(12) }}>
                <SaveBar fraction={fraction} width={px(140)} />
              </View>
            </View>
            {ready ? (
              <View style={{ height: px(36), paddingHorizontal: px(12), borderRadius: px(18), backgroundColor: '#E3F3EE', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(18), color: '#2E8A73' }}>Ready</Text>
              </View>
            ) : row.id === goalId ? (
              <TargetMark size={px(26)} color="#E2A03A" />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function PipsRoom() {
  const router = useRouter();
  const online = useOnline();
  const session = useSession();
  const childId = session.activeChild?.id ?? 0;
  const items = useChildItems(childId);
  const failed = childId > 0 && items.isError && !items.data;

  return (
    <KidScreen
      left={<KidHome />}
      center={<KidTitle>Pip’s room</KidTitle>}
      right={<KidJar />}
      scroll
      foot={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <KidButton2 label="Stickers" icon={<StickersIcon />} onPress={() => router.push('/child/stickers' as Href)} />
          <KidButton2 label="Shop" icon={<ShopIcon />} onPress={() => router.push('/child/shop' as Href)} />
        </View>
      }>
      {!online ? <OfflineLine /> : null}
      {failed ? <ShopFailed online={online} onRetry={() => void items.refetch()} /> : <RoomBody childId={childId} />}
    </KidScreen>
  );
}

function RoomBody({ childId }: { childId: number }) {
  const px = usePx();
  const items = useChildItems(childId);
  const shop = useShop();
  const setWear = useSetWear(childId);
  const owned = useMemo(() => (items.data?.owned ?? []).map((row) => row.item_id), [items.data]);
  const wearables = useMemo(
    () => (shop.data?.items ?? []).filter((item) => item.for === WEARABLE && owned.includes(item.id)).map((item) => item.id),
    [owned, shop.data],
  );
  const newest = owned[owned.length - 1];
  const newName = shop.data?.items.find((item) => item.id === newest)?.name;
  const wear = items.data?.wear ?? null;
  const loading = childId > 0 && items.isPending && !items.data;

  function nextHat() {
    if (wearables.length === 0) return;
    const at = wear ? wearables.indexOf(wear) : -1;
    const next = wearables[(at + 1) % wearables.length];
    if (next && next !== wear) void setWear.mutateAsync(next).catch(() => undefined);
  }

  return (
    <>
      {newName ? (
        <View
          style={{
            marginBottom: px(16),
            height: px(48),
            borderRadius: px(24),
            paddingHorizontal: px(18),
            backgroundColor: '#FFF8EA',
            borderWidth: 2,
            borderColor: '#F4DDA8',
            flexDirection: 'row',
            alignItems: 'center',
            gap: px(8),
            alignSelf: 'center',
          }}>
          <SparkleMark size={px(22)} />
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(18), color: '#94651A' }}>
            {`New: ${newName.toLowerCase()}`}
          </Text>
        </View>
      ) : null}
      <RoomStage owned={owned} wear={wear} loading={loading} onTapPip={nextHat} />
      <Text style={{ marginTop: px(14), fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(17), color: kidInk2, textAlign: 'center' }}>
        Tap Pip to change his hat.
      </Text>
    </>
  );
}

function StickersIcon() {
  const px = usePx();
  return <StickerMark size={px(26)} />;
}

function ShopIcon() {
  const px = usePx();
  return <BagMark size={px(26)} />;
}

function RoomStage({
  owned,
  wear,
  loading,
  onTapPip,
}: {
  owned: string[];
  wear: string | null;
  loading: boolean;
  onTapPip: () => void;
}) {
  const px = usePx();
  const height = px(452);
  const has = (id: string) => owned.includes(id);
  const pip = wear === 's-rainhat' ? sprite.pipHat : wear === 's-earmuffs' ? sprite.pipMuffs : sprite.jump;
  return (
    <View
      style={{
        width: '100%',
        height,
        borderRadius: px(36),
        overflow: 'hidden',
        backgroundColor: '#FFF8EF',
        boxShadow: '0px 22px 48px -28px rgba(70,50,30,0.28)',
      }}>
      <LinearGradient
        colors={['#FFF8EF', '#FDF1E4', '#F6E3CF', '#F3DDC6']}
        locations={[0, 0.64, 0.64, 1]}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
      {loading ? null : (
        <>
          {has('s-bunting') ? (
            <Image
              source={shopArt['s-bunting']}
              style={{ position: 'absolute', left: px(30), right: px(30), top: -px(26), height: px(110) }}
              contentFit="contain"
            />
          ) : null}
          {has('s-star') ? (
            <Image source={shopArt['s-star']} style={{ position: 'absolute', right: px(28), top: px(40), width: px(82), height: px(82) }} contentFit="contain" />
          ) : null}
          {has('s-plant') ? (
            <Image source={shopArt['s-plant']} style={{ position: 'absolute', left: px(16), top: px(196), width: px(110), height: px(110) }} contentFit="contain" />
          ) : null}
          {has('s-rug') ? (
            <Image
              source={shopArt['s-rug']}
              style={{ position: 'absolute', left: '50%', bottom: px(18), width: px(250), height: px(100), marginLeft: -px(125), transform: [{ scaleY: 0.55 }] }}
              contentFit="contain"
            />
          ) : (
            <View
              style={{
                position: 'absolute',
                left: '50%',
                bottom: px(40),
                width: px(200),
                height: px(34),
                marginLeft: -px(100),
                borderRadius: px(17),
                backgroundColor: 'rgba(160,110,60,0.14)',
              }}
            />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tap Pip to change his hat"
            onPress={onTapPip}
            style={{ position: 'absolute', left: '50%', bottom: px(34), width: px(250), height: px(250), marginLeft: -px(125) }}>
            <Image source={pip} style={{ width: px(250), height: px(250) }} contentFit="contain" />
          </Pressable>
        </>
      )}
    </View>
  );
}

/**
 * Sticker book page. Which stickers a page holds is app art; which ones a child has
 * earned has no backend route yet, so every slot shows as not-earned.
 */
const STICKER_PAGE: { title: string; slots: SpriteName[] } = {
  title: 'Getting ready',
  slots: ['brush', 'soap', 'shirt', 'sneakers', 'apple', 'raincoat', 'backpack', 'boots', 'bath'],
};

export function MyStickers() {
  const online = useOnline();
  return (
    <KidScreen left={<KidBack />} center={<KidTitle>My stickers</KidTitle>} right={<KidLock />} scroll>
      {!online ? <OfflineLine /> : null}
      <StickerBook />
    </KidScreen>
  );
}

function StickerBook() {
  const px = usePx();
  const earned: SpriteName[] = [];
  return (
    <>
      <KidCard style={{ paddingTop: px(22), paddingRight: px(18), paddingBottom: px(20), paddingLeft: px(34), backgroundColor: '#FFFCF6', overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: px(18), backgroundColor: '#F3E6D4' }} />
        <View style={{ position: 'absolute', left: px(9), top: px(16), bottom: px(16), borderLeftWidth: 2, borderStyle: 'dashed', borderColor: '#E2CDB2' }} />
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '900', fontSize: px(24), color: kidInk }}>{STICKER_PAGE.title}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: px(16) }}>
          {STICKER_PAGE.slots.map((slot, index) => (
            <View key={slot} style={{ width: '33.33%', height: px(96), alignItems: 'center', justifyContent: 'center' }}>
              {earned.includes(slot) ? (
                <Image source={sprite[slot]} style={{ width: px(80), height: px(80), transform: [{ rotate: `${index % 2 ? 5 : -5}deg` }] }} contentFit="contain" />
              ) : (
                <View style={{ width: px(84), height: px(84), borderRadius: px(42), borderWidth: 2.5, borderColor: '#EADFCF', alignItems: 'center', justifyContent: 'center' }}>
                  <Image
                    source={sprite[slot]}
                    tintColor="#000000"
                    style={{ width: px(62), height: px(62), opacity: 0.11 }}
                    contentFit="contain"
                  />
                </View>
              )}
            </View>
          ))}
        </View>
      </KidCard>
      <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: px(12), marginTop: px(22) }}>
        <View style={{ flex: 1 }}>
          <SaveBar fraction={earned.length / STICKER_PAGE.slots.length} width="100%" />
        </View>
        <Image source={sprite.hut} style={{ width: px(48), height: px(48) }} contentFit="contain" />
      </View>
      <Text style={{ marginTop: px(10), fontFamily: fontFamily.nunito, fontWeight: '700', fontSize: px(17), color: kidInk2, textAlign: 'center' }}>
        Fill the page and Pip’s room grows.
      </Text>
    </>
  );
}
