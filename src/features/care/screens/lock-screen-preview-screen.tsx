import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Screen } from '@/components/ui/screen';
import { allergiesLine, useLighthouse } from '@/features/care/stores/lighthouse-store';
import { CallPill } from '@/features/care/components/lighthouse-parts';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function LockScreenPreviewScreen() {
  const router = useRouter();
  const { activeChild } = useSession();
  const lighthouse = useLighthouse();
  const record = lighthouse.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const age = typeof activeChild?.age === 'number' ? `${activeChild.age} years` : '';
  const foodAllergy = record?.allergies.find((row) => row.isFoodAllergy);
  const stepsTitle = foodAllergy ? `EMERGENCY STEPS · ${foodAllergy.name.toUpperCase()} REACTION` : 'EMERGENCY STEPS';

  const done = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/safety' as Href));

  return (
    <Screen background="#141210" scroll>
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
        <View
          style={{
            height: 28,
            paddingHorizontal: 10,
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.12)',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('600'), fontSize: 12, color: '#F5F2EC' }}>Emergency card preview</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Done"
          onPress={done}
          style={{
            height: 34,
            paddingHorizontal: 14,
            borderRadius: 999,
            backgroundColor: '#FFFFFF',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>Done</Text>
        </Pressable>
      </View>

      <Text style={{ ...geist('700'), marginTop: 22, fontSize: 13, letterSpacing: 0.8, color: '#F5C66B' }}>
        EMERGENCY MEDICAL CARD
      </Text>
      <Text style={{ ...geist('400'), marginTop: 6, fontSize: 13, color: 'rgba(245,242,236,0.72)' }}>
        In-app preview only · Lock-screen access coming soon · No notes or documents shown
      </Text>

      <View
        style={{
          marginTop: 16,
          borderRadius: 22,
          backgroundColor: '#FFFFFF',
          padding: 16,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={name} size={52} fill="#F7E7DD" ink="#9A4624" />
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('700'), fontSize: 20, color: parent.color.ink }}>
              {name}
              {age ? ` · ${age}` : ''}
            </Text>
            <Text style={{ ...geist('600'), marginTop: 4, fontSize: 14, color: parent.color.dangerInk }}>
              {record?.allergies.length ? allergiesLine(record.allergies) : 'No allergies listed'}
            </Text>
          </View>
        </View>

        <Text style={{ ...geist('700'), marginTop: 18, fontSize: 12, letterSpacing: 0.6, color: parent.color.dangerInk }}>
          {stepsTitle}
        </Text>
        <View style={{ marginTop: 10, gap: 10 }}>
          {(record?.emergencySteps ?? []).slice(0, 3).map((step, index) => (
            <View key={step.id} style={{ flexDirection: 'row', gap: 10 }}>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: parent.color.danger,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('700'), fontSize: 12, color: '#FFFFFF' }}>{index + 1}</Text>
              </View>
              <Text style={{ ...geist('500'), flex: 1, fontSize: 14, lineHeight: 20, color: parent.color.ink }}>{step.text}</Text>
            </View>
          ))}
        </View>

        <Text style={{ ...geist('700'), marginTop: 18, fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>
          EMERGENCY CONTACTS
        </Text>
        <View style={{ marginTop: 8, gap: 10 }}>
          {(record?.emergencyContacts ?? []).map((contact) => (
            <View key={contact.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>
                  {contact.name} ({contact.role})
                </Text>
                <Text variant="small" style={{ color: parent.color.ink2 }}>
                  {contact.phone}
                </Text>
              </View>
              <View style={{ width: 88 }}>
                <CallPill label="Call" phone={contact.phone} filled />
              </View>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}
