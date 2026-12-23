import { limits } from '@/api/limits';

const SIX = /^\d{6}$/;
const EIGHT = /^[A-Z0-9]{8}$/;
const LL = /^LL\d{4}$/;

/**
 * New invites use LL-XXXX. Legacy 6-digit and 8-character codes still work.
 * Spaces, hyphens, and letter case are ignored.
 */
export function normalizeInviteCode(raw: string): string | null {
  const compact = raw.replace(/[\s-]/g, '').toUpperCase();
  if (!compact || compact.length > limits.inviteCode.acceptMax) return null;
  if (LL.test(compact)) return `LL-${compact.slice(2)}`;
  if (SIX.test(compact) || EIGHT.test(compact)) return compact;
  return null;
}
