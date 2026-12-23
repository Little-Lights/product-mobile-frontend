import { apiFetch } from '@/api/client';
import { ROUTES } from '@/api/ROUTES';
import { messageSchema, pushTokenSchema } from '@/api/schemas';

export function registerPushToken(
  body: { token: string; device_id?: string; platform?: 'ios' | 'android' | 'web' },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.push.tokens.path, { body, schema: pushTokenSchema, signal });
}

export function unregisterPushToken(token: string, signal?: AbortSignal) {
  return apiFetch('DELETE', ROUTES.push.tokensDelete.path, {
    body: { token },
    schema: messageSchema,
    signal,
  });
}
