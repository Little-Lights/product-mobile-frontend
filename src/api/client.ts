import { z } from 'zod';

import {
  catalogueCacheKey,
  catalogueOnStatus,
  isCatalogueGet,
  readCatalogue,
  rememberCatalogue,
} from '@/api/catalogue-cache';
import { assertApiConfig } from '@/api/config';
import { ApiError, messageFor, rateLimitMessage } from '@/api/errors';

export type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
export type AuthMode = 'session' | 'none';

type Query = Record<string, string | number | boolean | undefined>;

export type RequestOptions<T> = {
  body?: unknown;
  form?: FormData;
  query?: Query;
  schema: z.ZodType<T>;
  auth?: AuthMode;
  idempotencyKey?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
};

type Call<T> = RequestOptions<T> & { auth: AuthMode; skipCatalogue?: boolean };

let onRevoked: () => void = () => undefined;
let onChildModeLocked: () => void = () => undefined;
let revoking = false;
let sessionRevoked = false;

export function markSessionLive(): void {
  sessionRevoked = false;
}

export function markSessionSignedOut(): void {
  sessionRevoked = true;
}

export function setSessionRevokedHandler(handler: () => void): void {
  onRevoked = handler;
}

export function setChildModeLockHandler(handler: () => void): void {
  onChildModeLocked = handler;
}

function pathOnly(path: string): string {
  return path.split('?')[0] ?? path;
}

