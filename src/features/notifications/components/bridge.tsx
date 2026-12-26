import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { markNotificationRead } from '@/api/endpoints/notifications';
import {
  hrefFromNotification,
  notificationIdFrom,
  registerForPush,
} from '@/features/notifications/lib/push';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';

function dataOf(response: Notifications.NotificationResponse | null | undefined): Record<string, unknown> | undefined {
  const data = response?.notification.request.content.data;
  if (!data || typeof data !== 'object') return undefined;
  return data as Record<string, unknown>;
}

export function NotificationBridge() {
  // useLastNotificationResponse is iOS/Android only. Calling it on web throws
  // because ExpoNotifications.getLastNotificationResponse is not implemented.
  if (Platform.OS === 'web') return null;
  return <NativeNotificationBridge />;
}

function NativeNotificationBridge() {
  const router = useRouter();
  const client = useQueryClient();
  const { status, childMode, ready } = useSession();
  const handled = useRef('');
  const last = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!ready || status !== 'signed-in' || childMode) return;
    void registerForPush();
  }, [childMode, ready, status]);

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(() => {
      void client.invalidateQueries({ queryKey: keys.notifications });
      void client.invalidateQueries({ queryKey: keys.notificationUnread });
    });
    return () => received.remove();
  }, [client]);

  useEffect(() => {
    if (!ready || status !== 'signed-in' || childMode) return;
    const data = dataOf(last);
    const key = last?.notification.request.identifier ?? '';
    if (!key || handled.current === key) return;
    handled.current = key;
    const id = notificationIdFrom(data);
    if (id) void markNotificationRead(id).catch(() => undefined);
    void client.invalidateQueries({ queryKey: keys.notifications });
    void client.invalidateQueries({ queryKey: keys.notificationUnread });
    const href = hrefFromNotification(data) ?? '/notifications';
    router.push(href as Href);
  }, [childMode, client, last, ready, router, status]);

  return null;
}
