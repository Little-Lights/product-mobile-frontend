import { assertNever } from '@/utils/assert-never';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;
  readonly requestId?: string;
  readonly retryAfterMs?: number;
  readonly resendAfterSeconds?: number;
  readonly payload?: Record<string, unknown>;

  constructor(input: {
    status: number;
    code: string;
    message: string;
    fields?: Record<string, string>;
    requestId?: string;
    retryAfterMs?: number;
    resendAfterSeconds?: number;
    payload?: Record<string, unknown>;
  }) {
    super(input.message);
    this.name = 'ApiError';
    this.status = input.status;
    this.code = input.code;
    this.fields = input.fields;
    this.requestId = input.requestId;
    this.retryAfterMs = input.retryAfterMs;
    this.resendAfterSeconds = input.resendAfterSeconds;
    this.payload = input.payload;
  }
}

export function isOffline(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === 'offline';
}

export function isPermissionDenied(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 403 && error.code === 'permission_denied';
}

const COPY = {
  offline: "You're offline. We'll keep trying.",
  rate_limited: 'Too many tries. Please wait a minute and try again.',
  code_locked: 'That code has stopped working. Ask for a new one.',
  invalid_code: "That code doesn't match. Use the code from our newest email, or get a new one.",
  wrong_code: "That code isn't right.",
  code_expired: 'That code is too old. Send a new one.',
  resend_too_soon: 'Please wait a moment, then send another code.',
  too_many_attempts: 'Too many wrong codes. Ask for a new one.',
  email_failed: "We couldn't send the email. Please try again.",
  invite_expired: 'This invite has expired',
  invite_used: 'That invite has already been used.',
  reauth_required: 'Please sign in again.',
  session_revoked: 'Please sign in again.',
  not_enough_coins: 'Not enough coins in the jar for that.',
  idempotency_conflict: 'That one was already sent. Nothing else was changed.',
  internal_error: 'Something went wrong. Please try again.',
  bad_response: 'Something went wrong. Please try again.',
  unauthorized: 'Please sign in again.',
  permission_denied: 'This section is turned off for your account.',
} as const;

type CopyCode = keyof typeof COPY;

function isCopyCode(code: string): code is CopyCode {
  return code in COPY;
}

function copyFor(code: CopyCode): string {
  switch (code) {
    case 'offline':
      return COPY.offline;
    case 'rate_limited':
      return COPY.rate_limited;
    case 'code_locked':
      return COPY.code_locked;
    case 'invalid_code':
      return COPY.invalid_code;
    case 'wrong_code':
      return COPY.wrong_code;
    case 'code_expired':
      return COPY.code_expired;
    case 'resend_too_soon':
      return COPY.resend_too_soon;
    case 'too_many_attempts':
      return COPY.too_many_attempts;
    case 'email_failed':
      return COPY.email_failed;
    case 'invite_expired':
      return COPY.invite_expired;
    case 'invite_used':
      return COPY.invite_used;
    case 'reauth_required':
      return COPY.reauth_required;
    case 'session_revoked':
      return COPY.session_revoked;
    case 'not_enough_coins':
      return COPY.not_enough_coins;
    case 'idempotency_conflict':
      return COPY.idempotency_conflict;
    case 'internal_error':
      return COPY.internal_error;
    case 'bad_response':
      return COPY.bad_response;
    case 'unauthorized':
      return COPY.unauthorized;
    case 'permission_denied':
      return COPY.permission_denied;
    default:
      return assertNever(code);
  }
}

export function rateLimitMessage(retryAfterMs?: number): string {
  if (!retryAfterMs || retryAfterMs <= 0) return 'Too many tries. Please wait and try again.';
  const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  if (seconds < 90) return `Too many tries. Please wait ${seconds} seconds and try again.`;
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  if (minutes === 1) return 'Too many tries. Please wait a minute and try again.';
  return `Too many tries. Please wait ${minutes} minutes and try again.`;
}

export function messageFor(code: string, detail?: string): string {
  if (isCopyCode(code)) return copyFor(code);
  const sentence = detail?.trim();
  if (sentence) return sentence;
  return COPY.internal_error;
}
