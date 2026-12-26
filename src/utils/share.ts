import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

export type SharePayload = {
  title?: string;
  message: string;
  url?: string;
};

export type ShareOutcome = 'shared' | 'copied' | 'dismissed' | 'failed';

function copyText(payload: SharePayload): string {
  const message = payload.message.trim();
  const url = payload.url?.trim() ?? '';
  if (url && message && !message.includes(url)) return `${message}\n${url}`;
  return message || url;
}

function isShareCancel(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function webShareUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url, typeof window !== 'undefined' ? window.location.href : undefined);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
  } catch {
    return undefined;
  }
  return undefined;
}

async function copyPayload(payload: SharePayload): Promise<ShareOutcome> {
  const text = copyText(payload);
  if (!text) return 'failed';
  try {
    const saved = await Clipboard.setStringAsync(text);
    return saved ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Opens the system share sheet, or copies the text when this browser has no share API. */
export async function shareContent(payload: SharePayload): Promise<ShareOutcome> {
  if (Platform.OS !== 'web') {
    try {
      const result = await Share.share({
        title: payload.title,
        message: payload.message,
        url: payload.url,
      });
      return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
    } catch {
      return 'dismissed';
    }
  }

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  if (canShare) {
    const url = webShareUrl(payload.url);
    try {
      await navigator.share({
        title: payload.title,
        text: payload.message,
        ...(url ? { url } : {}),
      });
      return 'shared';
    } catch (error) {
      if (isShareCancel(error)) return 'dismissed';
    }
  }

  return copyPayload(payload);
}

export function shareCopiedToast() {
  return { title: 'Copied to clipboard', tick: true as const };
}

export function shareFailedToast() {
  return { title: "Couldn't share this" };
}
