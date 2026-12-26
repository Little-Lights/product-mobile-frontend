import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getNotificationPrefs,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  patchNotificationPrefs,
} from '@/api/endpoints/notifications';
import type { NotificationPrefs } from '@/api/schemas';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';

export function useNotifications(enabled = true) {
  const { status } = useSession();
  return useQuery({
    queryKey: keys.notifications,
    queryFn: ({ signal }) => listNotifications(signal),
    enabled: enabled && status === 'signed-in',
  });
}

export function useUnreadCount(enabled = true) {
  const { status } = useSession();
  return useQuery({
    queryKey: keys.notificationUnread,
    queryFn: ({ signal }) => getUnreadCount(signal),
    enabled: enabled && status === 'signed-in',
    refetchInterval: 30_000,
  });
}

export function useNotificationPrefs(enabled = true) {
  const { status } = useSession();
  return useQuery({
    queryKey: keys.notificationPrefs,
    queryFn: ({ signal }) => getNotificationPrefs(signal),
    enabled: enabled && status === 'signed-in',
  });
}

export function useMarkNotificationRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => markNotificationRead(id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.notifications });
      void client.invalidateQueries({ queryKey: keys.notificationUnread });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.notifications });
      void client.invalidateQueries({ queryKey: keys.notificationUnread });
    },
  });
}

export function usePatchNotificationPrefs() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<NotificationPrefs>) => patchNotificationPrefs(body),
    onSuccess: (next) => {
      client.setQueryData(keys.notificationPrefs, next);
    },
  });
}