function requestId(): string {
  return `ll-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function jitter(): number {
  return Math.floor(Math.random() * 200);
}

function abortError(): Error {
  const error = new Error('The request was aborted.');
  error.name = 'AbortError';
  return error;
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortError());
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function linkSignal(parent: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  done: () => void;
  timedOut: () => boolean;
} {
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);
  const onParentAbort = () => controller.abort();
  if (parent) {
    if (parent.aborted) controller.abort();
    else parent.addEventListener('abort', onParentAbort, { once: true });
  }
  return {
    signal: controller.signal,
    done: () => {
      clearTimeout(timer);
      parent?.removeEventListener('abort', onParentAbort);
    },
    timedOut: () => didTimeout,
  };
}

function buildUrl(path: string, query: Query | undefined): string {
  const base = assertApiConfig();
  const root = base.endsWith('/') ? base.slice(0, -1) : base;
  const suffix = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${root}${suffix}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function codeForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 413:
      return 'payload_too_large';
    case 429:
      return 'rate_limited';
    case 500:
      return 'internal_error';
    default:
      return status >= 500 ? 'internal_error' : 'error';
  }
}

function retryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 60_000);
  const when = Date.parse(header);
  if (Number.isNaN(when)) return undefined;
  return Math.min(Math.max(0, when - Date.now()), 60_000);
}

function readError(text: string): {
  detail?: string;
  fields?: Record<string, string>;
  code?: string;
  resendAfterSeconds?: number;
  payload?: Record<string, unknown>;
} {
  if (!text) return {};
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return {};
  }
  if (!json || typeof json !== 'object') return {};
  const record = json as Record<string, unknown>;
  const payload = record;
  const code = typeof record.code === 'string' ? record.code : undefined;
  const seconds = record.resend_after_seconds ?? record.retry_after_seconds;
  const resendAfterSeconds =
    typeof seconds === 'number' && Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : undefined;
  const detail = record.detail;
  if (typeof detail === 'string') return { detail, code, resendAfterSeconds, payload };
  if (!Array.isArray(detail)) return { code, resendAfterSeconds, payload };
  const fields: Record<string, string> = {};
  for (const item of detail) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const loc = row.loc;
    const msg = row.msg;
    if (!Array.isArray(loc) || typeof msg !== 'string') continue;
    const last = loc[loc.length - 1];
    if (typeof last !== 'string' && typeof last !== 'number') continue;
    const key = String(last);
    if (fields[key] === undefined) fields[key] = msg;
  }
  return { fields, code, resendAfterSeconds, payload };
}

function badResponse(status: number, id: string): ApiError {
  return new ApiError({
    status,
    code: 'bad_response',
    message: messageFor('bad_response'),
    requestId: id,
  });
}

async function revoke(): Promise<void> {
  if (revoking || sessionRevoked) return;
  revoking = true;
  sessionRevoked = true;
  try {
    onRevoked();
  } finally {
    revoking = false;
  }
}

function devLog(method: string, path: string, status: number, started: number, id: string): void {
  if (!__DEV__) return;
  console.info(`${method} ${pathOnly(path)} ${status} ${Date.now() - started} ${id}`);
}

async function send<T>(method: Method, path: string, options: Call<T>): Promise<T> {
  const id = requestId();
  const timeoutMs = options.timeoutMs ?? (options.form ? 60_000 : __DEV__ ? 120_000 : 15_000);
  const linked = linkSignal(options.signal, timeoutMs);
  const started = Date.now();
  const headers = new Headers();
  headers.set('Accept', 'application/json');
  headers.set('X-Request-ID', id);
  if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);
  const catalogue = !options.skipCatalogue && isCatalogueGet(method, path);
  const cacheKey = catalogueCacheKey(options.auth, path);
  const cached = catalogue ? readCatalogue(cacheKey) : undefined;
  if (cached) headers.set('If-None-Match', cached.etag);
  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }
  try {
    const response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body,
      credentials: 'include',
      signal: linked.signal,
    });
    devLog(method, path, response.status, started, id);
    const catalogueStatus = catalogue ? catalogueOnStatus(response.status, cached !== undefined) : 'pass';
    if (catalogueStatus === 'reuse' && cached) return cached.body as T;
    if (catalogueStatus === 'refetch') {
      return send(method, path, { ...options, skipCatalogue: true });
    }
    const text = response.status === 204 ? '' : await response.text();
    if (response.status >= 200 && response.status < 300) {
      if (options.auth === 'session') sessionRevoked = false;
      if (response.status === 204 || text === '') {
        const parsed = options.schema.safeParse(null);
        if (!parsed.success) throw badResponse(response.status, id);
        return parsed.data;
      }
      let json: unknown;
      try {
        json = JSON.parse(text) as unknown;
      } catch {
        throw badResponse(response.status, id);
      }
      const parsed = options.schema.safeParse(json);
      if (!parsed.success) throw badResponse(response.status, id);
      const etag = response.headers.get('etag');
      if (catalogueStatus === 'save' && etag) rememberCatalogue(cacheKey, etag, parsed.data);
      return parsed.data;
    }
    const failure = readError(text);
    const code = failure.code ?? codeForStatus(response.status);
    const headerWait = response.status === 429 ? retryAfterMs(response.headers.get('Retry-After')) : undefined;
    const waitMs = headerWait ?? (failure.resendAfterSeconds !== undefined ? failure.resendAfterSeconds * 1000 : undefined);
    throw new ApiError({
      status: response.status,
      code,
      message: code === 'rate_limited' ? rateLimitMessage(waitMs) : messageFor(code, failure.detail),
      fields: failure.fields,
      requestId: id,
      retryAfterMs: waitMs,
      resendAfterSeconds: failure.resendAfterSeconds,
      payload: failure.payload,
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (options.signal?.aborted || (isAbort(error) && !linked.timedOut())) throw abortError();
    devLog(method, path, 0, started, id);
    throw new ApiError({ status: 0, code: 'offline', message: messageFor('offline'), requestId: id });
  } finally {
    linked.done();
  }
}

function canRetry(method: Method, idempotencyKey: string | undefined, error: unknown): boolean {
  if (isAbort(error) || !(error instanceof ApiError)) return false;
  const safe = method === 'GET' || Boolean(idempotencyKey);
  if (!safe) return false;
  return (
    error.code === 'offline' ||
    error.status === 429 ||
    error.status === 500 ||
    error.status === 502 ||
    error.status === 503 ||
    error.status === 504
  );
}

async function sendWithRetries<T>(method: Method, path: string, options: Call<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await send(method, path, options);
    } catch (error) {
      if (attempt === 2 || !canRetry(method, options.idempotencyKey, error)) throw error;
      const pause =
        error instanceof ApiError && error.retryAfterMs !== undefined
          ? error.retryAfterMs
          : 500 * 2 ** attempt + jitter();
      await wait(pause, options.signal);
    }
  }
  throw new ApiError({ status: 0, code: 'offline', message: messageFor('offline') });
}

async function dispatch<T>(method: Method, path: string, options: Call<T>): Promise<T> {
  try {
    return await sendWithRetries(method, path, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && options.auth === 'session') {
      await revoke();
      throw new ApiError({
        status: 401,
        code: 'session_revoked',
        message: messageFor('session_revoked'),
        requestId: error.requestId,
        payload: error.payload,
      });
    }
    if (error instanceof ApiError && error.code === 'child_mode') {
      onChildModeLocked();
    }
    throw error;
  }
}

export function apiFetch<T>(method: Method, path: string, options: RequestOptions<T>): Promise<T> {
  return dispatch(method, path, { ...options, auth: options.auth ?? 'session' });
}

export const request = apiFetch;
