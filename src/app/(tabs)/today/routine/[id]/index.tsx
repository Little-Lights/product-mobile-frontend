import { useLocalSearchParams } from 'expo-router';

import { RoutineSetup } from '@/features/routines/screens/setup';

export default function RoutineSetupRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Number(id);
  return <RoutineSetup routineId={Number.isInteger(routineId) ? routineId : 0} />;
}
