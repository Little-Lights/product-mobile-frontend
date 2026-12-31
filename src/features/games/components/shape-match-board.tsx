import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ShapeGlyph } from '@/features/games/components/shape-glyph';
import type { ShapeQuestion } from '@/features/games/lib/game-content';
import { parent, shadow } from '@/theme/tokens';

export function ShapeMatchBoard({
  question,
  hintOn,
  paused,
  locked,
  onMiss,
  onFoundAll,
}: {
  question: ShapeQuestion;
  hintOn: boolean;
  paused: boolean;
  locked: boolean;
  onMiss: () => void;
  onFoundAll: () => void;
}) {
  const [found, setFound] = useState<string[]>([]);
  const matches = question.targets.filter((row) => row.match);
  const nextHint = matches.find((row) => !found.includes(row.id));

  const tap = (id: string, match: boolean) => {
    if (paused || locked) return;
    if (found.includes(id)) return;
    if (!match) {
      onMiss();
      return;
    }
    const next = [...found, id];
    setFound(next);
    if (next.length >= matches.length) onFoundAll();
  };

  return (
    <View style={{ marginTop: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 10 }}>
        {matches.map((row, i) => (
          <View
            key={row.id}
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: i < found.length ? '#3E8E5A' : 'transparent',
              borderWidth: 1.5,
              borderColor: '#3E8E5A',
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14 }}>
        {question.targets.map((target) => {
          const isFound = found.includes(target.id);
          const highlight = isFound || (hintOn && nextHint?.id === target.id);
          return (
            <Pressable
              key={target.id}
              accessibilityRole="button"
              accessibilityLabel={target.label}
              onPress={() => tap(target.id, target.match)}
              style={{
                width: 96,
                height: 96,
                borderRadius: 48,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255,255,255,0.55)',
                borderWidth: highlight ? 3 : 1,
                borderColor: highlight ? '#3E8E5A' : parent.color.border,
                ...shadow('e1'),
              }}>
              <ShapeGlyph kind={target.shape} size={72} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
