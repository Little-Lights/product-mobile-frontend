import { limits } from '@/api/limits';

const SIX = /^\d{6}$/;
const EIGHT = /^[A-Z0-9]{8}$/;

/**
 * The live backend issues a 6-digit code. An 8-character code is accepted so a
 * pasted longer code can still be previewed. Spaces and a single dash are ignored.
 */
export function normalizeInviteCode(raw: string): string | null {
  const code = raw.replace(/[\s-]/g, '').toUpperCase();
  if (code.length > limits.inviteCode.acceptMax) return null;
  if (SIX.test(code) || EIGHT.test(code)) return code;
  return null;
}
