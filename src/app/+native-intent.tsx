/** littlelights://i/<code> arrives as host "i" plus the code. Send it to /i/[code]. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const raw = path.trim();
    if (!raw) return path;
    const withScheme = raw.includes('://') ? raw : `littlelights://${raw.replace(/^\/+/, '')}`;
    const url = new URL(withScheme);
    const fromPath = url.pathname.startsWith('/i/') ? url.pathname.slice(3) : '';
    const hostIsCode = url.hostname === 'i' || url.host === 'i';
    const code = (hostIsCode ? url.pathname.replace(/^\//, '') : fromPath).replace(/^\//, '');
    if (code && /^[A-Za-z0-9_-]{4,64}$/.test(code)) return `/i/${encodeURIComponent(code)}`;
  } catch {
    return path;
  }
  return path;
}
