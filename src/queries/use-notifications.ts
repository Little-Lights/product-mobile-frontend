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

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: keys.notifications,
    queryFn: ({ signal }) => listNotifications(signal),
    enabled,
  });
}

export function useUnreadCount(enabled = true) {
  return useQuery({
    queryKey: keys.notificationUnread,
    queryFn: ({ signal }) => getUnreadCount(signal),
    enabled,
    refetchInterval: 30_000,
  });
}

export function useNotificationPrefs(enabled = true) {
  return useQuery({
    queryKey: keys.notificationPrefs,
    queryFn: ({ signal }) => getNotificationPrefs(signal),
    enabled,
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
