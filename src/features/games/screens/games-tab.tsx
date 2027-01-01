import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { GamesCatalogGame, GamesCatalogTopic } from '@/api/schemas';
import { Icon } from '@/components/ui/icon';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { GAME_CARD_GAP, GAME_CARD_WIDTH, GameCard, PictureCard, StarsTodayBar } from '@/features/games/components/cards';
import { GameStartSheet } from '@/features/games/components/start-sheet';
import { gamesStarArt } from '@/features/games/lib/art';
import { gameIsPlayable } from '@/features/games/lib/local-play';
import { visibleGames, visibleTopics } from '@/features/games/lib/visible-catalog';
import { useSession } from '@/providers/session-provider';
import { useGamePath, useGamesCatalog } from '@/queries/use-games';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { firstWord } from '@/utils/name';
import { Image } from 'expo-image';

export type PickedGame = { game: GamesCatalogGame; topicName: string };

export { visibleGames };

export function useChildFirstName(): string {
  const { activeChild } = useSession();
  return firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
}

function TopicHeader({ topic, onSeeAll }: { topic: GamesCatalogTopic; onSeeAll: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
      <Text accessibilityRole="header" style={{ ...geist('700'), fontSize: 21, lineHeight: 26, letterSpacing: -0.4, color: parent.color.ink }}>
        {topic.name}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`See all ${topic.name}`}
        onPress={onSeeAll}
        hitSlop={8}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
        <Text style={{ ...geist('600'), fontSize: 15, color: '#B84E27' }}>See all</Text>
        <Icon name="chevron-right-thin" size={14} color="#B84E27" />
      </Pressable>
    </View>
  );
}

/** Games side of the Learn tab. Rendered inside the Learn screen's scroll view. */
export function GamesTab() {
  const router = useRouter();
  const layout = useLayout();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = useChildFirstName();
  const catalog = useGamesCatalog(childId);
  const countPath = useGamePath(childId, 'count-with-pip');
  const [picked, setPicked] = useState<PickedGame | null>(null);

  const topics = useMemo(() => visibleTopics(catalog.data), [catalog.data]);

  // Rows bleed to the screen edges so the 3rd card peeks in.
  const bleed = { marginHorizontal: -layout.pad, paddingHorizontal: layout.pad } as const;

  return (
    <View style={{ marginTop: 12 }}>
      {catalog.isPending ? <SkeletonRows rows={4} /> : null}
      {catalog.isError ? (
        <ErrorState title="Games didn't load" body="Check your internet and try again." onRetry={() => void catalog.refetch()} />
      ) : null}

      {catalog.data ? (
        <>
          <StarsTodayBar stars={catalog.data.stars_today} />
          {topics.map((topic) => {
            const pictures = topic.slug === 'picture-world';
            return (
              <View key={topic.slug} style={{ marginTop: 22 }}>
                <TopicHeader
                  topic={topic}
                  onSeeAll={() =>
                    router.push({ pathname: '/learn/games/[topic]', params: { topic: topic.slug } } as unknown as Href)
                  }
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  decelerationRate="fast"
                  snapToInterval={(pictures ? 100 : GAME_CARD_WIDTH) + GAME_CARD_GAP}
                  snapToAlignment="start"
                  style={bleed}
                  contentContainerStyle={{ paddingHorizontal: layout.pad, gap: GAME_CARD_GAP, paddingBottom: 6 }}>
                  {topic.games.map((game, index) =>
                    pictures ? (
                      <PictureCard
                        key={game.slug}
                        game={game}
                        width={100}
                        onPress={() => setPicked({ game, topicName: topic.name })}
                      />
                    ) : (
                      <GameCard
                        key={`${game.slug}-${game.name}-${index}`}
                        game={game}
                        childName={childName}
                        width={GAME_CARD_WIDTH}
                        onPress={() => setPicked({ game, topicName: topic.name })}
                      />
                    ),
                  )}
                </ScrollView>
              </View>
            );
          })}

          <View
            style={{
              marginTop: 22,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: parent.color.surface2,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
            }}>
            <Image source={gamesStarArt} style={{ width: 15, height: 15 }} contentFit="contain" />
            <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink2 }}>
              +1 star an answer · +5 a finish · {catalog.data.stars_today.cap} max each day
            </Text>
          </View>
        </>
      ) : null}

      <GameStartSheet
        game={picked?.game ?? null}
        topicName={picked?.topicName ?? ''}
        childName={childName}
        learningNow={picked?.game.slug === 'count-with-pip' ? countPath.data?.current.learning_now : null}
        childId={childId}
        onEasierHarder={() => undefined}
        onClose={() => setPicked(null)}
        onHandToRick={(game) => {
          if (!gameIsPlayable(game.slug, game.status)) return;
          setPicked(null);
          router.push({
            pathname: '/learn/hand-to/[slug]',
            params: { slug: game.slug, topic: picked?.topicName ?? '' },
          } as unknown as Href);
        }}
        onLearnPictures={(game) => {
          setPicked(null);
          router.push({ pathname: '/learn/picture/[slug]', params: { slug: game.slug } } as unknown as Href);
        }}
        onSeePath={() => {
          setPicked(null);
          router.push('/learn/count-path' as Href);
        }}
        onPlayTogether={(game) => {
          if (!gameIsPlayable(game.slug, game.status)) return;
          setPicked(null);
          if (game.slug === 'count-with-pip') router.push('/learn/apple-path' as Href);
          else router.push({ pathname: '/learn/play/[slug]', params: { slug: game.slug } } as unknown as Href);
        }}
      />
    </View>
  );
}
