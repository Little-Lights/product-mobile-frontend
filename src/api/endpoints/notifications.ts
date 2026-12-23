import { apiFetch } from '@/api/client';
import { ApiError } from '@/api/errors';
import { pathId } from '@/api/ids';
import { ROUTES } from '@/api/ROUTES';
import {
  notificationListSchema,
  notificationPrefsSchema,
  notificationSchema,
  unreadCountSchema,
  type NotificationPrefs,
} from '@/api/schemas';

const DEFAULT_PREFS: NotificationPrefs = {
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

function missingRoute(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export async function listNotifications(signal?: AbortSignal) {
  try {
    return await apiFetch('GET', ROUTES.notifications.list.path, {
      schema: notificationListSchema,
      query: { limit: 50 },
      signal,
    });
  } catch (error) {
    if (missingRoute(error)) return { notifications: [], unread_count: 0 };
    throw error;
  }
}

export async function getUnreadCount(signal?: AbortSignal) {
  try {
    return await apiFetch('GET', ROUTES.notifications.unread.path, { schema: unreadCountSchema, signal });
  } catch (error) {
    if (missingRoute(error)) return { unread_count: 0 };
    throw error;
  }
}

export function markNotificationRead(id: number, signal?: AbortSignal) {
  const path = ROUTES.notifications.read.path.replace('{notification_id}', pathId(id));
  return apiFetch('POST', path, { schema: notificationSchema, signal });
}

export function markAllNotificationsRead(signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.notifications.readAll.path, { schema: unreadCountSchema, signal });
}

export async function getNotificationPrefs(signal?: AbortSignal) {
  try {
    return await apiFetch('GET', ROUTES.notifications.prefs.path, { schema: notificationPrefsSchema, signal });
  } catch (error) {
    if (missingRoute(error)) return DEFAULT_PREFS;
    throw error;
  }
}

export async function patchNotificationPrefs(body: Partial<NotificationPrefs>, signal?: AbortSignal) {
  try {
    return await apiFetch('PATCH', ROUTES.notifications.prefsPatch.path, {
      body,
      schema: notificationPrefsSchema,
      signal,
    });
  } catch (error) {
    if (missingRoute(error)) return { ...DEFAULT_PREFS, ...body };
    throw error;
  }
}
