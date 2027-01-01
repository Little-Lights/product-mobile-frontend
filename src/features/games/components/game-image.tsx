import { Image, type ImageProps } from 'expo-image';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

// Use unambiguous illustrations for words whose original sprites include unrelated objects.
const bus = require('../../../../assets/optimized/games/item-bus.webp');
const rain = require('../../../../assets/optimized/games/item-rain.webp');
const queen = require('../../../../assets/optimized/games/item-queen.webp');
const pen = require('../../../../assets/optimized/games/item-pen.webp');
const mouth = require('../../../../assets/optimized/games/item-mouth.webp');

function illustration(source: ImageProps['source']) {
  switch (source) {
    case bus:
      return <>
        <Rect x="4" y="19" width="92" height="57" rx="12" fill="#F6BB39" stroke="#9A5723" strokeWidth="3" />
        <Path d="M7 56H94" stroke="#A95A23" strokeWidth="5" />
        {[10, 31, 52, 73].map(x => <Rect key={x} x={x} y="28" width="17" height="21" rx="4" fill="#C7E7F0" stroke="#524136" strokeWidth="2" />)}
        {[24, 76].map(x => <G key={x}><Circle cx={x} cy="75" r="12" fill="#3E3833"/><Circle cx={x} cy="75" r="6" fill="#E4DDD2"/></G>)}
        <Rect x="85" y="60" width="9" height="7" rx="3" fill="#FFFBE0" />
      </>;
    case mouth:
      return <>
        <Path d="M6 40 Q36 19 50 32 Q64 19 94 40 Q51 107 6 40" fill="#DF585C"/>
        <Path d="M14 41 Q50 51 86 41 Q50 87 14 41" fill="#752F37"/>
        <Path d="M19 42 Q50 48 81 42 Q50 65 19 42" fill="#FFFDF5"/>
        <Path d="M33 60 Q50 51 67 60 Q50 70 33 60" fill="#FA9694"/>
      </>;
    case rain:
      return <>
        <Path d="M21 57 C-1 56 4 26 25 29 C30 3 67 6 71 28 C98 20 103 57 78 57Z" fill="#AACBDF" stroke="#527FA0" strokeWidth="3"/>
        {[24, 51, 78].map(x => <Path key={x} d={`M${x} 64 l-8 17`} stroke="#3685CF" strokeWidth="8" strokeLinecap="round"/>)}
        <Path d="M37 78l-5 11M64 78l-5 11" stroke="#3685CF" strokeWidth="6" strokeLinecap="round"/>
      </>;
    case queen:
      return <>
        <Path d="M13 91 Q16 71 23 70 C3 13 91 10 77 70 Q89 78 88 91" fill="#763F2C"/>
        <Path d="M16 95 Q50 54 84 95" fill="#7059AB"/>
        <Circle cx="50" cy="53" r="26" fill="#F8C099"/>
        {[40,60].map(x => <Circle key={x} cx={x} cy="52" r="3" fill="#513322"/>)}
        <Path d="M43 63Q50 70 57 63" fill="none" stroke="#B14E45" strokeWidth="3" strokeLinecap="round"/>
        <Path d="M26 35 L17 8 37 21 50 4 63 21 83 8 74 35 Z" fill="#F3C039" stroke="#AF6A1E" strokeWidth="3" strokeLinejoin="round"/>
        <Circle cx="50" cy="24" r="5" fill="#CB4351"/>
      </>;
    case pen:
      return <G rotation={40} origin="50,50">
        <Rect x="41" y="6" width="18" height="69" rx="5" fill="#3369A7" />
        <Path d="M41 75H59L50 95Z" fill="#37445B"/>
        <Path d="M46 18H36V44M41 36H59" fill="none" stroke="#D9A33B" strokeWidth="5" strokeLinecap="round" />
      </G>;
    default:
      return null;
  }
}

export function GameImage(props: ImageProps) {
  const art = illustration(props.source);
  if (!art) return <Image {...props} />;
  return (
    <View style={props.style} accessible={props.accessible} accessibilityRole="image" accessibilityLabel={props.accessibilityLabel}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">{art}</Svg>
    </View>
  );
}
