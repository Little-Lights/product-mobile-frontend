import { useCallback, useEffect } from 'react';
import { BackHandler } from 'react-native';
import { router, useLocalSearchParams, useNavigation, type Href } from 'expo-router';

type NavNode = {
  getState: () => { type?: string; index?: number } | undefined;
  getParent?: () => NavNode | undefined;
};

/** True when a stack inside the tabs (not the root stack) has something to pop. */
function canPopInsideTabs(navigation: NavNode): boolean {
  let current: NavNode | undefined = navigation;
  while (current) {
    const state = current.getState();
    if (state?.type === 'tab') return false;
    if (state?.type === 'stack' && (state.index ?? 0) > 0) return true;
    current = current.getParent?.();
  }
  return false;
}

/**
 * These screens live on another tab's stack. Pop that stack to its root when
 * it has screens underneath, then focus Profile, so Back does not land on
 * Today or Family and the tab bar highlights Profile again.
 */
export function useProfileExit(fallback: () => void) {
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ from?: string | string[] }>();
  const raw = params.from;
  const fromProfile = (Array.isArray(raw) ? raw[0] : raw) === 'profile';

  const exit = useCallback(() => {
    if (fromProfile) {
      if (canPopInsideTabs(navigation as NavNode)) router.dismissAll();
      router.navigate('/(tabs)/profile' as Href);
      return;
    }
    fallback();
  }, [fromProfile, navigation, fallback]);

  useEffect(() => {
    if (!fromProfile) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      exit();
      return true;
    });
    return () => sub.remove();
  }, [fromProfile, exit]);

  return { fromProfile, exit };
}
