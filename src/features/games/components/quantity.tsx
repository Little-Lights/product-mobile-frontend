import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Five dots per row. Each complete frame makes a ten. */
export function Quantity({ value, width = 62 }: { value: number; width?: number }) {
  const frames = Math.max(1, Math.ceil(value / 10));
  return (
    <View accessible accessibilityLabel={`${value} dots`}>
      <Svg width={width} height={width * frames * .44} viewBox={`0 0 100 ${frames * 44}`}>
        {Array.from({ length: frames }, (_, frame) => (
          <Rect key={frame} x={1} y={frame * 44 + 1} width={98} height={38} rx={6} stroke="#9AB8AB" strokeWidth={2} fill="#F0F8EF" />
        ))}
        {Array.from({ length: value }, (_, i) => <Circle key={i} cx={10 + i % 5 * 20}
          cy={10 + Math.floor(i / 5) * 20 + Math.floor(i / 10) * 4} r={7} fill="#23634F" />)}
      </Svg>
    </View>
  );
}

/** A second way to count up to ten on Pip's back. */
export function PipSpikes({ value }: { value: number }) {
  return (
    <View accessible accessibilityLabel={`Pip has ${value} spikes`} style={{ alignSelf: 'center' }}>
      <Svg width={196} height={74} viewBox="0 0 196 74">
        {Array.from({ length: value }, (_, i) => <Path key={i}
          d={`M${14 + i * 14} 32 l7 -21 l7 21 Z`} fill={i < 5 ? '#B45628' : '#23765E'} />)}
        <Path d="M6 58 Q6 28 28 28 H145 Q165 28 181 52 Q190 66 166 66 H15 Q6 66 6 58" fill="#EDA04D" />
        <Path d="M137 66 Q133 32 157 39 L182 53 Q190 65 168 66" fill="#FFF0CF" />
        <Circle cx={156} cy={48} r={3.8} fill="#453325" />
        <Circle cx={182} cy={54} r={5} fill="#453325" />
      </Svg>
    </View>
  );
}
