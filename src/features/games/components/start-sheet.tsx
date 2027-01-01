import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { GamesCatalogGame } from '@/api/schemas';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { gameTileSource, gamesFoxArt, gamesStarArt } from '@/features/games/lib/art';
import { writeLevelNudge, type LevelNudge } from '@/features/games/lib/level-nudge';
import { isPictureWorldSlug } from '@/features/games/lib/picture-world';
import { gameIsPlayable } from '@/features/games/lib/local-play';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

/**
 * Start sheet for a game. Play together opens the shared game frame.
 * Hand to Rick starts the grown-up code and play time steps.
 * There is no Send to iPad option.
 */
export function GameStartSheet({
  game,
  topicName,
  childName,
  onClose,
  onPlayTogether,
  onHandToRick,
  onEasierHarder,
  onLearnPictures,
  onSeePath,
  learningNow,
  childId,
}: {
  game: GamesCatalogGame | null;
  topicName: string;
  childName: string;
  onClose: () => void;
  /** Play together opens the shared game frame. */
  onPlayTogether?: (game: GamesCatalogGame) => void;
  /** Hand to Rick: set up the code if needed, then pick the play time. */
  onHandToRick?: (game: GamesCatalogGame) => void;
  onEasierHarder?: (game: GamesCatalogGame) => void;
  onLearnPictures?: (game: GamesCatalogGame) => void;
  onSeePath?: (game: GamesCatalogGame) => void;
  learningNow?: string | null;
  childId?: number;
}) {
  const who = childName || 'your child';
  const [levelPick, setLevelPick] = useState(false);
  const chooseLevel = (nudge: LevelNudge) => {
    if (game && childId != null) void writeLevelNudge(childId, game.slug, nudge);
    setLevelPick(false);
  };
  const art = game ? gameTileSource(game.slug, game.tile_url) : null;
  const live = game ? gameIsPlayable(game.slug, game.status) : false;
  const kicker = game
    ? `${topicName} · ${game.is_path ? 'Learning path' : '3 levels'}`.toUpperCase()
    : '';
  return (
    <BottomSheet visible={game != null} onClose={onClose}>
      {game ? (
        <View style={{ paddingBottom: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <View style={{ width: 60, height: 60, borderRadius: 16, overflow: 'hidden', backgroundColor: parent.color.surface2 }}>
              {art ? <Image accessible accessibilityLabel={game.name} source={art} style={{ width: '100%', height: '100%' }} contentFit="contain" /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 11.5, letterSpacing: 0.8, color: '#B84E27' }}>{kicker}</Text>
              <Text style={{ ...geist('700'), fontSize: 22, lineHeight: 27, letterSpacing: -0.5, color: parent.color.ink, marginTop: 2 }}>
                {game.name}
              </Text>
              {game.short_description ? (
                <Text style={{ ...geist('400'), fontSize: 13, color: parent.color.ink3, marginTop: 2 }}>{game.short_description}</Text>
              ) : null}
            </View>
          </View>

          {game.progress_label || game.is_path ? (
            <View
              style={{
                backgroundColor: parent.color.bg,
                borderRadius: 16,
                padding: 12,
                marginBottom: 10,
              }}>
              <Text style={{ ...geist('600'), fontSize: 14.5, color: parent.color.ink }}>
                {game.progress_label || 'Stop 1 of 11 · Count to 5'}
              </Text>
              {learningNow ? (
                <Text style={{ ...geist('400'), fontSize: 13, color: parent.color.ink2, marginTop: 4 }}>
                  Learning now: {learningNow}
                </Text>
              ) : null}
              {game.is_path && onSeePath ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`See ${who}'s path`}
                  onPress={() => onSeePath(game)}
                  style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ ...geist('600'), fontSize: 14, color: '#B84E27' }}>See {who}&apos;s path</Text>
                  <Icon name="chevron-right" size={16} color="#B84E27" />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: parent.color.goldSoft,
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 9,
              marginBottom: 12,
            }}>
            <Image source={gamesStarArt} style={{ width: 18, height: 18 }} contentFit="contain" />
            <Text style={{ ...geist('600'), fontSize: 12.5, color: parent.color.goldInk, flex: 1 }}>
              +1 star an answer · +5 for finishing
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Easier / harder"
              onPress={() => {
                setLevelPick(true);
                if (onEasierHarder && game) onEasierHarder(game);
              }}
              hitSlop={8}>
              <Text style={{ ...geist('600'), fontSize: 12.5, color: '#B84E27' }}>Easier / harder</Text>
            </Pressable>
          </View>

          {levelPick ? (
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {([
                [-1, 'Easier'],
                [0, 'Just right'],
                [1, 'Harder'],
              ] as const).map(([nudge, label]) => (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={() => chooseLevel(nudge)}
                  style={{ flex: 1, height: 44, borderRadius: 14, backgroundColor: parent.color.surface, borderWidth: 1, borderColor: parent.color.border, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>{label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {live ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Hand to ${who}`}
                onPress={() => {
                  if (onHandToRick && game) onHandToRick(game);
                  else onClose();
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  backgroundColor: parent.color.gold,
                  borderRadius: 20,
                  padding: 12,
                  opacity: pressed ? 0.88 : 1,
                })}>
                <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                  <Image source={gamesFoxArt} style={{ width: 40, height: 40 }} contentFit="contain" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('700'), fontSize: 16.5, color: parent.color.ink }}>Hand to {who}</Text>
                  <Text style={{ ...geist('400'), fontSize: 12.5, lineHeight: 17, color: '#3E3426', marginTop: 2 }}>
                    Locks the phone to this game. Your code unlocks it.
                  </Text>
                </View>
                <Icon name="lock-outline" size={16} color={parent.color.ink} />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Play together"
                onPress={() => {
                  if (onPlayTogether && game) onPlayTogether(game);
                  else onClose();
                }}
                style={({ pressed }) => ({
                  marginTop: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  backgroundColor: parent.color.surface,
                  borderWidth: 1,
                  borderColor: parent.color.border,
                  borderRadius: 18,
                  padding: 12,
                  opacity: pressed ? 0.85 : 1,
                })}>
                <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: parent.color.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="play-filled" size={18} color={parent.color.ink2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink }}>Play together</Text>
                  <Text style={{ ...geist('400'), fontSize: 12.5, color: parent.color.ink3, marginTop: 2 }}>
                    Sit with {who} and play on this phone
                  </Text>
                </View>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </Pressable>
              {onLearnPictures && isPictureWorldSlug(game.slug) ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Look and learn with ${game.name}`}
                  onPress={() => onLearnPictures(game)}
                  style={{ minHeight: 48, marginTop: 8, paddingHorizontal: 14, alignItems: 'center', flexDirection: 'row', gap: 10 }}>
                  <Image source={art} style={{ width: 32, height: 32 }} contentFit="contain" />
                  <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink, flex: 1 }}>Look and learn</Text>
                  <Icon name="chevron-right" size={16} color={parent.color.ink3} />
                </Pressable>
              ) : null}
            </>
          ) : (
            <View
              style={{
                backgroundColor: parent.color.surface2,
                borderRadius: 16,
                paddingHorizontal: 14,
                paddingVertical: 12,
              }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Coming soon</Text>
              <Text style={{ ...geist('400'), fontSize: 13, lineHeight: 18, color: parent.color.ink3, marginTop: 2 }}>
                This game is not ready to play yet.
              </Text>
            </View>
          )}

        </View>
      ) : null}
    </BottomSheet>
  );
}
