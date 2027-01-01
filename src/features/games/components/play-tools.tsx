import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';

const themes = { animals: '🐻', trains: '🚂', dinosaurs: '🦕' };
export type Interest = keyof typeof themes;
const paper = { backgroundColor: '#FFFDF8', borderRadius: 20, ...shadow('e1') };
const caption = { ...geist('700'), fontSize: 15, color: parent.color.ink };

export function ThemePicker({ value, onChange }: { value: Interest; onChange: (theme: Interest) => void }) {
  return (
    <View style={{ flexDirection: 'row', marginTop: 12, gap: 8 }}>
      {(Object.keys(themes) as Interest[]).map(theme => (
        <Pressable key={theme} accessibilityRole="radio" accessibilityLabel={theme}
          accessibilityState={{ checked: value === theme }} onPress={() => onChange(theme)}
          style={{ flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 16, borderWidth: 2,
            borderColor: value === theme ? '#337456' : '#EDE4D4', backgroundColor: value === theme ? '#E3F4EB' : '#fff' }}>
          <Text style={{ fontSize: 26 }}>{themes[theme]}</Text>
          <Text style={{ ...caption, fontSize: 12, textTransform: 'capitalize' }}>{theme}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Trail({ interest, level, total, done, teach }: {
  interest: Interest; level: number; total: number; done: number; teach: boolean;
}) {
  const first = teach ? 'Watch' : 'Play';
  const then = teach ? 'Play' : 'Finish';
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Level ${level}. First ${first}, then ${then}.`}
      accessibilityValue={{ min: 0, max: total, now: done }}
      style={{ ...paper, marginTop: 10, paddingHorizontal: 14, paddingVertical: 9, gap: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={{ ...caption, color: '#24624C', flex: 1 }}>Level {level}</Text>
        <Text style={{ ...caption, fontSize: 13 }}>First  {teach ? '👀' : themes[interest]} {first}  →  Then  {teach ? themes[interest] : '🏁'} {then}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 7, borderRadius: 7,
            backgroundColor: i < done ? '#39805D' : i === done ? '#EBAA37' : '#E9E4DA' }} />
        ))}
      </View>
    </View>
  );
}

export function PlayTools({ interest, message, onBreak, onHint }: {
  interest: Interest; message: string; onBreak: () => void; onHint: () => void;
}) {
  return (
    <View style={{ gap: 6, alignItems: 'center' }}>
      {message ? <Text accessibilityLiveRegion="polite" style={{ ...caption, ...paper, paddingVertical: 6, paddingHorizontal: 14, textAlign: 'center' }}>{message}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Show a hint" onPress={onHint}
          style={{ ...paper, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 54, gap: 6 }}>
          <Image source={require('../../../../assets/optimized/games/panda-pointing.webp')} style={{ width: 40, height: 46 }} contentFit="contain" />
          <Text style={caption}>Hint</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Take a movement break" onPress={onBreak}
          style={{ ...paper, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 54, gap: 6 }}>
          <Text style={{ fontSize: 24 }}>{themes[interest]}</Text>
          <Text style={caption}>Break</Text>
        </Pressable>
      </View>
    </View>
  );
}
