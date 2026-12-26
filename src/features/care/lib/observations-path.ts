import { usePathname } from 'expo-router';

export function useObservationsBase(): '/(tabs)/today/observations' | '/(tabs)/care/observations' {
  const pathname = usePathname();
  return pathname.startsWith('/today') ? '/(tabs)/today/observations' : '/(tabs)/care/observations';
}

export function observationsHome(base: '/(tabs)/today/observations' | '/(tabs)/care/observations') {
  return base.startsWith('/(tabs)/today') ? '/(tabs)/today' : '/(tabs)/care';
}
