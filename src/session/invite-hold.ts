import { readDeviceJson, writeDeviceJson } from '@/session/device-json';

export type HeldInvite = {
  code: string;
  state: string;
  inviterName: string;
  childName: string;
  role: string;
  label: string;
  emailMasked: string;
  expiresAt?: string;
  flagsKnown: boolean;
  canDay: boolean;
  canNotes: boolean;
  canCalmPlan: boolean;
  canPassport: boolean;
  canDocuments: boolean;
};

const HOLD_KEY = 'll.heldInvite';

let held: HeldInvite | null = null;
let restored = false;

export function holdInvite(next: HeldInvite): void {
  held = next;
  void writeDeviceJson(HOLD_KEY, next);
}

export function peekInvite(): HeldInvite | null {
  return held;
}

export function clearInvite(): void {
  held = null;
  void writeDeviceJson(HOLD_KEY, null);
}

export async function restoreInviteHold(): Promise<HeldInvite | null> {
  if (restored) return held;
  restored = true;
  const stored = await readDeviceJson<HeldInvite | null>(HOLD_KEY);
  if (stored?.code) held = stored;
  return held;
}

/** The preview only returns a mask (`a***@domain`). Block an obvious mismatch before we send a code. */
export function emailMatchesHint(email: string, hint: string): boolean {
  const mask = hint.trim().toLowerCase();
  if (!mask.includes('@')) return true;
  const [local, domain] = email.trim().toLowerCase().split('@');
  const [hintLocal, hintDomain] = mask.split('@');
  if (!local || !domain || !hintDomain) return true;
  if (domain !== hintDomain) return false;
  const first = (hintLocal ?? '').replace(/\*/g, '').replace(/•/g, '');
  if (first && !local.startsWith(first)) return false;
  return true;
}
