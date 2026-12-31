import { View } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';

import type { ShapeKind } from '@/features/games/lib/game-content';

export function ShapeGlyph({ kind, size = 88 }: { kind: ShapeKind; size?: number }) {
  if (kind === 'stone' || kind === 'circle') {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#C8C2B6', borderWidth: 3, borderColor: '#A39C90' }} />
    );
  }
  if (kind === 'square' || kind === 'crate') {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: 10,
          backgroundColor: kind === 'crate' ? '#C4A574' : '#E8B84A',
          borderWidth: 3,
          borderColor: kind === 'crate' ? '#8A6A3B' : '#C4922A',
        }}
      />
    );
  }
  if (kind === 'triangle' || kind === 'flag') {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Polygon points="50,8 92,88 8,88" fill={kind === 'flag' ? '#E9854A' : '#5B8DEF'} />
      </Svg>
    );
  }
  if (kind === 'sunflower') {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <Circle
            key={deg}
            cx={50 + 28 * Math.cos((deg * Math.PI) / 180)}
            cy={50 + 28 * Math.sin((deg * Math.PI) / 180)}
            r="16"
            fill="#F5C66B"
          />
        ))}
        <Circle cx="50" cy="50" r="18" fill="#8A5A00" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <Circle
          key={deg}
          cx={50 + 22 * Math.cos((deg * Math.PI) / 180)}
          cy={50 + 22 * Math.sin((deg * Math.PI) / 180)}
          r="16"
          fill="#F4F0FF"
        />
      ))}
      <Circle cx="50" cy="50" r="12" fill="#F5C66B" />
      <Path d="M50 62 Q50 86 50 92" stroke="#3E8E5A" strokeWidth="4" fill="none" />
    </Svg>
  );
}
