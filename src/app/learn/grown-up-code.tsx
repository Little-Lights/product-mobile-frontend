import { useLocalSearchParams } from 'expo-router';

import { GrownUpCodeSetupScreen } from '@/features/games/screens/grown-up-code-setup';

export default function GrownUpCodeRoute() {
  const { mode, slug, topic, lesson, from } = useLocalSearchParams<{
    mode?: string;
    slug?: string;
    topic?: string;
    lesson?: string;
    from?: string;
  }>();
  return <GrownUpCodeSetupScreen mode={mode} slug={slug} topic={topic} lesson={lesson} from={from} />;
}
