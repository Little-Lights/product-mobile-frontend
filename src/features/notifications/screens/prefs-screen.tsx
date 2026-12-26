import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import type { NotificationPrefs } from '@/api/schemas';
import { List } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { ErrorState, OfflineBanner, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { SectionLabel, ToggleRow } from '@/features/profile/components/parts';
import {
  notificationPermission,
  registerForPush,
  requestNotificationPermission,
  unregisterForPush,
} from '@/features/notifications/lib/push';
import { useNotificationPrefs, usePatchNotificationPrefs } from '@/queries/use-notifications';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { parent } from '@/theme/tokens';

const DEFAULTS: NotificationPrefs = {
  push_enabled: true,
  in_app_enabled: true,
  email_enabled: true,
  guardian: true,
  learning: true,
  calendar: true,
  care: true,
  safety: true,
  activity: true,
};

export function NotificationPrefsScreen() {
  const router = useRouter();
  const online = useOnline();
  const prefs = useNotificationPrefs();
  const patch = usePatchNotificationPrefs();
  const [phoneOn, setPhoneOn] = useState<boolean | null>(Platform.OS === 'web' ? false : null);
  const values = prefs.data ?? DEFAULTS;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void notificationPermission()
      .then((status) => setPhoneOn(status === 'granted'))
      .catch(() => setPhoneOn(false));
  }, []);

  const setPref = (key: keyof NotificationPrefs) => {
    patch.mutate({ [key]: !values[key] });
  };

  const togglePhone = async () => {
    if (phoneOn) {
      await unregisterForPush();
      patch.mutate({ push_enabled: false });
      setPhoneOn(false);
      return;
    }
    const granted = await requestNotificationPermission();
    setPhoneOn(granted);
    if (!granted) {
      await Linking.openSettings();
      return;
    }
    patch.mutate({ push_enabled: true });
    await registerForPush();
  };

  return (
    <Screen>
      <TopBar
        title="Notifications"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings' as Href))}
      />
      {!online ? <OfflineBanner onRetry={() => void prefs.refetch()} /> : null}
      {prefs.isPending && !prefs.data ? (
        <View style={{ marginTop: 16 }}>
          <SkeletonRows rows={4} />
        </View>
      ) : null}
      {prefs.isError && !prefs.data ? (
        <View style={{ marginTop: 16 }}>
          <ErrorState
            title="Settings didn't load"
            body={
              online
                ? 'Notification settings could not be loaded from the server. Try again in a moment.'
                : "You're offline. Settings will show once they have loaded."
            }
            onRetry={() => void prefs.refetch()}
          />
        </View>
      ) : null}
      <SectionLabel>On this phone</SectionLabel>
      <List>
        <ToggleRow
          title="Phone alerts"
          detail={
            phoneOn
              ? 'This phone can show alerts when the app is closed'
              : 'Turn on to get alerts when the app is closed'
          }
          on={Boolean(phoneOn) && values.push_enabled}
          onPress={() => void togglePhone()}
          last
        />
      </List>
      <SectionLabel>In the app</SectionLabel>
      <List>
        <ToggleRow
          title="Notification inbox"
          detail="Keep a list of updates behind the bell"
          on={values.in_app_enabled}
          onPress={() => setPref('in_app_enabled')}
          last
        />
      </List>
      <SectionLabel>Email</SectionLabel>
      <List>
        <ToggleRow
          title="Email alerts"
          detail="Send the same updates to your Gmail or other email"
          on={values.email_enabled}
          onPress={() => setPref('email_enabled')}
          last
        />
      </List>
      <SectionLabel>What to send</SectionLabel>
      <List>
        <ToggleRow
          title="Guardian invitation and access"
          detail="Invites, join requests, and access changes"
          on={values.guardian}
          onPress={() => setPref('guardian')}
        />
        <ToggleRow
          title="Learning and course reminders"
          detail="Lessons on the week, and when a lesson is finished"
          on={values.learning}
          onPress={() => setPref('learning')}
        />
        <ToggleRow
          title="Calendar and event reminders"
          detail="Routines, reminders and appointments"
          on={values.calendar}
          onPress={() => setPref('calendar')}
        />
        <ToggleRow
          title="Care activity"
          detail="Medicines, notes, documents and observations"
          on={values.care}
          onPress={() => setPref('care')}
        />
        <ToggleRow
          title="Safety and emergency alerts"
          detail="Share links, allergies and emergency steps"
          on={values.safety}
          onPress={() => setPref('safety')}
        />
        <ToggleRow
          title="Today and family activity"
          detail="Coins waiting, and cheers from family"
          on={values.activity}
          onPress={() => setPref('activity')}
          last
        />
      </List>
      <Text variant="t2" style={{ marginTop: 14, color: parent.color.ink2 }}>
        You can change phone permission later in system settings. Safety alerts use a louder channel on Android.
      </Text>
    </Screen>
  );
}
