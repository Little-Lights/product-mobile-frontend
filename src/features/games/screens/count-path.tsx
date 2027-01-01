import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { gameTileSource } from '@/features/games/lib/art';
import { COUNT_WITH_PIP_SLUG } from '@/features/games/lib/count-with-pip-stops';
import { useChildFirstName } from '@/features/games/screens/games-tab';
import { useSession } from '@/providers/session-provider';
import { useGamePath, useGamesCatalog } from '@/queries/use-games';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

export function CountPathScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const childName = useChildFirstName() || 'your child';
  const path = useGamePath(childId, COUNT_WITH_PIP_SLUG);
  const catalog = useGamesCatalog(childId);
  const game = catalog.data?.topics.flatMap((topic) => topic.games).find((row) => row.slug === COUNT_WITH_PIP_SLUG);
  const art = game ? gameTileSource(game.slug, game.tile_url) : null;
  const data = path.data;

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/learn');
  };

  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 56, gap: 10 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={leave}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: parent.color.surface, alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Icon name="back-chevron-left" size={18} color={parent.color.ink} />
        </Pressable>
        <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>{childName}&apos;s maths path</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 28 }}>
        <View
          style={{
            flexDirection: 'row',
            gap: 12,
            backgroundColor: parent.color.surface,
            borderRadius: 20,
            padding: 12,
            borderWidth: 1,
            borderColor: parent.color.border,
          }}>
          <View style={{ width: 72, height: 72, borderRadius: 16, overflow: 'hidden', backgroundColor: parent.color.surface2 }}>
            {art ? <Image source={art} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
          </View>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>{data?.game_name ?? 'Count with Pip'}</Text>
            <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2, marginTop: 2 }}>
              {data ? `${data.done_count} of ${data.total_stops} stops done` : 'Loading the path'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 4, marginTop: 10 }}>
              {(data?.stops ?? []).map((stop) => (
                <View
                  key={stop.index}
                  style={{
                    flex: 1,
                    height: 6,
                    borderRadius: 99,
                    backgroundColor: stop.state === 'done' ? '#2E6B3A' : stop.state === 'current' ? parent.color.gold : '#E7E1D6',
                  }}
                />
              ))}
            </View>
          </View>
        </View>

        <View style={{ marginTop: 18, gap: 8 }}>
          {(data?.stops ?? []).map((stop) => {
            const current = stop.state === 'current';
            return (
              <View key={stop.index} style={{ flexDirection: 'row', gap: 10 }}>
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    marginTop: 10,
                    backgroundColor: stop.state === 'done' ? '#E2F0E7' : current ? parent.color.gold : parent.color.surface2,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {stop.state === 'done' ? (
                    <Icon name="tick" size={12} color="#2B6E52" />
                  ) : (
                    <Text style={{ ...geist('700'), fontSize: 12, color: parent.color.ink }}>{stop.index}</Text>
                  )}
                </View>
                <View
                  style={{
                    flex: 1,
                    backgroundColor: parent.color.surface,
                    borderRadius: 16,
                    padding: 12,
                    borderWidth: current ? 1.5 : 1,
                    borderColor: current ? '#E0A93E' : parent.color.border,
                  }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ ...geist(current ? '700' : '600'), fontSize: 16, color: parent.color.ink, flex: 1 }}>{stop.title}</Text>
                    <Text style={{ ...geist('600'), fontSize: 12, color: stop.state === 'done' ? '#2B6E52' : parent.color.ink3 }}>
                      {stop.state === 'done' ? 'Done' : stop.state === 'next' ? 'Next' : current ? `Stop ${stop.index} of ${data?.total_stops ?? 11}` : ''}
                    </Text>
                  </View>
                  {current && data ? (
                    <>
                      <Text style={{ ...geist('400'), fontSize: 13, color: parent.color.ink2, marginTop: 6 }}>
                        Learning now: {data.current.learning_now}
                      </Text>
                      <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3, marginTop: 10 }}>How {childName} is doing</Text>
                      <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink, marginTop: 2 }}>{data.current.how_doing}</Text>
                    </>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>

        <Text style={{ ...geist('400'), fontSize: 13, color: parent.color.ink2, textAlign: 'center', marginTop: 22 }}>
          {childName} moves on when ready. You can replay any done stop.
        </Text>
      </ScrollView>
    </View>
  );
}
