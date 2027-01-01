import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import type { GamesCatalogGame, GamesStarsToday } from '@/api/schemas';
import { Icon } from '@/components/ui/icon';
import { gameTileSource, gamesLeafArt, gamesStarArt } from '@/features/games/lib/art';
import { gameIsPlayable } from '@/features/games/lib/local-play';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

export const GAME_CARD_WIDTH = 150;
export const GAME_CARD_GAP = 12;

export function StarsTodayBar({ stars, slim = true }: { stars: GamesStarsToday; slim?: boolean }) {
  const cap = Math.max(1, stars.cap);
  const earned = Math.max(0, Math.min(stars.earned, cap));
  const left = Math.max(0, stars.cap - stars.earned);
  const pct = `${Math.round((earned / cap) * 100)}%` as const;
  return (
    <View
      accessible
      accessibilityLabel={`${stars.earned} of ${stars.cap} stars today, ${left} left`}
      style={{
        height: slim ? 36 : 44,
        paddingHorizontal: 12,
        borderRadius: 18,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        ...shadow('e1'),
      }}>
      <Image source={gamesStarArt} style={{ width: 21, height: 21 }} contentFit="contain" />
      <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink, letterSpacing: -0.2 }}>
        {stars.earned} of {stars.cap} stars today
      </Text>
      <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: parent.color.surface2, overflow: 'hidden' }}>
        <View style={{ width: pct, height: '100%', borderRadius: 999, backgroundColor: parent.color.gold }} />
      </View>
      <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{left} left</Text>
    </View>
  );
}

function progressFraction(label: string): number | null {
  const match = /stop\s+(\d+)\s+of\s+(\d+)/i.exec(label);
  if (!match) return null;
  const stop = Number(match[1]);
  const total = Number(match[2]);
  if (!total) return null;
  return Math.max(0, Math.min(1, (stop - 1) / total));
}

function GameTag({ game, childName }: { game: GamesCatalogGame; childName: string }) {
  if (game.status === 'coming_soon' && !gameIsPlayable(game.slug, game.status)) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Image source={gamesLeafArt} style={{ width: 15, height: 15 }} contentFit="contain" accessibilityLabel="Coming soon" />
      </View>
    );
  }
  if (game.uses_lessons) {
    return (
      <View
        style={{
          alignSelf: 'flex-start',
          paddingHorizontal: 7,
          height: 17,
          borderRadius: 999,
          backgroundColor: parent.color.goldSoft,
          justifyContent: 'center',
        }}>
        <Text numberOfLines={1} style={{ ...geist('600'), fontSize: 10.5, color: parent.color.goldInk }}>
          {childName ? `Uses ${childName}'s lessons` : 'Uses lessons'}
        </Text>
      </View>
    );
  }
  if (game.child_state === 'played_today') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <Icon name="tick" size={12} color="#2B6E52" />
        <Text style={{ ...geist('600'), fontSize: 11, color: '#2B6E52' }}>Played today</Text>
      </View>
    );
  }
  if (game.child_state === 'new') {
    return <Text style={{ ...geist('600'), fontSize: 11, color: '#B84E27' }}>New</Text>;
  }
  return null;
}

export function GameCard({
  game,
  childName,
  width,
  onPress,
}: {
  game: GamesCatalogGame;
  childName: string;
  width: number;
  onPress: () => void;
}) {
  const soon = game.status === 'coming_soon' && !gameIsPlayable(game.slug, game.status);
  const art = gameTileSource(game.slug, game.tile_url);
  const progress = game.is_path && game.progress_label ? progressFraction(game.progress_label) : null;
  const showProgress = game.is_path && !!game.progress_label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.name}${soon ? ', coming soon' : ''}`}
      onPress={onPress}
      style={({ pressed }) => ({
        width,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        borderRadius: 18,
        overflow: 'hidden',
        opacity: soon ? 0.62 : pressed ? 0.85 : 1,
        ...shadow('e1'),
      })}>
      <View style={{ width: '100%', aspectRatio: 16 / 10, backgroundColor: parent.color.surface2 }}>
        {art ? (
          <Image source={art} style={{ width: '100%', height: '100%' }} contentFit={game.slug === 'draw-with-pip' || game.slug === 'trace-numbers' ? 'contain' : 'cover'} transition={120} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3EADC' }}>
            <Image source={gamesStarArt} style={{ width: 28, height: 28, opacity: 0.35 }} contentFit="contain" />
          </View>
        )}
      </View>
      <View style={{ paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8, minHeight: 78 }}>
        <Text style={{ ...geist('700'), fontSize: 15, lineHeight: 20, minHeight: 40, color: parent.color.ink }}>
          {game.name}
        </Text>
        <Text style={{ ...geist('400'), fontSize: 13, lineHeight: 18, marginTop: 2, color: parent.color.ink2 }}>
          {showProgress ? game.progress_label : game.short_description}
        </Text>
        {showProgress ? (
          <View style={{ marginTop: 7, height: 5, borderRadius: 999, backgroundColor: parent.color.surface2, overflow: 'hidden' }}>
            <View
              style={{
                width: `${Math.round((progress ?? 0) * 100)}%`,
                height: '100%',
                borderRadius: 999,
                backgroundColor: parent.color.gold,
              }}
            />
          </View>
        ) : (
          <View style={{ marginTop: 3, height: 18, justifyContent: 'center' }}>
            <GameTag game={game} childName={childName} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

export function PictureCard({
  game,
  width,
  onPress,
}: {
  game: GamesCatalogGame;
  width: number;
  onPress: () => void;
}) {
  const soon = game.status === 'coming_soon' && game.kind !== 'look_learn';
  const art = gameTileSource(game.slug, game.tile_url);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.name}${soon ? ', coming soon' : ''}`}
      onPress={onPress}
      style={({ pressed }) => ({
        width,
        paddingTop: 6,
        paddingHorizontal: 5,
        paddingBottom: 7,
        borderRadius: 16,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
        alignItems: 'center',
        opacity: soon ? 0.62 : pressed ? 0.85 : 1,
      })}>
      <View
        style={{
          width: '100%',
          height: 66,
          borderRadius: 11,
          backgroundColor: '#F7F3EA',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {art ? <Image source={art} style={{ width: 56, height: 56 }} contentFit="contain" /> : null}
      </View>
      <Text style={{ marginTop: 5, textAlign: 'center', ...geist('600'), fontSize: 12, lineHeight: 15, color: parent.color.ink }}>
        {game.name}
      </Text>
      {soon ? <Image source={gamesLeafArt} style={{ position: 'absolute', top: 8, right: 8, width: 14, height: 14 }} contentFit="contain" /> : null}
    </Pressable>
  );
}
