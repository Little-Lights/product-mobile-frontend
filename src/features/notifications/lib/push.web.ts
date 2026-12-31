import { isAllowedAppHref } from '@/session/public-path';

export async function ensureAndroidChannels(): Promise<void> {}

export async function notificationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  return 'undetermined';
}

export async function requestNotificationPermission(): Promise<boolean> {
  return false;
}

export async function registerForPush(): Promise<string | null> {
  return null;
}

export async function unregisterForPush(): Promise<void> {}

export function hrefFromNotification(data: Record<string, unknown> | undefined): string | null {
  const href = data?.href;
  return typeof href === 'string' && isAllowedAppHref(href) ? href : null;
}

export function notificationIdFrom(data: Record<string, unknown> | undefined): number | null {
  const value = data?.notification_id;
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  return null;
}
