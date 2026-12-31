/** Device IANA time zone for the games daily star day. */
export function deviceTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone && zone.trim()) return zone.trim();
  } catch {
    // Fall through to the default below.
  }
  return 'Asia/Kolkata';
}
