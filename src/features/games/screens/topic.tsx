import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { TabBar } from '@/components/navigation/tab-bar';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { IconButton } from '@/components/ui/top-bar';
import { GameCard, PictureCard, StarsTodayBar } from '@/features/games/components/cards';
import { GameStartSheet } from '@/features/games/components/start-sheet';
import { gameIsPlayable } from '@/features/games/lib/local-play';
import { PicturePickerScreen } from '@/features/games/screens/picture-picker';
import { isVisibleTopicSlug, visibleGames } from '@/features/games/lib/visible-catalog';
import { useChildFirstName, type PickedGame } from '@/features/games/screens/games-tab';
import { useSession } from '@/providers/session-provider';
import { useGamePath, useGamesCatalog } from '@/queries/use-games';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

const TOPIC_LINES: Record<string, string> = {
  maths: 'Counting, comparing and sharing',
  'reading-letters': 'Letters, sounds and first words',
  'shapes-space': 'Shapes, sizes and places',
  'thinking-creative': 'Memory, patterns and making',
  'picture-world': 'Pictures and their names',
  'authored-games': 'Games you made in the studio',
};

/** "See all" page for one Games topic: a 2-column grid of its games. */
export function GamesTopicScreen({ topicSlug }: { topicSlug: string }) {
  const router = useRouter();
  const layout = useLayout();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = useChildFirstName();
  const catalog = useGamesCatalog(childId);
  const countPath = useGamePath(childId, 'count-with-pip');
  const [picked, setPicked] = useState<PickedGame | null>(null);

  const topic = isVisibleTopicSlug(topicSlug) ? catalog.data?.topics.find((row) => row.slug === topicSlug) : undefined;
  const games = topic ? visibleGames(topic) : [];
  const pictures = topicSlug === 'picture-world';
  const gap = 12;
  const columnWidth = layout.device === 'tablet' ? Math.min(600, layout.width - layout.pad * 2) : layout.width - layout.pad * 2;
  const cardWidth = Math.floor((columnWidth - gap) / 2);
  const pictureWidth = Math.floor((columnWidth - gap * 2) / 3);
  const line = TOPIC_LINES[topicSlug];

  if (topicSlug === 'picture-world') return <PicturePickerScreen />;

  return (
    <View style={{ flex: 1 }}>
    <Screen tabs>
      {!topic ? (
        <View style={{ marginTop: 4 }}>
          <IconButton name="back-chevron-left" label="Back" onPress={() => router.back()} />
        </View>
      ) : null}
      {catalog.isPending ? <SkeletonRows rows={4} /> : null}
      {catalog.isError ? (
        <ErrorState title="Games didn't load" body="Check your internet and try again." onRetry={() => void catalog.refetch()} />
      ) : null}
      {catalog.data && !topic ? <ErrorState title="This topic isn't here" onRetry={() => void catalog.refetch()} /> : null}

      {catalog.data && topic ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
            <IconButton name="back-chevron-left" label="Back" onPress={() => router.back()} />
            <Text accessibilityRole="header" style={{ ...geist('700'), fontSize: 30, lineHeight: 36, letterSpacing: -0.9, color: parent.color.ink, flex: 1 }}>
              {topic.name}
            </Text>
          </View>
          <Text style={{ ...geist('400'), fontSize: 13, color: parent.color.ink3, marginTop: 4, marginBottom: 14 }}>
            {games.length} {games.length === 1 ? 'game' : 'games'}
            {line ? ` · ${line}` : ''}
          </Text>
          <StarsTodayBar stars={catalog.data.stars_today} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap, marginTop: 16 }}>
            {games.map((game, index) =>
              pictures ? (
                <PictureCard key={game.slug} game={game} width={pictureWidth} onPress={() => setPicked({ game, topicName: topic.name })} />
              ) : (
                <GameCard
                  key={`${game.slug}-${game.name}-${index}`}
                  game={game}
                  childName={childName}
                  width={cardWidth}
                  onPress={() => setPicked({ game, topicName: topic.name })}
                />
              ),
            )}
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
    </Screen>
      <TabBar />
    </View>
  );
}
