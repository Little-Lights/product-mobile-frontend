import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Path } from 'react-native-svg';

import type { GameQuestion, SkillStep } from '@/api/schemas';
import { ChildOnly, KidButton, KidLock, KidTextButton, OfflineLine, kidAcc, kidInk } from '@/features/child-mode/components/kit';
import { speak } from '@/features/child-mode/lib/speech';
import { sprite } from '@/features/child-mode/lib/sprites';
import { assignOptionArt, localArtFor, questionArt } from '@/features/learn/lib/quiz-picture';
import { Text } from '@/theme/text';
import { fontFamily } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';

const think = require('../../../../assets/images/kid/games/think.jpg') as ImageSource;
const point = require('../../../../assets/images/kid/games/point.jpg') as ImageSource;

const wordArt: Record<string, ImageSource> = {
  hat: require('../../../../assets/images/kid/games/hat.png') as ImageSource,
  boot: require('../../../../assets/images/kid/games/boots.png') as ImageSource,
  boots: require('../../../../assets/images/kid/games/boots.png') as ImageSource,
  sock: require('../../../../assets/images/kid/games/sock.png') as ImageSource,
  socks: require('../../../../assets/images/kid/games/sock.png') as ImageSource,
  shirt: require('../../../../assets/images/kid/games/tshirt.png') as ImageSource,
  tshirt: require('../../../../assets/images/kid/games/tshirt.png') as ImageSource,
  't-shirt': require('../../../../assets/images/kid/games/tshirt.png') as ImageSource,
};

function useFramePx() {
  const layout = useLayout();
  const fit = Math.min(layout.width / 390, layout.height / 844);
  return (value: number) => Math.round(value * Math.min(layout.device === 'tablet' ? 1.15 : 1.05, Math.max(0.78, fit)));
}

function artFor(label: string) {
  return wordArt[label.trim().toLowerCase()] ?? localArtFor(label);
}

function remotePicture(path: string | null | undefined): ImageSource | null {
  const uri = mediaUrl(path);
  return uri ? { uri } : null;
}

export function spellTarget(text: string) {
  const match = text.trim().match(/^spell\s+(.+)$/i);
  return match?.[1]?.trim() ?? '';
}

export function traceLetter(text: string) {
  const match = text.trim().match(/^([A-Za-z])\b/);
  return match?.[1]?.toUpperCase() ?? '';
}

export function traceWord(text: string) {
  const match = text.trim().match(/\bis for\s+(.+)$/i);
  return match?.[1]?.trim() ?? '';
}

function GameFrame({
  scene,
  online,
  right,
  children,
}: {
  scene: 'think' | 'point' | 'done';
  online: boolean;
  right?: ReactNode;
  children: ReactNode;
}) {
  const layout = useLayout();
  const px = useFramePx();
  return (
    <ChildOnly>
        <View style={{ flex: 1, backgroundColor: scene === 'done' ? '#F6C98A' : '#E7F3C9' }}>
          {scene === 'done' ? (
            <LinearGradient
              colors={['#F8D7A2', '#F3B56A', '#E7C07A', '#8FBF6A']}
              locations={[0, 0.42, 0.72, 1]}
              style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
            />
          ) : (
            <Image
              source={scene === 'think' ? think : point}
              style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
              contentFit="cover"
            />
          )}
          <View style={{ position: 'absolute', top: layout.insets.top + 8, left: 16, zIndex: 5 }}>
            <KidLock />
          </View>
          {right ? <View style={{ position: 'absolute', top: layout.insets.top + 8, right: 16, zIndex: 5 }}>{right}</View> : null}
          <View
            style={{
              flex: 1,
              width: '100%',
              maxWidth: layout.device === 'tablet' ? 520 : undefined,
              alignSelf: 'center',
              paddingTop: layout.insets.top + px(78),
              paddingBottom: Math.max(layout.insets.bottom, 12),
              paddingHorizontal: px(18),
            }}>
            {online ? null : <OfflineLine />}
            {children}
          </View>
        </View>
    </ChildOnly>
  );
}

