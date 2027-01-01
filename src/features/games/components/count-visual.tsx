import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  COUNT_TEACH_MS,
  COUNT_TEACH_PROMPT_MS,
  countCardinalitySpeech,
  countTapTarget,
  numberWord,
  type CountVisual,
} from '@/features/games/lib/count-with-pip-generator';
import type { CountShow } from '@/features/games/lib/count-with-pip-stops';
import { speak } from '@/features/games/lib/game-speech';
import { Text } from '@/features/games/components/game-text';
import { geist, parent } from '@/theme/tokens';

const appleArt = require('../../../../assets/optimized/games/item-apple.webp');
const pipArt = require('../../../../assets/optimized/games/item-fox.webp');
const pandaArt = require('../../../../assets/optimized/games/panda-cheering.webp');
const bunnyArt = require('../../../../assets/optimized/games/item-bunny.webp');
const bearArt = require('../../../../assets/optimized/games/item-bear.webp');

const FRIENDS = [pipArt, pandaArt, bunnyArt, bearArt];

const DICE_SPOTS: Record<number, { x: number; y: number }[]> = {
  1: [{ x: 1, y: 1 }],
  2: [
    { x: 0, y: 0 },
    { x: 2, y: 2 },
  ],
  3: [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
    { x: 2, y: 2 },
  ],
  4: [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 2 },
    { x: 2, y: 2 },
  ],
  5: [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 2 },
    { x: 2, y: 2 },
  ],
  6: [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: 1 },
    { x: 2, y: 1 },
    { x: 0, y: 2 },
    { x: 2, y: 2 },
  ],
};

type CountMode = 'teach' | 'guided' | 'play';

function Dots({ count }: { count: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 220 }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#E25B3A' }} />
      ))}
    </View>
  );
}

function AppleButton({
  index,
  size,
  counted,
  tapEnabled,
  faded,
  ringAll,
  onTap,
}: {
  index: number;
  size: number;
  counted: number;
  tapEnabled: boolean;
  faded?: boolean;
  ringAll?: boolean;
  onTap: (index: number) => void;
}) {
  const done = index < counted;
  const next = tapEnabled && index === counted && !faded;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!tapEnabled || faded}
      accessibilityLabel={`Apple ${index + 1}${done ? ', counted' : next ? ', next' : ''}`}
      onPress={() => {
        if (faded) return;
        onTap(index);
      }}
      style={{
        width: size + 10,
        height: size + 18,
        alignItems: 'center',
        justifyContent: 'flex-end',
        opacity: faded ? 0.35 : 1,
      }}>
      {done ? (
        <View style={{ position: 'absolute', top: 0, backgroundColor: '#F5C66B', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 }}>
          <Text style={{ ...geist('700'), fontSize: 12, color: parent.color.ink }}>{index + 1}</Text>
        </View>
      ) : null}
      <View
        style={{
          borderRadius: size,
          borderWidth: next || faded || ringAll ? 2 : 0,
          borderColor: ringAll ? '#E2A23B' : next ? '#E2A23B' : '#C4922A',
          borderStyle: next || faded ? 'dashed' : 'solid',
          padding: 2,
        }}>
        <Image source={appleArt} style={{ width: size, height: size }} contentFit="contain" />
      </View>
    </Pressable>
  );
}

function TapApples({
  count,
  size = 36,
  tapEnabled,
  counted,
  fadedFrom,
  layout = 'row',
  ringAll,
  onTap,
}: {
  count: number;
  size?: number;
  tapEnabled: boolean;
  counted: number;
  fadedFrom?: number;
  layout?: 'row' | 'dice' | 'scatter';
  ringAll?: boolean;
  onTap: (index: number) => void;
}) {
  if (layout === 'dice' && count >= 1 && count <= 6) {
    const spots = DICE_SPOTS[count] ?? [];
    return (
      <View style={{ width: 132, height: 132, position: 'relative' }}>
        {spots.map((spot, i) => (
          <View key={i} style={{ position: 'absolute', left: spot.x * 42, top: spot.y * 42 }}>
            <AppleButton index={i} size={size} counted={counted} tapEnabled={tapEnabled} ringAll={ringAll} onTap={onTap} />
          </View>
        ))}
      </View>
    );
  }
  const width = layout === 'row' ? Math.min(280, count * (size + 8)) : 240;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: layout === 'scatter' ? 10 : 6, maxWidth: width }}>
      {Array.from({ length: count }, (_, i) => {
        const faded = fadedFrom != null && i >= fadedFrom;
        return (
          <View key={i} style={{ transform: layout === 'scatter' ? [{ translateY: (i % 3) * 4 - 4 }] : undefined }}>
            <AppleButton
              index={i}
              size={size}
              counted={counted}
              tapEnabled={tapEnabled}
              faded={faded}
              ringAll={ringAll}
              onTap={onTap}
            />
          </View>
        );
      })}
    </View>
  );
}

