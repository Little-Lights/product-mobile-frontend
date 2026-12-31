import { apiFetch } from '@/api/client';
import { ROUTES } from '@/api/ROUTES';
import { authResultSchema, emailStartResultSchema, grownUpResetSentSchema, grownUpResetVerifySchema, messageSchema } from '@/api/schemas';

export function startEmail(input: { email: string }, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.emailStart.path, {
    auth: 'none',
    body: input,
    schema: emailStartResultSchema,
    signal,
  });
}

export function verifyEmail(
  input: { email: string; code: string; name?: string; invitation_code?: string },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.auth.emailVerify.path, {
    auth: 'none',
    body: input,
    schema: authResultSchema,
    signal,
  });
}

export function logout(signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.logout.path, {
    schema: messageSchema,
    signal,
  });
}

/** Forgotten grown-up code: email a 6-digit code to the signed-in parent. */
export function sendGrownUpResetCode(signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.grownUpResetSend.path, {
    body: {},
    schema: grownUpResetSentSchema,
    signal,
  });
}

/** Check the emailed code. The new grown-up code itself never leaves the phone. */
export function verifyGrownUpResetCode(code: string, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.grownUpResetVerify.path, {
    body: { code },
    schema: grownUpResetVerifySchema,
    signal,
  });
}
