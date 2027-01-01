import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Quantity } from './quantity';
import { LargeTile } from '@/features/games/components/large-tile';
import type { OrderQuestion } from '@/features/games/lib/game-content';
import { Text } from '@/features/games/components/game-text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';

function StepArt({
  art,
  size,
}: {
  art?: OrderQuestion['choices'][number]['art'];
  size?: number;
}) {
  if (!art) return null;
  const box = size ?? 56;
  return <Image source={art} style={{ width: box, height: box }} contentFit="contain" />;
}

/** Tap 3 or 4 picture steps in order. A right tap fills the next slot. */
export function DayOrderBoard({
  question,
  hintOn,
  paused,
  onWrong,
  onComplete,
}: {
  question: OrderQuestion;
  hintOn: boolean;
  paused: boolean;
  onWrong: () => void;
  onComplete: () => void;
}) {
  const layout = useLayout();
  const [filled, setFilled] = useState<string[]>([]);
  const [wobbleId, setWobbleId] = useState<string | null>(null);
  const [wobbleDir, setWobbleDir] = useState(0);
  const nextId = question.order[filled.length] ?? null;
  const narrow = layout.size === 'compact' || layout.width < 380;
  const slot = narrow ? 58 : 72;
  const slotH = narrow ? 70 : 86;
  const cardW = Math.min(112, Math.floor((layout.width - 58) / 3));

  const tap = (id: string) => {
    if (paused || filled.includes(id) || nextId == null) return;
    if (id !== nextId) {
      setWobbleId(id);
      setWobbleDir(1);
      setTimeout(() => setWobbleDir(-1), 60);
      setTimeout(() => setWobbleDir(1), 120);
      setTimeout(() => {
        setWobbleDir(0);
        setWobbleId(null);
      }, 180);
      onWrong();
      return;
    }
    const next = [...filled, id];
    setFilled(next);
    if (next.length >= question.order.length) onComplete();
  };

  return (
    <View style={{ marginTop: 18, gap: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {question.order.map((id, index) => {
          const choice = question.choices.find((row) => row.id === id);
          const done = filled.includes(id);
          return (
            <View
              key={`slot-${id}`}
              style={{
                width: slot,
                height: slotH,
                borderRadius: 16,
                backgroundColor: done ? '#FFFFFF' : 'rgba(255,253,248,0.92)',
                borderWidth: 2,
                borderColor: done ? '#3E8E5A' : '#C4A574',
                borderStyle: done ? 'solid' : 'dashed',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              {done && choice ? choice.art ? <StepArt art={choice.art} size={(choice.artSize ?? 56) * .6} /> : (
                <>
                  <Text style={{ ...geist('700'), fontSize: 20, color: parent.color.ink }}>{choice.label}</Text>
                  <Quantity value={Number(choice.label)} width={42} />
                </>
              ) : (
                <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>{index + 1}</Text>
              )}
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
        {question.choices.map((choice) => {
          const done = filled.includes(choice.id);
          const highlight = hintOn && choice.id === nextId;
          return (
            <View
              key={choice.id}
              style={{ transform: wobbleId === choice.id ? [{ rotate: `${wobbleDir * 8}deg` }] : [] }}>
              {choice.art ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={choice.label}
                  onPress={() => tap(choice.id)}
                  style={{
                    width: cardW,
                    minHeight: 108,
                    borderRadius: 22,
                    backgroundColor: '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 10,
                    paddingHorizontal: 8,
                    borderWidth: highlight ? 3 : 1,
                    borderColor: highlight ? '#E2A23B' : parent.color.border,
                    opacity: done ? 0.35 : 1,
                    ...shadow('e1'),
                  }}>
                  <StepArt art={choice.art} size={(choice.artSize ?? 56) * Math.min(1, (cardW - 18) / 84)} />
                  <Text numberOfLines={2} style={{ ...geist('700'), fontSize: 16, color: parent.color.ink, marginTop: 6, textAlign: 'center' }}>{choice.label}</Text>
                </Pressable>
              ) : (
                <LargeTile
                  label={choice.label}
                  quantity={Number(choice.label)}
                  highlight={highlight}
                  dim={done}
                  fontSize={44}
                  minSize={68}
                  onPress={() => tap(choice.id)}
                />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