function Group({
  count,
  show,
  tapEnabled,
  counted,
  layout,
  fadedFrom,
  ringAll,
  onTap,
}: {
  count: number;
  show: CountShow;
  tapEnabled: boolean;
  counted: number;
  layout?: 'row' | 'dice' | 'scatter';
  fadedFrom?: number;
  ringAll?: boolean;
  onTap: (index: number) => void;
}) {
  if (show === 'dots' && !tapEnabled) return <Dots count={count} />;
  return (
    <TapApples
      count={count}
      tapEnabled={tapEnabled}
      counted={counted}
      layout={layout}
      fadedFrom={fadedFrom}
      ringAll={ringAll}
      onTap={onTap}
    />
  );
}

function TenFrame({
  count,
  show,
  emptyHint,
  tapEnabled,
  counted,
  offset = 0,
  fadedFrom,
  ringAll,
  onTap,
}: {
  count: number;
  show: CountShow;
  emptyHint?: boolean;
  tapEnabled: boolean;
  counted: number;
  offset?: number;
  fadedFrom?: number;
  ringAll?: boolean;
  onTap: (index: number) => void;
}) {
  return (
    <View
      style={{
        backgroundColor: '#E8C9A0',
        borderRadius: 18,
        padding: 8,
        gap: 6,
        borderWidth: ringAll ? 3 : 0,
        borderColor: '#E2A23B',
      }}>
      {[0, 1].map((row) => (
        <View key={row} style={{ flexDirection: 'row', gap: 6 }}>
          {[0, 1, 2, 3, 4].map((col) => {
            const local = row * 5 + col;
            const index = offset + local;
            const filled = local < count;
            const faded = fadedFrom != null && index >= fadedFrom;
            const next = tapEnabled && filled && !faded && index === counted;
            const done = filled && !faded && index < counted;
            return (
              <Pressable
                key={col}
                accessibilityRole="button"
                disabled={!tapEnabled || !filled || faded}
                accessibilityLabel={filled ? `Apple ${index + 1}${next ? ', next' : ''}` : 'Empty space'}
                onPress={() => {
                  if (!tapEnabled || !filled || faded) return;
                  onTap(index);
                }}
                style={{
                  width: 40,
                  height: 44,
                  borderRadius: 10,
                  backgroundColor: filled ? '#F6E2C4' : 'transparent',
                  borderWidth: filled ? (next || faded ? 2 : 0) : 2,
                  borderColor: next || faded || emptyHint ? '#E8B84A' : '#D7B48A',
                  borderStyle: filled && !next && !faded ? 'solid' : 'dashed',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: faded ? 0.35 : 1,
                }}>
                {done ? (
                  <Text style={{ ...geist('700'), fontSize: 11, color: parent.color.ink, position: 'absolute', top: 1 }}>{index + 1}</Text>
                ) : null}
                {filled ? <Image source={appleArt} style={{ width: 28, height: 28, opacity: show === 'dots' ? 0.95 : 1 }} contentFit="contain" /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function DoubleTen({
  count,
  tapEnabled,
  counted,
  fadedFrom,
  ringAll,
  onTap,
}: {
  count: number;
  tapEnabled: boolean;
  counted: number;
  fadedFrom?: number;
  ringAll?: boolean;
  onTap: (index: number) => void;
}) {
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <TenFrame count={Math.min(10, count)} show="apples" tapEnabled={tapEnabled} counted={counted} fadedFrom={fadedFrom} ringAll={ringAll} onTap={onTap} />
        {count > 10 ? (
          <TenFrame count={count - 10} show="apples" tapEnabled={tapEnabled} counted={counted} offset={10} fadedFrom={fadedFrom} ringAll={ringAll} onTap={onTap} />
        ) : (
          <TenFrame count={0} show="apples" tapEnabled={false} counted={counted} onTap={onTap} />
        )}
      </View>
      {fadedFrom != null && fadedFrom < count ? (
        <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink2 }}>{`${count - fadedFrom} apples go away`}</Text>
      ) : null}
    </View>
  );
}

function NumberLine({
  line,
  counted,
  tapEnabled,
  onTap,
}: {
  line: (number | null)[];
  counted: number;
  tapEnabled: boolean;
  onTap: (index: number) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
      {line.map((n, index) => {
        const tapIndex = n == null ? -1 : line.slice(0, index).filter((value) => value != null).length;
        const done = n != null && tapIndex < counted;
        const next = tapEnabled && n != null && tapIndex === counted;
        return (
          <Pressable
            key={`${n ?? 'gap'}-${index}`}
            accessibilityRole="button"
            accessibilityLabel={n == null ? 'Missing number' : `Stone ${n}`}
            onPress={() => {
              if (n == null) return;
              onTap(tapIndex);
            }}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: n == null ? '#F6E7C8' : '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: n == null || next || done ? 2 : 1,
              borderColor: n == null || next ? '#E2A23B' : parent.color.border,
              borderStyle: n == null || next ? 'dashed' : 'solid',
            }}>
            {done ? (
              <View style={{ position: 'absolute', top: -8, backgroundColor: '#F5C66B', borderRadius: 8, paddingHorizontal: 4 }}>
                <Text style={{ ...geist('700'), fontSize: 10, color: parent.color.ink }}>{tapIndex + 1}</Text>
              </View>
            ) : null}
            <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{n == null ? '?' : n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Basket({
  count,
  show,
  counted,
  offset,
  tapEnabled,
  ringAll,
  onTap,
}: {
  count: number;
  show: CountShow;
  counted: number;
  offset: number;
  tapEnabled: boolean;
  ringAll?: boolean;
  onTap: (index: number) => void;
}) {
  return (
    <View
      style={{
        width: 132,
        maxWidth: '100%',
        minHeight: 112,
        borderRadius: 22,
        backgroundColor: '#FFF8EC',
        borderWidth: ringAll ? 3 : 1,
        borderColor: ringAll ? '#E2A23B' : parent.color.border,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 8,
      }}>
      <View pointerEvents={tapEnabled ? 'auto' : 'none'}>
      <Group
        count={count}
        show={show}
        tapEnabled={tapEnabled}
        counted={Math.max(0, counted - offset)}
        onTap={(index) => onTap(offset + index)}
      />
      </View>
    </View>
  );
}

export function CountVisualView({
  visual,
  hintOn,
  answerId,
  mode = 'play',
  paused = false,
  onPick,
  onCountComplete,
  onTeachReady,
}: {
  visual: CountVisual;
  hintOn?: boolean;
  answerId?: string;
  mode?: CountMode;
  paused?: boolean;
  onPick?: (id: string) => void;
  onCountComplete?: () => void;
  onTeachReady?: () => void;
}) {
  const tapTarget = mode === 'teach' && visual.kind === 'quick' ? visual.count : countTapTarget(visual);
  const [counted, setCounted] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [replay, setReplay] = useState(0);
  const [teachDone, setTeachDone] = useState(false);
  const hideAfterMs = visual.kind === 'quick' ? visual.hideAfterMs : 0;
  const tapEnabled = !paused && (mode === 'play' || mode === 'guided');
  const ringAll = (mode === 'teach' && teachDone) || (mode === 'guided' && counted >= tapTarget && tapTarget > 0);
  const countCompleteRef = useRef(onCountComplete);
  const teachReadyRef = useRef(onTeachReady);

  useEffect(() => {
    countCompleteRef.current = onCountComplete;
    teachReadyRef.current = onTeachReady;
  }, [onCountComplete, onTeachReady]);

  useEffect(() => {
    if (!hideAfterMs || paused || mode === 'teach') return;
    const t = setTimeout(() => {
      setHidden(true);
      countCompleteRef.current?.();
    }, hideAfterMs);
    return () => clearTimeout(t);
  }, [hideAfterMs, visual, replay, paused, mode]);

  useEffect(() => {
    if (mode !== 'teach' || paused) return;
    const firstBeat = counted === 0 ? COUNT_TEACH_PROMPT_MS : COUNT_TEACH_MS;
    if (tapTarget <= 0) {
      const t = setTimeout(() => {
        setTeachDone(true);
        speak(countCardinalitySpeech(visual, answerId ?? ''));
        teachReadyRef.current?.();
      }, COUNT_TEACH_PROMPT_MS);
      return () => clearTimeout(t);
    }
    if (counted >= tapTarget) {
      const t = setTimeout(() => {
        setTeachDone(true);
        speak(countCardinalitySpeech(visual, answerId ?? ''));
        teachReadyRef.current?.();
      }, COUNT_TEACH_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      const next = counted + 1;
      setCounted(next);
      speak(numberWord(next));
    }, firstBeat);
    return () => clearTimeout(t);
  }, [mode, paused, visual, hidden, counted, tapTarget, answerId]);

  const handleTap = (index: number) => {
    if (!tapEnabled || index !== counted) return;
    const nextCount = counted + 1;
    setCounted(nextCount);
    speak(numberWord(nextCount));
    if (nextCount >= tapTarget && tapTarget > 0) onCountComplete?.();
  };

  if (visual.kind === 'quick' && mode === 'teach') {
    return (
      <Group
        count={visual.count}
        show={visual.show}
        tapEnabled={false}
        counted={counted}
        layout={visual.layout === 'scatter' ? 'scatter' : 'dice'}
        ringAll={ringAll}
        onTap={handleTap}
      />
    );
  }
  if (visual.kind === 'quick') {
    if (hidden) {
      return (
        <View style={{ minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink2 }}>
            {mode === 'teach' && !teachDone ? 'Pip is counting.' : 'Now you count.'}
          </Text>
          {mode !== 'teach' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Show again"
              onPress={() => {
                setHidden(false);
                setReplay((value) => value + 1);
              }}
              style={{ backgroundColor: '#FFF3D1', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 }}>
              <Text style={{ ...geist('700'), fontSize: 14, color: '#6B4A12' }}>Show again</Text>
            </Pressable>
          ) : null}
        </View>
      );
    }
    if (visual.layout === 'ten_frame') {
      return <TenFrame count={visual.count} show={visual.show} tapEnabled={false} counted={counted} onTap={handleTap} />;
    }
    return (
      <Group
        count={visual.count}
        show={visual.show}
        tapEnabled={false}
        counted={counted}
        layout={visual.layout === 'scatter' ? 'scatter' : 'dice'}
        onTap={handleTap}
      />
    );
  }
  if (visual.kind === 'group') {
    return (
      <Group
        count={visual.count}
        show={visual.show}
        tapEnabled={tapEnabled}
        counted={counted}
        layout={visual.layout}
        ringAll={ringAll}
        onTap={handleTap}
      />
    );
  }
  if (visual.kind === 'ten_frame') {
    return (
      <TenFrame
        count={visual.count}
        show={visual.show}
        emptyHint={visual.emptyHint}
        tapEnabled={tapEnabled}
        counted={counted}
        ringAll={ringAll}
        onTap={handleTap}
      />
    );
  }
  if (visual.kind === 'double_ten') {
    return <DoubleTen count={visual.count} tapEnabled={tapEnabled} counted={counted} ringAll={ringAll} onTap={handleTap} />;
  }
  if (visual.kind === 'number_line') {
    return <NumberLine line={visual.line} counted={counted} tapEnabled={tapEnabled} onTap={handleTap} />;
  }
  if (visual.kind === 'order') {
    return <NumberLine line={visual.stones} counted={counted} tapEnabled={tapEnabled} onTap={handleTap} />;
  }
  if (visual.kind === 'baskets') {
    return (
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
        {(['left', 'right'] as const).map((side) => {
          const highlight = hintOn && answerId === side;
          return (
            <Pressable
              key={side}
              accessibilityRole="button"
              accessibilityLabel={`${side} basket with ${side === 'left' ? visual.left : visual.right} apples`}
              onPress={() => {
                if (mode === 'teach') return;
                if (mode === 'guided' && counted < tapTarget) return;
                onPick?.(side);
              }}
              style={{
                borderRadius: 22,
                borderWidth: highlight ? 3 : 0,
                borderColor: '#E2A23B',
              }}>
              <Basket
                count={side === 'left' ? visual.left : visual.right}
                show={visual.show}
                counted={counted}
                offset={side === 'left' ? 0 : visual.left}
                tapEnabled={mode === 'guided' && counted < tapTarget}
                ringAll={ringAll}
                onTap={handleTap}
              />
            </Pressable>
          );
        })}
      </View>
    );
  }
  if (visual.kind === 'add') {
    return (
      <View style={{ alignItems: 'center', gap: 10 }}>
        {visual.tenFrame ? (
          <TenFrame count={visual.a + visual.b} show={visual.show} tapEnabled={tapEnabled} counted={counted} ringAll={ringAll} onTap={handleTap} />
        ) : (
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Group
              count={visual.a}
              show={visual.show}
              tapEnabled={tapEnabled}
              counted={counted}
              ringAll={ringAll}
              onTap={handleTap}
            />
            <Text style={{ ...geist('700'), fontSize: 28, color: parent.color.ink, alignSelf: 'center' }}>+</Text>
            <Group
              count={visual.b}
              show={visual.show}
              tapEnabled={tapEnabled}
              counted={Math.max(0, counted - visual.a)}
              ringAll={ringAll}
              onTap={(index) => handleTap(visual.a + index)}
            />
          </View>
        )}
        <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>{`${visual.a} + ${visual.b} = ?`}</Text>
      </View>
    );
  }
  if (visual.kind === 'subtract') {
    return (
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Group
          count={visual.a}
          show={visual.show}
          tapEnabled={tapEnabled}
          counted={counted}
          fadedFrom={visual.a - visual.b}
          ringAll={ringAll}
          onTap={handleTap}
        />
        <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>{`${visual.a} − ${visual.b} = ?`}</Text>
      </View>
    );
  }
  if (visual.kind === 'missing') {
    return (
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          <Group count={visual.a} show={visual.show} tapEnabled={tapEnabled} counted={counted} ringAll={ringAll} onTap={handleTap} />
          {Array.from({ length: visual.total - visual.a }, (_, i) => (
            <View
              key={`miss-${i}`}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                borderWidth: 2,
                borderColor: '#E2A23B',
                borderStyle: 'dashed',
              }}
            />
          ))}
        </View>
        <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>{`${visual.a} + ? = ${visual.total}`}</Text>
      </View>
    );
  }
  if (visual.kind === 'add_sub_20') {
    const shown = visual.op === 'add' ? visual.a + visual.b : visual.a;
    return (
      <View style={{ alignItems: 'center', gap: 10 }}>
        <DoubleTen
          count={shown}
          tapEnabled={tapEnabled}
          counted={counted}
          fadedFrom={visual.op === 'sub' ? visual.a - visual.b : undefined}
          ringAll={ringAll}
          onTap={handleTap}
        />
        <Text style={{ ...geist('700'), fontSize: 22, color: parent.color.ink }}>
          {visual.op === 'add' ? `${visual.a} + ${visual.b} = ?` : `${visual.a} − ${visual.b} = ?`}
        </Text>
      </View>
    );
  }
  if (visual.kind === 'share') {
    return (
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Group count={visual.total} show={visual.show} tapEnabled={tapEnabled} counted={counted} ringAll={ringAll} onTap={handleTap} />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          {Array.from({ length: visual.friends }, (_, i) => (
            <View
              key={i}
              style={{
                width: 72,
                height: 78,
                borderRadius: 18,
                backgroundColor: '#FFF8EC',
                borderWidth: 1,
                borderColor: parent.color.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Image accessible accessibilityLabel={`Friend ${i + 1}`} source={FRIENDS[i % FRIENDS.length]} style={{ width: 36, height: 36 }} contentFit="contain" />
              <Text style={{ ...geist('700'), fontSize: 20, color: '#C4922A' }}>?</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }
  return (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 24, paddingHorizontal: 28, paddingVertical: 22 }}>
      <Text style={{ ...geist('700'), fontSize: 36, color: parent.color.ink }}>{visual.text}</Text>
    </View>
  );
}
