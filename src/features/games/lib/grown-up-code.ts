import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * The grown-up code for Hand to Rick.
 *
 * Only a salted hash of the 4-digit code is saved, on this phone. The code is
 * never sent to the server. Native uses expo-secure-store; web uses
 * localStorage (expo-secure-store is not available there).
 *
 * Wrong tries are counted here too: after 3 wrong tries, checks are blocked
 * for 30 seconds.
 */

const CODE_KEY = 'll.grownUpCode';
const TRIES_KEY = 'll.grownUpCodeTries';

export const MAX_WRONG_TRIES = 3;
export const LOCK_SECONDS = 30;

type StoredCode = { v: 1; salt: string; hash: string };
type StoredTries = { fails: number; lockedUntil: number };

export type CheckResult =
  | { ok: true }
  | { ok: false; locked: false; triesLeft: number }
  | { ok: false; locked: true; secondsLeft: number };

async function readRaw(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeRaw(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteRaw(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Already gone.
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Already gone.
  }
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) {
    c.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/* Small SHA-256 so the hash works the same on native and web without a new dependency. */
function sha256(message: string): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
    0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
    0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
    0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
    0xc67178f2,
  ];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const bytes: number[] = [];
  for (let i = 0; i < message.length; i += 1) {
    const code = message.charCodeAt(i);
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
  }
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i -= 1) bytes.push(Math.floor(bitLen / 2 ** (i * 8)) & 0xff);

  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const w = new Array<number>(64);
  for (let chunk = 0; chunk < bytes.length; chunk += 64) {
    for (let i = 0; i < 16; i += 1) {
      const j = chunk + i * 4;
      w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return H.map((x) => x.toString(16).padStart(8, '0')).join('');
}

function hashCode(salt: string, code: string): string {
  // Stretch a little so a copied hash is not instant to try against 10,000 codes.
  let out = sha256(`${salt}:${code}`);
  for (let i = 0; i < 2000; i += 1) out = sha256(`${salt}:${out}`);
  return out;
}

function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readStored(): Promise<StoredCode | null> {
  const raw = await readRaw(CODE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredCode>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return { v: 1, salt: parsed.salt, hash: parsed.hash };
    }
  } catch {
    // Unreadable: treat as no code.
  }
  return null;
}

async function readTries(): Promise<StoredTries> {
  const raw = await readRaw(TRIES_KEY);
  if (!raw) return { fails: 0, lockedUntil: 0 };
  try {
    const parsed = JSON.parse(raw) as Partial<StoredTries>;
    return {
      fails: typeof parsed.fails === 'number' ? parsed.fails : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : 0,
    };
  } catch {
    return { fails: 0, lockedUntil: 0 };
  }
}

export function isFourDigits(code: string): boolean {
  return /^\d{4}$/.test(code);
}

/** True when a grown-up code has been set on this phone. */
export async function hasCode(): Promise<boolean> {
  return (await readStored()) != null;
}

/** Save a new 4-digit grown-up code (replaces any old one) and clear wrong tries. */
export async function setCode(code: string): Promise<void> {
  if (!isFourDigits(code)) throw new Error('The grown-up code must be 4 digits.');
  const salt = randomSalt();
  const stored: StoredCode = { v: 1, salt, hash: hashCode(salt, code) };
  await writeRaw(CODE_KEY, JSON.stringify(stored));
  await deleteRaw(TRIES_KEY);
}

/** Seconds left of the wrong-try block, or 0 when checks are allowed. */
export async function lockedSecondsLeft(): Promise<number> {
  const tries = await readTries();
  const left = tries.lockedUntil - Date.now();
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

/** Check a typed code. Counts wrong tries and blocks for 30 seconds after 3. */
export async function checkCode(code: string): Promise<CheckResult> {
  const stored = await readStored();
  const tries = await readTries();
  const now = Date.now();
  if (tries.lockedUntil > now) {
    return { ok: false, locked: true, secondsLeft: Math.ceil((tries.lockedUntil - now) / 1000) };
  }
  if (stored && isFourDigits(code) && sameHash(hashCode(stored.salt, code), stored.hash)) {
    await deleteRaw(TRIES_KEY);
    return { ok: true };
  }
  // A finished block starts the count again.
  const fails = (tries.lockedUntil > 0 ? 0 : tries.fails) + 1;
  if (fails >= MAX_WRONG_TRIES) {
    await writeRaw(TRIES_KEY, JSON.stringify({ fails, lockedUntil: now + LOCK_SECONDS * 1000 }));
    return { ok: false, locked: true, secondsLeft: LOCK_SECONDS };
  }
  await writeRaw(TRIES_KEY, JSON.stringify({ fails, lockedUntil: 0 }));
  return { ok: false, locked: false, triesLeft: MAX_WRONG_TRIES - fails };
}

/** Remove the grown-up code and its wrong-try count from this phone. */
export async function clearCode(): Promise<void> {
  await deleteRaw(CODE_KEY);
  await deleteRaw(TRIES_KEY);
}

/*
 * After the emailed reset code is checked, the parent may set a new code once.
 * This flag lives only in memory, so a restart asks for the email code again.
 */
let resetAllowed = false;

export function allowCodeReset(): void {
  resetAllowed = true;
}

export function consumeCodeReset(): boolean {
  const allowed = resetAllowed;
  resetAllowed = false;
  return allowed;
}

export function isCodeResetAllowed(): boolean {
  return resetAllowed;
}
