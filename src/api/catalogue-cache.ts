/** In-memory ETags for catalogue GETs. Never written to disk: the body can hold a signed URL. */

type Entry = { etag: string; body: unknown };

const stored = new Map<string, Entry>();

export function isCatalogueGet(method: string, path: string): boolean {
  if (method !== 'GET') return false;
  const bare = path.split('?')[0] ?? path;
  if (bare === '/api/learning/skills') return true;
  if (bare === '/api/learning/categories') return true;
  if (bare === '/api/learning/library') return true;
  if (/^\/api\/learning\/skills\/\d+$/.test(bare)) return true;
  if (/^\/api\/game\/skill\/\d+$/.test(bare)) return true;
  return false;
}

export function catalogueCacheKey(auth: string, path: string): string {
  return `${auth} ${path}`;
}

export function readCatalogue(key: string): Entry | undefined {
  return stored.get(key);
}

export function rememberCatalogue(key: string, etag: string, body: unknown): void {
  stored.set(key, { etag, body });
}

export function catalogueOnStatus(status: number, hasStored: boolean): 'reuse' | 'refetch' | 'save' | 'pass' {
  if (status === 304) return hasStored ? 'reuse' : 'refetch';
  if (status >= 200 && status < 300) return 'save';
  return 'pass';
}
