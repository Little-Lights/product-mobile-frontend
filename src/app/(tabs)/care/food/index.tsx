import { FoodScreen } from '@/features/care/screens/food-screen';
import { useSession } from '@/providers/session-provider';

export default function CareFood() {
  const { activeChild } = useSession();
  return <FoodScreen key={activeChild?.id ?? 0} />;
}