function Speaker({ size }: { size: number }) {
  return (
    <View
      style={{
        width: size + 18,
        height: size + 18,
        borderRadius: (size + 18) / 2,
        backgroundColor: kidAcc,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M3 9.5h4l5-4.5v14l-5-4.5H3z" fill="#fff" />
        <Path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#fff" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

function Bubble({ say, children }: { say: string; children: ReactNode }) {
  const px = useFramePx();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Read aloud"
      onPress={() => void speak(say)}
      style={{
        backgroundColor: '#FFFDF8',
        borderRadius: px(26),
        paddingHorizontal: px(16),
        paddingTop: px(14),
        paddingBottom: px(12),
        boxShadow: '0px 12px 28px -18px rgba(70,50,30,0.35)',
      }}>
      {children}
      <View style={{ alignItems: 'flex-end', marginTop: px(8) }}>
        <Speaker size={px(22)} />
      </View>
    </Pressable>
  );
}

function PromptLine({ text, accent }: { text: string; accent?: string }) {
  const px = useFramePx();
  const style = { fontFamily: fontFamily.nunito, fontWeight: '800' as const, fontSize: px(25), lineHeight: px(30), color: kidInk };
  if (!accent || !text.toLowerCase().includes(accent.toLowerCase())) {
    return <Text style={style}>{text}</Text>;
  }
  const at = text.toLowerCase().indexOf(accent.toLowerCase());
  return (
    <Text style={style}>
      {text.slice(0, at)}
      <Text style={{ color: '#E2572F' }}>{text.slice(at, at + accent.length)}</Text>
      {text.slice(at + accent.length)}
    </Text>
  );
}

export function PictureGuess({
  question,
  steps = [],
  glowOption,
  online,
  onPick,
}: {
  question: GameQuestion;
  steps?: SkillStep[];
  glowOption: number | null;
  online: boolean;
  onPick: (optionId: number) => void;
}) {
  const px = useFramePx();
  const prompt = question.text?.trim() || 'What is hiding?';
  const [open, setOpen] = useState<boolean[]>(() => Array.from({ length: 6 }, () => false));
  const options = question.options ?? [];
  const hidden = questionArt(question, steps);
  const optionArt = assignOptionArt(options, steps);
  const tile = (index: number) =>
    open[index] ? (
      <View key={index} style={{ width: '31%', height: '46%' }} />
    ) : (
      <Pressable
        key={index}
        accessibilityRole="button"
        accessibilityLabel="Peek"
        onPress={() => setOpen((current) => current.map((value, i) => (i === index ? true : value)))}
        style={{
          width: '31%',
          height: '46%',
          borderRadius: px(18),
          backgroundColor: '#FF9B78',
          boxShadow: 'inset 0px -4px 0px rgba(200,90,50,0.35)',
        }}
      />
    );

  return (
    <GameFrame scene="think" online={online}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ width: px(148) }} />
        <View style={{ flex: 1 }}>
          <Bubble say={prompt}>
            <PromptLine text={prompt} />
          </Bubble>
        </View>
      </View>
      <View style={{ flex: 1, minHeight: px(12) }} />
      <View
        style={{
          height: px(180),
          borderRadius: px(30),
          overflow: 'hidden',
          backgroundColor: '#FFF4E2',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {hidden ? <Image source={hidden} style={{ width: '70%', height: '88%' }} contentFit="contain" /> : null}
        <View
          style={{
            position: 'absolute',
            left: px(8),
            right: px(8),
            top: px(8),
            bottom: px(8),
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignContent: 'space-between',
          }}>
          {open.map((_, index) => tile(index))}
        </View>
      </View>
      <Text
        style={{
          marginTop: px(8),
          textAlign: 'center',
          fontFamily: fontFamily.nunito,
          fontWeight: '800',
          fontSize: px(14),
          color: '#7A5A3E',
        }}>
        Tap the orange squares to peek
      </Text>
      <View style={{ flexDirection: 'row', gap: px(10), marginTop: px(10), justifyContent: 'center' }}>
        {options.map((option) => {
          const art = optionArt.get(option.id) ?? artFor(option.text);
          const glow = glowOption === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={option.text}
              onPress={() => onPick(option.id)}
              style={{
                flex: 1,
                maxWidth: px(120),
                height: px(150),
                borderRadius: px(28),
                backgroundColor: '#FFFDF8',
                borderWidth: glow ? 2.5 : 0,
                borderColor: kidAcc,
                alignItems: 'center',
                justifyContent: 'center',
                gap: px(4),
                boxShadow: '0px 10px 18px -12px rgba(70,50,30,0.35)',
              }}>
              {art ? (
                <Image source={art} style={{ width: px(86), height: px(86) }} contentFit="contain" recyclingKey={`guess-${option.id}`} />
              ) : (
                <View
                  style={{
                    width: px(86),
                    height: px(86),
                    borderRadius: px(20),
                    backgroundColor: '#FFF4E2',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: px(6),
                  }}>
                  <Text
                    style={{
                      fontFamily: fontFamily.nunito,
                      fontWeight: '800',
                      fontSize: px(16),
                      color: kidInk,
                      textAlign: 'center',
                    }}>
                    {option.text}
                  </Text>
                </View>
              )}
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(22), color: kidInk }}>{option.text}</Text>
            </Pressable>
          );
        })}
      </View>
    </GameFrame>
  );
}

