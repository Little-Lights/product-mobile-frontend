import { apiFetch } from '@/api/client';
import { ROUTES } from '@/api/ROUTES';
import { authResultSchema, childModeSchema, emailStartResultSchema, messageSchema, pinCodeSentSchema, pinResultSchema } from '@/api/schemas';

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

export function enterChildMode(childId: number, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.childMode.path, {
    body: { child_id: childId },
    schema: childModeSchema,
    signal,
  });
}

export function getChildMode(signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.auth.childModeGet.path, {
    schema: childModeSchema,
    signal,
  });
}

export function exitChildMode(pin: string, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.childModeExit.path, {
    body: { pin },
    schema: childModeSchema,
    signal,
  });
}

export function getChildPin(childId?: number, signal?: AbortSignal) {
  return apiFetch('GET', ROUTES.auth.childPinGet.path, {
    query: childId ? { child_id: childId } : undefined,
    schema: pinResultSchema,
    signal,
  });
}

export function setChildPin(input: { pin: string; child_id?: number }, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.childPinSet.path, {
    body: input,
    schema: pinResultSchema,
    signal,
  });
}

export function verifyChildPin(input: { pin: string; child_id?: number }, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.childPinVerify.path, {
    body: input,
    schema: pinResultSchema,
    signal,
  });
}

export function changeChildPin(
  input: { current_pin: string; new_pin: string; child_id?: number },
  signal?: AbortSignal,
) {
  return apiFetch('POST', ROUTES.auth.childPinChange.path, {
    body: input,
    schema: pinResultSchema,
    signal,
  });
}

export function startPinReset(childId?: number, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.childPinForgotStart.path, {
    body: childId ? { child_id: childId } : {},
    schema: pinCodeSentSchema,
    signal,
  });
}

export function verifyPinReset(code: string, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.childPinForgotVerify.path, {
    body: { code },
    schema: pinResultSchema,
    signal,
  });
}

export function confirmPinReset(input: { code: string; new_pin: string; child_id?: number }, signal?: AbortSignal) {
  return apiFetch('POST', ROUTES.auth.childPinForgotReset.path, {
    body: input,
    schema: pinResultSchema,
    signal,
  });
}
