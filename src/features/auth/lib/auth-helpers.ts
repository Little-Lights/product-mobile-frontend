import { type Href, useRouter } from 'expo-router';

export function leave(router: ReturnType<typeof useRouter>, fallback: Href = '/(auth)/welcome' as Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

export function emailLooksValid(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 3 && trimmed.includes('@') && trimmed.includes('.');
}

export function formatResend(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
