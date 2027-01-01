import { ImageBackground } from 'expo-image';
import { GameImage as Image } from '../components/game-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { pictureTopic, type PictureItem } from '@/features/games/lib/picture-world';
import { topicBackground } from '@/features/games/lib/topic-bg';
import { speak, stopSpeaking } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

const pipFoxHand = require('../../../../assets/optimized/games/pip-fox-hand.webp');

/**
 * Picture World Learn: swipe through pictures while Pip says each name.
 * No stars, and no answers are sent.
 */
export function PictureLearnScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const topic = pictureTopic(slug);
  const scroller = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const width = layout.width;

  useEffect(() => {
    if (!paused) scroller.current?.scrollTo({ x: index * width, animated: false });
    return () => stopSpeaking();
  }, [index, width, paused]);

  const goTo = (next: number) => {
    if (!topic) return;
    const clamped = Math.max(0, Math.min(topic.items.length - 1, next));
    setIndex(clamped);
    scroller.current?.scrollTo({ x: clamped * width, animated: true });
  };

  if (!topic) {
    return (
      <ImageBackground source={topicBackground('picture-world')} style={{ flex: 1, paddingTop: insets.top + 24, paddingHorizontal: 24 }} contentFit="cover">
        <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>This topic isn't here</Text>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ marginTop: 12 }}>
          <Text style={{ ...geist('600'), fontSize: 16, color: '#B84E27' }}>Back</Text>
        </Pressable>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground source={topicBackground('picture-world')} style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }} contentFit="cover">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Games"
          onPress={() => {
            stopSpeaking();
            if (router.canGoBack()) router.back();
            else router.replace('/(tabs)/learn' as Href);
          }}
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Icon name="home" size={22} color={parent.color.ink} />
        </Pressable>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 18, height: 42, alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{topic.name}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pause"
          onPress={() => {
            stopSpeaking();
            setPaused(true);
          }}
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Icon name="pause-filled" size={18} color={parent.color.ink} />
        </Pressable>
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(1, width));
          setIndex(Math.max(0, Math.min(topic.items.length - 1, next)));
        }}
        style={{ flex: 1, marginTop: 16 }}>
        {topic.items.map((row) => (
          <View key={row.id} style={{ width, paddingHorizontal: 22 }}>
            <LearnCard item={row} topicSlug={topic.slug} onSpeak={() => speak(row.speak, { force: true })} />
          </View>
        ))}
      </ScrollView>

      {topic.items.length > 10 ? (
        <View style={{ alignSelf: 'center', marginTop: 8, backgroundColor: 'rgba(255,253,248,0.94)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: '#E8D7B8' }}>
          <Text style={{ ...geist('700'), fontSize: 14, color: parent.color.ink }}>{index + 1} / {topic.items.length}</Text>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap', paddingHorizontal: 16 }}>
          {topic.items.map((row, dot) => (
            <View
              key={row.id}
              style={{
                width: dot === index ? 16 : 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: dot === index ? '#E9854A' : '#E2D8C8',
              }}
            />
          ))}
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 14, paddingHorizontal: 22 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous picture"
          onPress={() => goTo(index - 1)}
          style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Icon name="back-chevron-left" size={20} color={parent.color.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Play"
          onPress={() => {
            stopSpeaking();
            router.push({ pathname: '/learn/play/[slug]', params: { slug: topic.slug } } as unknown as Href);
          }}
          style={{ height: 56, paddingHorizontal: 28, borderRadius: 28, backgroundColor: '#E9854A', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="play-filled" size={16} color="#FFFFFF" />
          <Text style={{ ...geist('700'), fontSize: 18, color: '#FFFFFF' }}>Play</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next picture"
          onPress={() => goTo(index + 1)}
          style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Icon name="chevron-right" size={20} color={parent.color.ink} />
        </Pressable>
      </View>

      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <Image source={pipFoxHand} style={{ width: 92, height: 110 }} contentFit="contain" />
      </View>

      {paused ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(40,34,26,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ width: '100%', maxWidth: 340, backgroundColor: '#FFFDF8', borderRadius: 28, padding: 20, alignItems: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 26, color: parent.color.ink }}>Paused</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Keep looking"
              onPress={() => setPaused(false)}
              style={{ marginTop: 16, height: 54, paddingHorizontal: 28, borderRadius: 27, backgroundColor: '#E9854A', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...geist('700'), fontSize: 17, color: '#FFFFFF' }}>Keep looking</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </ImageBackground>
  );
}

function LearnCard({
  item,
  topicSlug,
  onSpeak,
}: {
  item: PictureItem;
  topicSlug: string;
  onSpeak: () => void;
}) {
  return (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 28, padding: 18, minHeight: 260, maxWidth: '100%', ...shadow('e1') }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Hear ${item.name}`}
        onPress={onSpeak}
        style={{ position: 'absolute', top: 14, right: 14, width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFF6DF', alignItems: 'center', justifyContent: 'center', zIndex: 1 }}>
        <Icon name="sound-on" size={18} color={parent.color.ink} />
      </Pressable>

      {topicSlug === 'letters-a-z' ? (
        <View style={{ alignItems: 'center', paddingTop: 18 }}>
          <Text style={{ ...geist('700'), fontSize: 72, lineHeight: 80, color: '#C45A2A' }}>
            {item.letter} {item.letter?.toLowerCase()}
          </Text>
          <Text style={{ ...geist('600'), fontSize: 18, color: parent.color.ink2, marginTop: 4 }}>{item.letter === 'X' ? 'Fox ends with X' : `${item.letter} is for…`}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, flexWrap: 'wrap', justifyContent: 'center' }}>
            {(item.examples ?? []).map((example) => (
              <View key={example.name} style={{ width: 76, alignItems: 'center', backgroundColor: '#F7F3EA', borderRadius: 16, paddingVertical: 10 }}>
                {example.art ? <Image accessible accessibilityLabel={example.name} source={example.art} style={{ width: 52, height: 52 }} contentFit="contain" /> : null}
                <Text numberOfLines={2} style={{ ...geist('600'), fontSize: 13, color: parent.color.ink, marginTop: 6, textAlign: 'center' }}>{example.name}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : topicSlug === 'numbers' ? (
        <View style={{ alignItems: 'center', paddingTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
            <Text style={{ ...geist('700'), fontSize: 64, color: '#2E6B3A' }}>{item.count}</Text>
            <Text style={{ ...geist('700'), fontSize: 28, color: parent.color.ink }}>{item.name}</Text>
          </View>
          <View accessible accessibilityLabel={`${item.count} apples`} style={{ marginTop: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 240 }}>
            {Array.from({ length: item.count ?? 0 }, (_, n) => (
              <Image key={n} source={item.art} style={{ width: 36, height: 36 }} contentFit="contain" />
            ))}
          </View>
        </View>
      ) : (
        <View style={{ alignItems: 'center', paddingTop: 18 }}>
          {item.color ? (
            <View accessible accessibilityLabel={item.name} style={{ width: 160, height: 160, borderRadius: 80, backgroundColor: item.color }} />
          ) : item.art ? (
            <Image accessible accessibilityLabel={item.name} source={item.art} style={{ width: 150, height: 150 }} contentFit="contain" />
          ) : null}
          <Text style={{ ...geist('700'), fontSize: 34, color: parent.color.ink, marginTop: 12 }}>{item.name}</Text>
          {item.letter ? (
            <Text style={{ ...geist('500'), fontSize: 16, color: parent.color.ink2, marginTop: 4 }}>
              {item.letter} is for {item.name.toLowerCase()}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
