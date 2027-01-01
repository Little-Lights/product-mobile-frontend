import { Image, ImageBackground } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { PICTURE_TOPIC_ART, PICTURE_TOPICS } from '@/features/games/lib/picture-world';
import { topicBackground } from '@/features/games/lib/topic-bg';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

type Mode = 'learn' | 'play';

/** Picture World topic picker: Learn | Play, then one of the 9 picture topics. */
export function PicturePickerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const [mode, setMode] = useState<Mode>('learn');
  const gap = 12;
  const width = layout.device === 'tablet' ? Math.min(600, layout.width - layout.pad * 2) : layout.width - layout.pad * 2;
  const card = Math.floor((width - gap * 2) / 3);

  const openTopic = (slug: string) => {
    if (mode === 'learn') {
      router.push({ pathname: '/learn/picture/[slug]', params: { slug } } as unknown as Href);
      return;
    }
    router.push({ pathname: '/learn/play/[slug]', params: { slug } } as unknown as Href);
  };

  return (
    <ImageBackground source={topicBackground('picture-world')} style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }} contentFit="cover">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Games"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/learn' as Href))}
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Icon name="home" size={22} color={parent.color.ink} />
        </Pressable>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 18, height: 42, alignItems: 'center', justifyContent: 'center', ...shadow('e1') }}>
          <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Picture World</Text>
        </View>
        <View style={{ width: 48 }} />
      </View>

      <View
        style={{
          marginTop: 18,
          marginHorizontal: 28,
          height: 48,
          borderRadius: 24,
          backgroundColor: '#FFFFFF',
          flexDirection: 'row',
          padding: 4,
          ...shadow('e1'),
        }}>
        {(['learn', 'play'] as const).map((value) => {
          const selected = mode === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityLabel={value === 'learn' ? 'Learn' : 'Play'}
              accessibilityState={{ selected }}
              onPress={() => setMode(value)}
              style={{
                flex: 1,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: selected ? '#E9854A' : 'transparent',
              }}>
              <Text style={{ ...geist('700'), fontSize: 16, color: selected ? '#FFFFFF' : parent.color.ink2 }}>
                {value === 'learn' ? 'Learn' : 'Play'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap, paddingHorizontal: layout.pad, paddingTop: 18, justifyContent: 'center' }}>
        {PICTURE_TOPICS.map((topic) => (
          <Pressable
            key={topic.slug}
            accessibilityRole="button"
            accessibilityLabel={`${mode === 'learn' ? 'Learn' : 'Play'} ${topic.name}`}
            onPress={() => openTopic(topic.slug)}
            style={({ pressed }) => ({
              width: card,
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              paddingTop: 12,
              paddingBottom: 10,
              alignItems: 'center',
              opacity: pressed ? 0.88 : 1,
              ...shadow('e1'),
            })}>
            <Image source={PICTURE_TOPIC_ART[topic.slug]} style={{ width: 64, height: 64 }} contentFit="contain" />
            <Text style={{ textAlign: 'center', marginTop: 8, ...geist('700'), fontSize: 13, color: parent.color.ink }}>
              {topic.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </ImageBackground>
  );
}
