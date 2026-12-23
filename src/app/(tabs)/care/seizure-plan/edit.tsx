import { Redirect, type Href } from 'expo-router';

import { isCarer, useCareAccess } from '@/features/care/carer-access';
import { SeizurePlanEditScreen } from '@/features/care/seizure-plan-edit-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareSeizurePlanEdit() {
  const { activeChild } = useSession();
  const access = useCareAccess();
  if (isCarer(access) || !access.canEditMedical) return <Redirect href={'/(tabs)/care/seizure-plan' as Href} />;
  return <SeizurePlanEditScreen key={activeChild?.id ?? 0} />;
}