export function SpellingBoard({
  question,
  online,
  onSubmit,
}: {
  question: GameQuestion;
  online: boolean;
  onSubmit: (text: string) => void;
}) {
  const px = useFramePx();
  const prompt = question.text?.trim() || 'Spell it';
  const word = spellTarget(prompt);
  const bank = question.letters ?? [];
  const slots = Math.max(1, Math.min(8, word.length || bank.length || 4));
  const [picked, setPicked] = useState<number[]>([]);
  const typed = picked.map((index) => bank[index] ?? '').join('');

  function tap(index: number) {
    if (picked.includes(index) || picked.length >= slots) return;
    const next = [...picked, index];
    setPicked(next);
    if (next.length >= slots) onSubmit(next.map((item) => bank[item] ?? '').join(''));
  }

  return (
    <GameFrame scene="think" online={online}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ width: px(148) }} />
        <View style={{ flex: 1 }}>
          <Bubble say={prompt}>
            <PromptLine text={prompt} accent={word || undefined} />
          </Bubble>
        </View>
      </View>
      <View style={{ flex: 1, minHeight: px(16) }} />
      <View style={{ flexDirection: 'row', gap: px(10), marginTop: px(12) }}>
        {Array.from({ length: slots }, (_, index) => {
          const letter = typed[index] ?? '';
          const filled = Boolean(letter);
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={filled && index === typed.length - 1 ? 'Remove last letter' : 'Letter box'}
              onPress={() => {
                if (index === typed.length - 1) setPicked((current) => current.slice(0, -1));
              }}
              style={{
                flex: 1,
                height: px(96),
                borderRadius: px(24),
                backgroundColor: filled ? '#FFFDF8' : 'rgba(255,253,248,0.55)',
                borderWidth: filled ? 0 : 3,
                borderStyle: filled ? 'solid' : 'dashed',
                borderColor: 'rgba(255,255,255,0.9)',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: filled ? '0px 5px 0px #E6D6BD' : 'inset 0px 4px 0px rgba(180,150,110,0.35)',
              }}>
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(48), color: kidInk }}>{letter}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: px(16), marginTop: px(16), justifyContent: 'center' }}>
        {bank.map((letter, index) =>
          picked.includes(index) ? null : (
            <Pressable
              key={`${letter}-${index}`}
              accessibilityRole="button"
              accessibilityLabel={letter}
              onPress={() => tap(index)}
              style={{
                flex: 1,
                maxWidth: px(110),
                height: px(110),
                borderRadius: px(28),
                backgroundColor: '#FF7452',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0px 7px 0px #D9573A',
              }}>
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(52), color: '#FFFFFF' }}>{letter}</Text>
            </Pressable>
          ),
        )}
      </View>
    </GameFrame>
  );
}

