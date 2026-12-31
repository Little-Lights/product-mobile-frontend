import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { TraceEngine } from '@/features/games/components/trace-engine';
import { gamesStarArt } from '@/features/games/lib/art';
import { numberStrokes } from '@/features/games/lib/stroke-paths';
import { speak } from '@/shared/speech';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';

const appleArt = require('../../../../assets/images/games/item-apple.png');
const flowerArt = require('../../../../assets/images/games/item-flower.png');
const duckArt = require('../../../../assets/images/games/item-duck.png');
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const OBJECTS = [
  { art: appleArt, label: 'Apple' },
  { art: gamesStarArt, label: 'Star' },
  { art: flowerArt, label: 'Flower' },
  { art: duckArt, label: 'Duck' },
] as const;

export function TraceNumbersBoard({
  value,
  guide,
  hintOn,
  paused,
  objectIndex = 0,
  onComplete,
}: {
  value: number;
  guide: 'full' | 'light' | 'minimal';
  hintOn: boolean;
  paused: boolean;
  objectIndex?: number;
  onComplete: () => void;
}) {
  const [phase, setPhase] = useState<'trace' | 'count'>('trace');
  const [counted, setCounted] = useState(0);
  const label = String(value);
  const object = OBJECTS[objectIndex % OBJECTS.length] ?? OBJECTS[0];

  if (phase === 'count') {
    return (
      <View
        style={{
          alignItems: 'center',
          gap: 10,
          marginTop: 12,
          backgroundColor: 'rgba(255, 252, 244, 0.88)',
          borderRadius: 24,
          borderWidth: 1,
          borderColor: '#E8D7B8',
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}>
        <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>{`Count the ${object.label.toLowerCase()}s.`}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 280 }}>
          {Array.from({ length: value }, (_, i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={object.label}
              onPress={() => {
                if (paused || i !== counted) return;
                const next = counted + 1;
                setCounted(next);
                speak(WORDS[next] ?? String(next), { force: true });
                if (next >= value) onComplete();
              }}
              style={{ alignItems: 'center' }}>
              {i < counted ? <Text style={{ ...geist('700'), fontSize: 12, color: parent.color.ink }}>{i + 1}</Text> : <View style={{ height: 16 }} />}
              <View
                style={{
                  borderRadius: 18,
                  borderWidth: i === counted ? 2 : 0,
                  borderColor: '#E2A23B',
                  borderStyle: 'dashed',
                  padding: 2,
                }}>
                <Image source={object.art} style={{ width: 40, height: 40 }} contentFit="contain" />
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  return (
    <TraceEngine
      strokes={numberStrokes(label)}
      label={label}
      guide={guide}
      hintOn={hintOn}
      paused={paused}
      onComplete={() => {
        speak(`Now count the ${object.label.toLowerCase()}s.`, { force: true });
        setPhase('count');
      }}
    />
  );
}
