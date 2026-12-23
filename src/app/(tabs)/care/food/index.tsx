import { FoodScreen } from '@/features/care/food-screen';
import { useSession } from '@/session/SessionProvider';

export default function CareFood() {
  const { activeChild } = useSession();
  return <FoodScreen key={activeChild?.id ?? 0} />;
}
