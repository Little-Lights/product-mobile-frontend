import { SvgXml } from 'react-native-svg';

import { glyphXml, type IconName } from '@/components/ui/glyphs';
import { parent } from '@/theme/tokens';

export type { IconName };

type Props = {
  name: IconName;
  size?: number;
  color?: string;
};

export function Icon({ name, size = 24, color = parent.color.ink }: Props) {
  const xml = glyphXml[name].split('currentColor').join(color);
  return <SvgXml xml={xml} width={size} height={size} />;
}
