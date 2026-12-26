import { Redirect, type Href } from 'expo-router';

import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { SeizurePlanEditScreen } from '@/features/care/screens/seizure-plan-edit-screen';
import { useSession } from '@/providers/session-provider';

export default function CareSeizurePlanEdit() {
  const { activeChild } = useSession();
  const access = useCareAccess();
  if (isCarer(access) || !access.canEditMedical) return <Redirect href={'/(tabs)/care/seizure-plan' as Href} />;
  return <SeizurePlanEditScreen key={activeChild?.id ?? 0} />;
}
