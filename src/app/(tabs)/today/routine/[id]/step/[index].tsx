import { useLocalSearchParams } from 'expo-router';

import { StepEditor } from '@/features/routines/screens/step';

export default function StepRoute() {
  const { id, index } = useLocalSearchParams<{ id: string; index: string }>();
  const routineId = Number(id);
  const stepIndex = Number(index);
  const safeId = Number.isInteger(routineId) ? routineId : 0;
  const safeIndex = Number.isInteger(stepIndex) ? stepIndex : 0;
  return <StepEditor key={`${safeId}-${safeIndex}`} routineId={safeId} index={safeIndex} />;
}