const S_GUIDE = 'M232 92 C214 46 96 44 92 110 C88 170 238 168 242 238 C246 312 108 322 80 262';

export function TraceCanvas({
  question,
  online,
  onDone,
}: {
  question: GameQuestion;
  online: boolean;
  onDone: (text: string) => void;
}) {
  const px = useFramePx();
  const prompt = question.text?.trim() || 'Trace it';
  const letter = traceLetter(prompt);
  const word = traceWord(prompt);
  const picture = remotePicture(question.image_url) ?? artFor(word);
  const [strokes, setStrokes] = useState<string[]>([]);
  const gesture = Gesture.Pan()
    .runOnJS(true)
    .onBegin((event) => {
      setStrokes((list) => [...list, `M ${event.x} ${event.y}`]);
    })
    .onUpdate((event) => {
      setStrokes((list) => {
        if (list.length === 0) return [`M ${event.x} ${event.y}`];
        const next = list.slice();
        next[next.length - 1] = `${next[next.length - 1]} L ${event.x} ${event.y}`;
        return next;
      });
    });

  return (
    <GameFrame scene="point" online={online}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ width: px(130) }} />
        <View style={{ flex: 1 }}>
          <Bubble say={prompt}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: px(10) }}>
              {picture ? <Image source={picture} style={{ width: px(58), height: px(58) }} contentFit="contain" /> : null}
              <View style={{ flex: 1 }}>
                <PromptLine text={prompt} accent={letter || undefined} />
              </View>
            </View>
          </Bubble>
        </View>
      </View>
      <View style={{ flex: 1, justifyContent: 'center', marginTop: px(12) }}>
        <GestureDetector gesture={gesture}>
          <View
            style={{
              height: px(320),
              borderRadius: px(34),
              backgroundColor: '#FFFDF8',
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {letter === 'S' ? (
              <Svg width="100%" height="100%" viewBox="0 -10 330 360">
                <Path d={S_GUIDE} stroke="#F2E7D6" strokeWidth={70} fill="none" strokeLinecap="round" />
                <Path d={S_GUIDE} stroke="#FFC75A" strokeWidth={44} fill="none" strokeLinecap="round" />
                <Path d={S_GUIDE} stroke="#FFE7A6" strokeWidth={12} fill="none" strokeLinecap="round" />
                {strokes.length > 0 ? (
                  <>
                    <Circle cx={80} cy={262} r={24} fill="#5DB38A" />
                    <Path d="M69 263l8 8 14-15" stroke="#fff" strokeWidth={4.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </>
                ) : null}
              </Svg>
            ) : (
              <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(180), color: '#FFC75A' }}>{letter}</Text>
            )}
            <Svg style={{ position: 'absolute', left: 0, top: 0 }} width="100%" height="100%">
              {strokes.map((d, index) => (
                <Path key={index} d={d} stroke="#E8A317" strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              ))}
            </Svg>
          </View>
        </GestureDetector>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="I'm done"
        onPress={() => onDone(letter || word || 'completed')}
        style={{
          marginTop: px(14),
          height: px(80),
          borderRadius: px(40),
          backgroundColor: kidAcc,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: px(10),
          boxShadow: '0px 14px 28px -16px rgba(200,80,50,0.75)',
        }}>
        <Svg width={px(30)} height={px(30)} viewBox="0 0 24 24">
          <Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(30), color: '#FFFFFF' }}>I'm done</Text>
      </Pressable>
    </GameFrame>
  );
}

