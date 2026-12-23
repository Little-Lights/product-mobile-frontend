import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

import { breakpoints } from './tokens';

export type Layout = {
  width: number;
  height: number;
  insets: EdgeInsets;
  isLandscape: boolean;
  device: 'phone' | 'tablet';
  size: 'compact' | 'regular' | 'large';
  pad: number;
  column: number;
  twoPane: boolean;
  s: (pt: number) => number;
};

export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const shortSide = Math.min(width, height);
  const device: Layout['device'] = shortSide >= breakpoints.tablet ? 'tablet' : 'phone';
  const isLandscape = width > height;
  const size: Layout['size'] =
    device === 'tablet' ? 'large' : width < breakpoints.phoneSmall ? 'compact' : 'regular';
  const pad = device === 'tablet' ? 24 : width < breakpoints.phoneSmall ? 16 : 20;
  const inner = width - insets.left - insets.right;
  const column = device === 'phone' ? inner : Math.min(inner, breakpoints.columns.parent);
  const twoPane = width >= breakpoints.tabletWide;

  return {
    width,
    height,
    insets,
    isLandscape,
    device,
    size,
    pad,
    column,
    twoPane,
    s: (pt: number) => (device === 'phone' && width < 390 ? (pt * width) / 390 : pt),
  };
}

/** Child-mode scale from kid.css --s. Content max 346 x scale. */
export function useKidScale(): number {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const inner = width - insets.left - insets.right - 44;
  return Math.min(1.15, Math.max(0.85, inner / 346));
}
