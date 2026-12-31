import { Pressable, View } from 'react-native';

import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

export type LearnSection = 'lessons' | 'games';

/** Lessons | Games switch at the top of the Learn tab. */
export function LearnSectionSwitch({ value, onChange }: { value: LearnSection; onChange: (next: LearnSection) => void }) {
  return (
    <View
      accessibilityRole="tablist"
      style={{
        marginTop: 8,
        height: 44,
        borderRadius: 999,
        backgroundColor: parent.color.segTrack,
        padding: 4,
        flexDirection: 'row',
        gap: 4,
      }}>
      {(['lessons', 'games'] as const).map((key) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(key)}
            style={{
              flex: 1,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? parent.color.surface : 'transparent',
              ...(on
                ? {
                    shadowColor: '#1B1815',
                    shadowOpacity: 0.08,
                    shadowRadius: 3,
                    shadowOffset: { width: 0, height: 1 },
                    elevation: 1,
                  }
                : null),
            }}>
            <Text style={{ ...geist(on ? '600' : '500'), fontSize: 14.5, letterSpacing: -0.1, color: on ? parent.color.ink : parent.color.ink2 }}>
              {key === 'lessons' ? 'Lessons' : 'Games'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
