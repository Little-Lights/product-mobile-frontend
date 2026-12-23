import { assertApiConfig } from '@/api/config';

/** A stored path or a full URL the image component can load. Illustrated stand-ins stay local. */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path || path.endsWith('default.jpeg')) return null;
  if (/^https?:\/\//i.test(path)) return path;
  try {
    const base = assertApiConfig();
    return `${base}${path.startsWith('/') ? path : `/${path}`}`;
  } catch {
    return null;
  }
}
