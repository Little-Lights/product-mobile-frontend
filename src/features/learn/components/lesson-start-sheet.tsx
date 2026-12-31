import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { gamesFoxArt, gamesStarArt } from '@/features/games/lib/art';
import { lessonArt } from '@/features/learn/lib/lesson-art';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';

export type LessonStartInfo = {
  id: number;
  title: string;
  thumbnailUrl?: string | null;
  minutes?: number | null;
  questionCount?: number | null;
  categoryName?: string;
};

/**
 * Start sheet for a lesson. Play together opens the lesson.
 * Hand to Rick starts the grown-up code and play time steps.
 * There is no Send to iPad option.
 */
export function LessonStartSheet({
  lesson,
  childName,
  onClose,
  onPlayTogether,
  onHandToRick,
}: {
  lesson: LessonStartInfo | null;
  childName: string;
  onClose: () => void;
  onPlayTogether: (lesson: LessonStartInfo) => void;
  onHandToRick: (lesson: LessonStartInfo) => void;
}) {
  const who = childName || 'your child';
  const poster = lesson ? mediaUrl(lesson.thumbnailUrl) : null;
  const still = lesson ? lessonArt(lesson.title, lesson.categoryName ?? '') : null;
  const minutes = lesson?.minutes;
  const questions = lesson?.questionCount ?? 0;
  const detail = [
    minutes ? `${minutes} min video` : 'Video',
    questions === 1 ? '1 question' : questions > 1 ? `${questions} questions` : 'quiz',
  ].join(' + ');

  return (
    <BottomSheet visible={lesson != null} onClose={onClose}>
      {lesson ? (
        <View style={{ paddingBottom: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <View style={{ width: 60, height: 60, borderRadius: 16, overflow: 'hidden', backgroundColor: parent.color.surface2 }}>
              {poster ? (
                <Image source={{ uri: poster }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
              ) : still ? (
                <Image source={still} style={{ width: '100%', height: '100%' }} contentFit="cover" />
              ) : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 11.5, letterSpacing: 0.8, color: '#B84E27' }}>LESSON · VIDEO + QUIZ</Text>
              <Text style={{ ...geist('700'), fontSize: 22, lineHeight: 27, letterSpacing: -0.5, color: parent.color.ink, marginTop: 2 }}>
                {lesson.title}
              </Text>
              <Text style={{ ...geist('400'), fontSize: 13, color: parent.color.ink3, marginTop: 2 }}>{detail}</Text>
            </View>
          </View>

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
              {questions > 0
                ? `${questions} ${questions === 1 ? 'question' : 'questions'} after the video · +1 star each`
                : 'Quiz after the video · +1 star each'}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Hand to ${who}`}
            onPress={() => onHandToRick(lesson)}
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
                Locks the phone to this lesson. Your code unlocks it.
              </Text>
            </View>
            <Icon name="lock-outline" size={16} color={parent.color.ink} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Play together"
            onPress={() => onPlayTogether(lesson)}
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
              opacity: pressed ? 0.88 : 1,
            })}>
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: parent.color.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="play-filled" size={18} color={parent.color.ink2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink }}>Play together</Text>
              <Text style={{ ...geist('400'), fontSize: 12.5, color: parent.color.ink3, marginTop: 2 }}>
                Sit with {who} and watch on this phone
              </Text>
            </View>
            <Icon name="chevron-right" size={16} color={parent.color.ink3} />
          </Pressable>
        </View>
      ) : null}
    </BottomSheet>
  );
}
