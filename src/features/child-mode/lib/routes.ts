/** Routes the child may stay on while child mode is locked. */
export function isChildSpacePath(pathname: string): boolean {
  return pathname === '/child' || pathname.startsWith('/child/');
}

/** PIN and reset screens a grown-up uses to leave child mode. */
export function isChildUnlockPath(pathname: string): boolean {
  return pathname === '/handover/pin' || pathname === '/handover/forgot';
}

export function isChildModePath(pathname: string): boolean {
  return isChildSpacePath(pathname) || isChildUnlockPath(pathname);
}
