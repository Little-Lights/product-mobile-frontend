import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  loadShares,
  revokeShare,
  shareStatusLine,
  updateShareLink,
  useLighthouseShares,
  type ShareExpiry,
  type ShareRecord,
  type ShareSectionKey,
} from '@/features/care/lighthouse-store';
import { keys } from '@/queries/keys';
import { useOnline } from '@/queries/use-online';
import { readDeviceJson, writeDeviceJson } from '@/session/device-json';
import { useSession } from '@/session/SessionProvider';

export type CareSharingSettings = {
  faceIdCare: boolean;
  lockScreenMedical: boolean;
  previewAsCarer: boolean;
  simulateOffline: boolean;
};

const SETTINGS_KEY = 'll.care.sharing';

const DEFAULT_SETTINGS: CareSharingSettings = {
  faceIdCare: true,
  lockScreenMedical: true,
  previewAsCarer: false,
  simulateOffline: false,
};

let settingsMemory: CareSharingSettings | null = null;

export async function loadSharingSettings(): Promise<CareSharingSettings> {
  if (settingsMemory) return settingsMemory;
  const stored = await readDeviceJson<Partial<CareSharingSettings>>(SETTINGS_KEY);
  settingsMemory = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  return settingsMemory;
}

export async function saveSharingSettings(next: CareSharingSettings): Promise<CareSharingSettings> {
  settingsMemory = next;
  await writeDeviceJson(SETTINGS_KEY, next);
  return next;
}

export function peekSharingSettings(): CareSharingSettings {
  return settingsMemory ?? DEFAULT_SETTINGS;
}

export function useSharingSettings() {
  return useQuery({
    queryKey: keys.careSharing,
    queryFn: loadSharingSettings,
  });
}

export function useSaveSharingSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveSharingSettings,
    onSuccess: (settings) => {
      client.setQueryData(keys.careSharing, settings);
    },
  });
}

export function useCareOnline(): boolean {
  const online = useOnline();
  const settings = useSharingSettings();
  return online && !(settings.data?.simulateOffline ?? false);
}

export function activeShares(shares: ShareRecord[] | undefined): ShareRecord[] {
  return (shares ?? []).filter((share) => !share.revoked);
}

export function safetySubtitle(shares: ShareRecord[] | undefined, faceIdCare: boolean): string {
  const count = activeShares(shares).length;
  const links = `${count} active share ${count === 1 ? 'link' : 'links'}`;
  return `${links} · Face ID ${faceIdCare ? 'on' : 'off'}`;
}

export function useSafetySummary() {
  const shares = useLighthouseShares();
  const settings = useSharingSettings();
  return {
    shares: shares.data ?? [],
    settings: settings.data ?? DEFAULT_SETTINGS,
    subtitle: shares.isError
      ? `Share links didn't load · Face ID ${(settings.data?.faceIdCare ?? true) ? 'on' : 'off'}`
      : safetySubtitle(shares.data, settings.data?.faceIdCare ?? true),
    loading: shares.isLoading || settings.isLoading,
    failed: shares.isError,
  };
}

export function useRevokeShare() {
  const client = useQueryClient();
  const { activeChild } = useSession();
  return useMutation({
    mutationFn: (id: string) => revokeShare(activeChild?.id ?? 0, id),
    onSuccess: (shares) => {
      if (activeChild) client.setQueryData(keys.lighthouseShares(activeChild.id), shares);
    },
  });
}

export function useUpdateShare() {
  const client = useQueryClient();
  const { activeChild } = useSession();
  return useMutation({
    mutationFn: ({
      id,
      recipient,
      expiry,
      sections,
    }: {
      id: string;
      recipient?: string;
      expiry?: ShareExpiry;
      sections?: Record<ShareSectionKey, boolean>;
    }) => updateShareLink(activeChild?.id ?? 0, id, { recipient, expiry, sections }),
    onSuccess: (shares) => {
      if (activeChild) client.setQueryData(keys.lighthouseShares(activeChild.id), shares);
    },
  });
}

export async function ensureShares(childId: number): Promise<ShareRecord[]> {
  return loadShares(childId);
}

export { shareStatusLine };
