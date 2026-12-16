/** Greetings use the first word of the one name field. */
export function firstWord(name: string | null | undefined): string {
  const trimmed = name?.trim() ?? '';
  if (!trimmed) return '';
  return trimmed.split(/\s+/)[0] ?? trimmed;
}
