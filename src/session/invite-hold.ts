export type HeldInvite = {
  code: string;
  state: string;
  inviterName: string;
  childName: string;
  role: string;
  label: string;
  emailMasked: string;
  flagsKnown: boolean;
  canDay: boolean;
  canNotes: boolean;
  canCalmPlan: boolean;
  canPassport: boolean;
  canDocuments: boolean;
};

let held: HeldInvite | null = null;

export function holdInvite(next: HeldInvite): void {
  held = next;
}

export function peekInvite(): HeldInvite | null {
  return held;
}

export function clearInvite(): void {
  held = null;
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
