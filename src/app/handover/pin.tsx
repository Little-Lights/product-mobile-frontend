import { useLocalSearchParams } from 'expo-router';

import { PinFlow, type PinIntent } from '@/features/child-mode/screens/pin-flow';

const INTENTS: PinIntent[] = ['set', 'exit', 'change', 'reset'];

export default function PinRoute() {
  const params = useLocalSearchParams<{ childId?: string; intent?: string }>();
  const childId = Number(params.childId);
  const intent = INTENTS.find((item) => item === params.intent) ?? 'set';
  return <PinFlow intent={intent} childId={Number.isInteger(childId) ? childId : 0} />;
}
