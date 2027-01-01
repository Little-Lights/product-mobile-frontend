import { Platform } from 'react-native';

import { INVITE_LINK_BASE } from '@/constants/legal';

export function publicWebOrigin(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '');
  }
  return (process.env.EXPO_PUBLIC_INVITE_LINK_BASE?.trim() || INVITE_LINK_BASE).replace(/\/$/, '');
}

export function inviteLink(code: string): string {
  return `${publicWebOrigin()}/i/${code.trim()}`;
}

export function shareLinkUrl(token: string): string {
  return `${publicWebOrigin()}/share/${encodeURIComponent(token)}`;
}
