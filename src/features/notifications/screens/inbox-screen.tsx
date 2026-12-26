import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import type { AppNotification } from '@/api/schemas';
import { Icon } from '@/components/ui/icon';
import { List } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { ErrorState, OfflineBanner, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { requestNotificationPermission, registerForPush } from '@/features/notifications/lib/push';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/queries/use-notifications';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { parseApiDate } from '@/utils/when';

function when(iso: string | null | undefined): string {
  const date = parseApiDate(iso);
  if (!date) return '';
  const delta = Date.now() - date.getTime();
  const minutes = Math.round(delta / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function categoryLabel(category: string): string {
  switch (category) {
    case 'guardian':
      return 'Family';
    case 'learning':
      return 'Learning';
    case 'calendar':
      return 'Calendar';
    case 'care':
      return 'Care';
    case 'safety':
      return 'Safety';
    case 'activity':
      return 'Today';
    default:
      return 'Update';
  }
}

export function NotificationsScreen() {
  const router = useRouter();
  const online = useOnline();
  const list = useNotifications();
  const mark = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const rows = list.data?.notifications ?? [];
  const unread = list.data?.unread_count ?? 0;

  useEffect(() => {
    void requestNotificationPermission()
      .then((granted) => {
        if (granted) void registerForPush();
      })
      .catch(() => undefined);
  }, []);

  const open = (row: AppNotification) => {
    if (!row.read) mark.mutate(row.id);
    const href = row.href?.startsWith('/') ? row.href : '/notifications';
    router.push(href as Href);
  };

  return (
    <Screen>
      <TopBar
        title="Notifications"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href))}
        rightLabel={unread > 0 ? 'Mark all read' : undefined}
        onRight={unread > 0 ? () => markAll.mutate() : undefined}
      />
      {!online ? <OfflineBanner onRetry={() => void list.refetch()} /> : null}
      <View style={{ marginTop: 8, flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notification settings"
          onPress={() => router.push('/settings/notifications' as Href)}
          hitSlop={8}>
          <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.accentDeep }}>Settings</Text>
        </Pressable>
      </View>
      {list.isPending && !list.data ? (
        <View style={{ marginTop: 16 }}>
          <SkeletonRows rows={4} />
        </View>
      ) : null}
      {list.isError && !list.data ? (
        <View style={{ marginTop: 16 }}>
          <ErrorState
            title="Notifications didn't load"
            body={
              online
                ? 'The notification list could not be loaded from the server. Try again in a moment.'
                : "You're offline. This list will show once it has loaded."
            }
            onRetry={() => void list.refetch()}
          />
        </View>
      ) : null}
      {list.data && rows.length === 0 ? (
        <View
          style={{
            marginTop: 18,
            padding: 18,
            borderRadius: 22,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
          }}>
          <Text style={{ ...geist('600'), fontSize: 17, color: parent.color.ink }}>You're all caught up</Text>
          <Text variant="t2" style={{ marginTop: 6 }}>
            Invites, reminders, care updates and safety alerts will land here.
          </Text>
        </View>
      ) : null}
      {rows.length > 0 ? (
        <View style={{ marginTop: 14 }}>
          <List>
            {rows.map((row, index) => (
              <Pressable
                key={row.id}
                accessibilityRole="button"
                accessibilityLabel={`${row.title}. ${row.body}`}
                onPress={() => open(row)}
                style={({ pressed }) => ({
                  paddingVertical: 14,
                  paddingHorizontal: 14,
                  borderBottomWidth: index === rows.length - 1 ? 0 : 1,
                  borderBottomColor: parent.color.border,
                  backgroundColor: pressed ? parent.color.surface2 : row.read ? 'transparent' : parent.color.accentSoft,
                  flexDirection: 'row',
                  gap: 12,
                })}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: parent.color.surface2,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Icon name="bell-reminder" size={20} color={parent.color.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 12, color: parent.color.ink3 }}>{categoryLabel(row.category)}</Text>
                  <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink, marginTop: 2 }}>{row.title}</Text>
                  {row.body ? (
                    <Text variant="t2" style={{ marginTop: 2 }}>
                      {row.body}
                    </Text>
                  ) : null}
                  <Text variant="t2" style={{ marginTop: 4 }}>
                    {when(row.created_at)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </List>
        </View>
      ) : null}
    </Screen>
  );
}
