import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { CarePageHeader } from '@/features/care/components/page-header';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function RevokedLinkScreen() {
  const router = useRouter();
  const { activeChild } = useSession();
  const name = firstWord(activeChild?.name) || 'Child';
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/safety' as Href));

  return (
    <Screen
      footer={
        <View
          style={{
            minHeight: 48,
            borderRadius: 999,
            backgroundColor: parent.color.danger,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 16,
          }}>
          <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.onPrimary, textAlign: 'center' }}>
            If this is an emergency, call your local emergency number right away.
          </Text>
        </View>
      }>
      <CarePageHeader title="Share link" childName={name} child={activeChild} onBack={goBack} />
      <View
        style={{
          marginTop: 18,
          padding: 20,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
        }}>
        <Text style={{ ...geist('700'), fontSize: 22, lineHeight: 28, color: parent.color.ink }}>This share link has ended</Text>
        <Text variant="t2" style={{ marginTop: 10, color: parent.color.ink2 }}>
          For privacy, no child or family details are shown here.
        </Text>
      </View>
    </Screen>
  );
}
