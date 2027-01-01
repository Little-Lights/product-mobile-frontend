import { GameImage as Image } from './game-image';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { wordImage } from '@/features/games/lib/word-art';

function Frame({ size, children }: { size: number; children: ReactNode }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  );
}

function SvgWord({ word, size }: { word: string; size: number }) {
  const s = size;
  switch (word) {
    case 'pig':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="50" cy="58" rx="28" ry="22" fill="#F2A7B8" />
          <Circle cx="50" cy="38" r="20" fill="#F4B4C2" />
          <Ellipse cx="50" cy="44" rx="10" ry="7" fill="#E8899C" />
          <Circle cx="46" cy="44" r="1.6" fill="#7A3A48" />
          <Circle cx="54" cy="44" r="1.6" fill="#7A3A48" />
          <Circle cx="42" cy="34" r="2.2" fill="#3A2A28" />
          <Circle cx="58" cy="34" r="2.2" fill="#3A2A28" />
          <Ellipse cx="32" cy="28" rx="7" ry="10" fill="#F2A7B8" />
          <Ellipse cx="68" cy="28" rx="7" ry="10" fill="#F2A7B8" />
        </Svg>
      );
    case 'bug':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="50" cy="56" rx="18" ry="24" fill="#6B8F3A" />
          <Circle cx="50" cy="32" r="12" fill="#4F6E2A" />
          <Circle cx="45" cy="30" r="2" fill="#FFF8E8" />
          <Circle cx="55" cy="30" r="2" fill="#FFF8E8" />
          <Path d="M32 48 H18 M32 60 H16 M68 48 H82 M68 60 H84" stroke="#3E5420" strokeWidth="3" />
          <Path d="M50 44 V78" stroke="#3E5420" strokeWidth="2" />
        </Svg>
      );
    case 'hen':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="48" cy="58" rx="26" ry="20" fill="#F4E2C4" />
          <Circle cx="68" cy="40" r="14" fill="#F7E8CC" />
          <Path d="M78 40 L90 44 L78 48 Z" fill="#E2A23B" />
          <Circle cx="72" cy="38" r="2" fill="#3A2A28" />
          <Path d="M62 28 Q68 16 74 28" fill="#D4543A" />
          <Path d="M30 70 L24 86 M42 74 L40 88" stroke="#C4922A" strokeWidth="3" />
        </Svg>
      );
    case 'pot':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="24" y="38" width="52" height="36" rx="8" fill="#C46A3A" />
          <Rect x="20" y="32" width="60" height="10" rx="4" fill="#A8542C" />
          <Path d="M24 50 H12 M76 50 H88" stroke="#8A4324" strokeWidth="5" />
        </Svg>
      );
    case 'pan':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="42" cy="52" rx="26" ry="18" fill="#8A8F96" />
          <Ellipse cx="42" cy="52" rx="18" ry="12" fill="#5C6168" />
          <Rect x="64" y="48" width="26" height="8" rx="3" fill="#6A4A32" />
        </Svg>
      );
    case 'fan':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx="50" cy="46" r="8" fill="#C4922A" />
          <Ellipse cx="50" cy="24" rx="10" ry="16" fill="#7EB6D9" />
          <Ellipse cx="70" cy="54" rx="16" ry="10" fill="#7EB6D9" />
          <Ellipse cx="30" cy="54" rx="16" ry="10" fill="#7EB6D9" />
          <Rect x="46" y="54" width="8" height="28" rx="3" fill="#8A6A3B" />
        </Svg>
      );
    case 'box':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M22 40 L50 26 L78 40 L50 54 Z" fill="#E2B56A" />
          <Path d="M22 40 L22 72 L50 86 L50 54 Z" fill="#C4922A" />
          <Path d="M78 40 L78 72 L50 86 L50 54 Z" fill="#A87830" />
        </Svg>
      );
    case 'rug':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="16" y="28" width="68" height="48" rx="8" fill="#C45A4A" />
          <Rect x="24" y="36" width="52" height="32" rx="4" fill="#E8C07A" />
          <Rect x="32" y="44" width="36" height="16" rx="3" fill="#C45A4A" />
        </Svg>
      );
    case 'mug':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="24" y="30" width="40" height="46" rx="8" fill="#5B8DEF" />
          <Path d="M64 40 Q82 50 64 62" stroke="#3E6FBF" strokeWidth="6" fill="none" />
          <Rect x="30" y="36" width="28" height="8" rx="3" fill="#D6E6FF" />
        </Svg>
      );
    case 'bat':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="50" cy="52" rx="12" ry="16" fill="#5A4638" />
          <Path d="M38 50 Q18 28 14 54 Q28 50 38 58 Z" fill="#6B5344" />
          <Path d="M62 50 Q82 28 86 54 Q72 50 62 58 Z" fill="#6B5344" />
          <Circle cx="46" cy="48" r="1.8" fill="#F5C66B" />
          <Circle cx="54" cy="48" r="1.8" fill="#F5C66B" />
        </Svg>
      );
    case 'rat':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="46" cy="56" rx="24" ry="14" fill="#A39C90" />
          <Circle cx="68" cy="48" r="12" fill="#B0A89C" />
          <Circle cx="72" cy="46" r="2" fill="#3A2A28" />
          <Ellipse cx="62" cy="36" rx="6" ry="8" fill="#C8C2B6" />
          <Path d="M24 56 Q10 50 8 62" stroke="#8A8478" strokeWidth="3" fill="none" />
        </Svg>
      );
    case 'star':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M50 12 L60 38 L88 38 L66 54 L74 82 L50 66 L26 82 L34 54 L12 38 L40 38 Z" fill="#F5C66B" stroke="#E2A23B" strokeWidth="2" />
        </Svg>
      );
    case 'tree':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="44" y="58" width="12" height="28" rx="3" fill="#8A6A3B" />
          <Circle cx="50" cy="40" r="24" fill="#5A9A4A" />
          <Circle cx="36" cy="48" r="14" fill="#6BAA58" />
          <Circle cx="64" cy="48" r="14" fill="#4E8A40" />
        </Svg>
      );
    case 'mat':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="14" y="34" width="72" height="36" rx="6" fill="#7A9A62" />
          <Rect x="22" y="42" width="56" height="20" rx="3" fill="#A8C48A" />
        </Svg>
      );
    case 'log':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="16" y="38" width="68" height="28" rx="14" fill="#A87840" />
          <Ellipse cx="78" cy="52" rx="10" ry="14" fill="#C4922A" />
          <Ellipse cx="78" cy="52" rx="5" ry="7" fill="#8A6A3B" />
        </Svg>
      );
    case 'bun':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="50" cy="54" rx="28" ry="20" fill="#E2B56A" />
          <Path d="M28 50 Q50 28 72 50" fill="#F0D090" />
          <Circle cx="40" cy="50" r="2" fill="#C4922A" />
          <Circle cx="52" cy="46" r="2" fill="#C4922A" />
          <Circle cx="62" cy="52" r="2" fill="#C4922A" />
        </Svg>
      );
    case 'run':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx="58" cy="24" r="8" fill="#E8B48A" />
          <Path d="M54 34 L46 54 L34 50 M46 54 L58 70 M54 34 L70 48 L80 40" stroke="#3E6FBF" strokeWidth="5" fill="none" strokeLinecap="round" />
          <Path d="M22 40 H34 M18 52 H32" stroke="#C4922A" strokeWidth="3" />
        </Svg>
      );
    case 'pen':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M28 72 L68 28 L78 38 L38 82 Z" fill="#3E6FBF" />
          <Path d="M28 72 L24 84 L38 82 Z" fill="#F5C66B" />
          <Rect x="64" y="24" width="12" height="10" rx="2" fill="#E2A23B" transform="rotate(40 70 29)" />
        </Svg>
      );
    case 'ten':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          {Array.from({ length: 10 }, (_, i) => (
            <Circle key={i} cx={22 + (i % 5) * 14} cy={38 + Math.floor(i / 5) * 18} r="6" fill="#E2A23B" />
          ))}
        </Svg>
      );
    case 'wig':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M22 58 Q22 22 50 20 Q78 22 78 58 Q64 48 50 50 Q36 48 22 58 Z" fill="#C46A3A" />
          <Ellipse cx="50" cy="62" rx="22" ry="16" fill="#F0D0B0" />
        </Svg>
      );
    case 'dig':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="46" y="18" width="8" height="48" rx="3" fill="#8A6A3B" />
          <Path d="M34 62 L66 62 L58 82 L42 82 Z" fill="#8A8F96" />
          <Ellipse cx="50" cy="86" rx="22" ry="6" fill="#C4A574" />
        </Svg>
      );
    case 'red':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="28" fill="#D4543A" />
          <Circle cx="40" cy="40" r="8" fill="#E87868" />
        </Svg>
      );
    case 'sled':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="18" y="40" width="64" height="16" rx="4" fill="#C45A4A" />
          <Path d="M20 62 Q50 78 80 62" stroke="#8A8F96" strokeWidth="5" fill="none" />
          <Path d="M24 56 V64 M76 56 V64" stroke="#6A4A32" strokeWidth="4" />
        </Svg>
      );
    case 'hop':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="50" cy="58" rx="16" ry="18" fill="#D8C4A0" />
          <Circle cx="50" cy="34" r="12" fill="#E4D2B0" />
          <Ellipse cx="42" cy="20" rx="5" ry="12" fill="#E4D2B0" />
          <Ellipse cx="58" cy="20" rx="5" ry="12" fill="#E4D2B0" />
          <Path d="M30 78 Q50 70 70 78" stroke="#C4922A" strokeWidth="3" fill="none" />
        </Svg>
      );
    case 'mop':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="46" y="14" width="8" height="50" rx="3" fill="#8A6A3B" />
          <Path d="M28 64 Q50 86 72 64 L66 60 L34 60 Z" fill="#7EB6D9" />
        </Svg>
      );
    case 'top':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M50 16 L78 62 L22 62 Z" fill="#E2A23B" />
          <Rect x="46" y="62" width="8" height="18" rx="2" fill="#C45A4A" />
          <Circle cx="50" cy="84" r="6" fill="#8A6A3B" />
        </Svg>
      );
    case 'hug':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx="36" cy="32" r="10" fill="#E8B48A" />
          <Circle cx="64" cy="32" r="10" fill="#F0D0B0" />
          <Path d="M24 70 Q36 44 50 58 Q64 44 76 70" fill="#5B8DEF" />
          <Path d="M40 50 Q50 62 60 50" stroke="#C45A4A" strokeWidth="4" fill="none" />
        </Svg>
      );
    case 'cap':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M22 52 Q50 18 78 52 Z" fill="#3E6FBF" />
          <Rect x="18" y="50" width="64" height="10" rx="4" fill="#2E5A9A" />
          <Rect x="62" y="52" width="22" height="8" rx="3" fill="#2E5A9A" />
        </Svg>
      );
    case 'map':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M18 28 L40 22 L62 30 L82 24 L82 74 L62 80 L40 72 L18 78 Z" fill="#F4E6C8" stroke="#C4922A" strokeWidth="2" />
          <Path d="M40 22 V72 M62 30 V80" stroke="#C4922A" strokeWidth="2" />
          <Circle cx="50" cy="48" r="5" fill="#D4543A" />
        </Svg>
      );
    case 'tap':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="44" y="18" width="12" height="36" rx="4" fill="#8A8F96" />
          <Path d="M32 54 H68 V66 H32 Z" fill="#5C6168" />
          <Path d="M50 66 Q50 82 38 86" stroke="#7EB6D9" strokeWidth="4" fill="none" />
        </Svg>
      );
    case 'hot':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M50 18 Q62 40 50 52 Q38 40 50 18" fill="#E9854A" />
          <Path d="M38 40 Q50 70 62 40 Q70 62 50 84 Q30 62 38 40" fill="#D4543A" />
        </Svg>
      );
    case 'dot':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="16" fill="#3E6FBF" />
        </Svg>
      );
    case 'pin':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx="50" cy="28" r="12" fill="#D4543A" />
          <Path d="M50 40 L50 84" stroke="#8A8F96" strokeWidth="4" />
        </Svg>
      );
    case 'fin':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M22 70 Q40 20 78 48 Q50 52 22 70 Z" fill="#5B8DEF" />
          <Path d="M30 62 Q48 40 70 50" stroke="#D6E6FF" strokeWidth="3" fill="none" />
        </Svg>
      );
    case 'bin':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Path d="M28 34 H72 L66 82 H34 Z" fill="#6B8F3A" />
          <Rect x="24" y="26" width="52" height="10" rx="3" fill="#4F6E2A" />
        </Svg>
      );
    case 'can':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="30" y="28" width="40" height="50" rx="6" fill="#C45A4A" />
          <Ellipse cx="50" cy="28" rx="20" ry="8" fill="#E87868" />
          <Rect x="36" y="42" width="28" height="16" rx="3" fill="#F4E6C8" />
        </Svg>
      );
    case 'jar':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="28" y="32" width="44" height="48" rx="8" fill="#D6E6FF" stroke="#7EB6D9" strokeWidth="3" />
          <Rect x="32" y="22" width="36" height="12" rx="3" fill="#C4922A" />
          <Rect x="34" y="48" width="32" height="22" rx="4" fill="#E2A23B" />
        </Svg>
      );
    case 'bee':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Ellipse cx="50" cy="54" rx="20" ry="14" fill="#F5C66B" />
          <Path d="M38 48 H62 M36 56 H64 M40 64 H60" stroke="#3A2A28" strokeWidth="3" />
          <Ellipse cx="34" cy="40" rx="12" ry="8" fill="#D6E6FF" />
          <Ellipse cx="66" cy="40" rx="12" ry="8" fill="#D6E6FF" />
          <Circle cx="50" cy="40" r="8" fill="#3A2A28" />
        </Svg>
      );
    case 'cake':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Rect x="22" y="48" width="56" height="28" rx="6" fill="#F4C6D4" />
          <Rect x="26" y="36" width="48" height="16" rx="5" fill="#F7E0B0" />
          <Circle cx="50" cy="28" r="8" fill="#E25B3A" />
          <Rect x="48" y="16" width="4" height="10" rx="2" fill="#E2A23B" />
        </Svg>
      );
    case 'key':
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx="32" cy="50" r="14" fill="#E2A23B" />
          <Circle cx="32" cy="50" r="6" fill="#FFF8E8" />
          <Rect x="44" y="46" width="36" height="8" rx="2" fill="#C4922A" />
          <Rect x="68" y="54" width="6" height="12" fill="#C4922A" />
          <Rect x="76" y="54" width="6" height="8" fill="#C4922A" />
        </Svg>
      );
    default:
      return (
        <Svg width={s} height={s} viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r="28" fill="#F4E6D0" stroke="#E2A23B" strokeWidth="3" />
        </Svg>
      );
  }
}

/** Painted PNG when we have one; otherwise a matching custom illustration. Never a hat fallback. */
export function WordPicture({ word, size = 120 }: { word: string; size?: number }) {
  const art = wordImage(word);
  if (art) {
    return (
      <Frame size={size}>
        <Image source={art} style={{ width: size, height: size }} contentFit="contain" />
      </Frame>
    );
  }
  return (
    <Frame size={size}>
      <SvgWord word={word} size={size} />
    </Frame>
  );
}
