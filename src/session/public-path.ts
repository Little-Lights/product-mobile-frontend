const PUBLIC_PATHS = new Set([
  '/',
  '/welcome',
  '/email',
  '/email-code',
  '/join',
  '/who',
  '/ask',
  '/waiting',
  '/sent',
  '/expired',
]);

export function normalizePathname(pathname: string): string {
  const stripped = pathname.replace(/\/\([^/]+\)/g, '');
  return stripped || '/';
}

export function isPublicPath(pathname: string): boolean {
  const path = normalizePathname(pathname);
  if (PUBLIC_PATHS.has(path)) return true;
  if (path.startsWith('/i/')) return true;
  if (path.startsWith('/share/')) return true;
  return false;
}

const ALLOWED_PREFIXES = [
  '/today',
  '/learn',
  '/care',
  '/family',
  '/settings',
  '/profile',
  '/notifications',
  '/add',
  '/item/',
  '/visit/',
  '/together/',
  '/moment',
  '/i/',
  '/share/',
  '/your-name',
  '/hi',
  '/privacy',
  '/about',
  '/story',
  '/loves',
  '/talk',
  '/practice',
  '/ready',
  '/join',
  '/who',
  '/ask',
  '/waiting',
  '/sent',
  '/expired',
  '/welcome',
  '/email',
  '/email-code',
  '/(tabs)/',
  '/(setup)/',
  '/(auth)/',
  '/(invite)/',
];

function matchesPrefix(href: string, prefix: string): boolean {
  if (prefix.endsWith('/')) return href.startsWith(prefix);
  return href === prefix || href.startsWith(`${prefix}/`);
}

export function isAllowedAppHref(href: string): boolean {
  if (!href.startsWith('/') || href.startsWith('//') || href.includes('://')) return false;
  const path = normalizePathname(href.split('?')[0] ?? href);
  if (path === '/' || path === '/notifications' || path === '/moment') return true;
  return ALLOWED_PREFIXES.some((prefix) => matchesPrefix(path, prefix) || matchesPrefix(href, prefix));
}