export function LessonDone({
  earned,
  games,
  coins,
  score,
  online,
  onDone,
  onAgain,
}: {
  earned: number;
  games: number;
  coins: number;
  score?: number | null;
  online: boolean;
  onDone?: () => void;
  onAgain?: () => void;
}) {
  const px = useFramePx();
  const count = Math.max(0, games);
  const label = count === 1 ? '1 game' : `${count} games`;
  const ticks = Math.min(count, 6);
  const chip = (
    <View
      style={{
        height: px(48),
        borderRadius: px(24),
        backgroundColor: '#FFFDF8',
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: px(8),
        paddingRight: px(8),
        gap: px(6),
      }}>
      <Image source={sprite.jar} style={{ width: px(28), height: px(36) }} contentFit="contain" />
      <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(22), color: '#C45A1A' }}>{String(coins)}</Text>
      {earned > 0 ? (
        <View
          style={{
            height: px(28),
            paddingHorizontal: px(8),
            borderRadius: px(14),
            backgroundColor: '#FF7452',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(16), color: '#FFFFFF' }}>{`+${earned}`}</Text>
        </View>
      ) : null}
    </View>
  );
  return (
    <GameFrame scene="done" online={online} right={chip}>
      <View style={{ alignItems: 'center', marginTop: px(8) }}>
        <OutlinedTitle>All done!</OutlinedTitle>
        {score != null ? (
          <Text
            style={{
              marginTop: px(10),
              fontFamily: fontFamily.nunito,
              fontWeight: '800',
              fontSize: px(22),
              color: kidInk,
            }}>
            {`${score} points`}
          </Text>
        ) : null}
        <View
          style={{
            marginTop: px(16),
            height: px(52),
            paddingHorizontal: px(16),
            borderRadius: px(26),
            backgroundColor: '#FFFDF8',
            flexDirection: 'row',
            alignItems: 'center',
            gap: px(8),
          }}>
          {Array.from({ length: ticks }, (_, index) => (
            <View
              key={index}
              style={{
                width: px(28),
                height: px(28),
                borderRadius: px(14),
                backgroundColor: '#3EAE7A',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Svg width={px(16)} height={px(16)} viewBox="0 0 24 24">
                <Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#fff" strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
          ))}
          <Text style={{ fontFamily: fontFamily.nunito, fontWeight: '800', fontSize: px(20), color: kidInk, marginLeft: px(4) }}>{label}</Text>
        </View>
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' }}>
        <Image source={sprite.jump} style={{ width: px(190), height: px(190) }} contentFit="contain" />
        <Image source={sprite.jar} style={{ width: px(112), height: px(146), marginLeft: px(-10), marginBottom: px(8) }} contentFit="contain" />
      </View>
      {onDone || onAgain ? (
        <View style={{ width: '100%', gap: px(8), paddingTop: px(8), alignItems: 'center' }}>
          {onDone ? <KidButton label="Done" onPress={onDone} /> : null}
          {onAgain ? <KidTextButton label="Play again" onPress={onAgain} /> : null}
        </View>
      ) : null}
    </GameFrame>
  );
}

function OutlinedTitle({ children }: { children: string }) {
  const px = useFramePx();
  const size = px(40);
  const base = {
    fontFamily: fontFamily.nunito,
    fontWeight: '800' as const,
    fontSize: size,
    lineHeight: size * 1.1,
    textAlign: 'center' as const,
  };
  return (
    <View style={{ alignSelf: 'center', justifyContent: 'center' }}>
      {[
        [-2, 0],
        [2, 0],
        [0, -2],
        [0, 2],
        [-2, -2],
        [2, -2],
        [-2, 2],
        [2, 2],
      ].map(([x, y]) => (
        <Text
          key={`${x}-${y}`}
          style={[base, { position: 'absolute', left: 0, right: 0, color: '#E2572F', transform: [{ translateX: x }, { translateY: y }] }]}>
          {children}
        </Text>
      ))}
      <Text style={[base, { color: '#FFFFFF' }]}>{children}</Text>
    </View>
  );
}

