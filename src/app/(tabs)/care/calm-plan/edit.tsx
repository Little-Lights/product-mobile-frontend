import { Redirect, type Href } from 'expo-router';

import { isCarer, useCareAccess } from '@/features/care/carer-access';
import { CalmPlanEditScreen } from '@/features/care/calm-plan-edit-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareCalmPlanEdit() {
  const { activeChild } = useSession();
  const access = useCareAccess();
  if (isCarer(access) || !access.canEditMedical) return <Redirect href={'/(tabs)/care/calm-plan' as Href} />;
  return <CalmPlanEditScreen key={activeChild?.id ?? 0} />;
}
