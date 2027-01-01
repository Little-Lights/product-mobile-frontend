import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform, TurboModuleRegistry } from 'react-native';

const MISSING_URL = 'Set EXPO_PUBLIC_API_URL in .env';
/** Store and TestFlight builds cannot read the gitignored .env file. */
const PRODUCTION_API_URL = 'https://product-backend-82ea.onrender.com';

export function configuredApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';
  if (fromEnv) return fromEnv;
  return __DEV__ ? '' : PRODUCTION_API_URL;
}

export type DevRuntime = {
  platform: string;
  physicalDevice: boolean;
  /** Host the running bundle was loaded from, without a port. */
  packagerHost?: string;
  /** Browser hostname. Only set on web. */
  pageHost?: string;
};

function octet(part: string): number | undefined {
  if (!/^\d{1,3}$/.test(part)) return undefined;
  const value = Number(part);
  if (!Number.isInteger(value) || value < 0 || value > 255) return undefined;
  return value;
}

/** Dev-only http:// hosts: localhost, 127.0.0.1, 10.0.2.2, and private LAN ranges. */
function devHttpHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '10.0.2.2') return true;
  const parts = host.split('.');
  if (parts.length !== 4) return false;
  const a = octet(parts[0] ?? '');
  const b = octet(parts[1] ?? '');
  const c = octet(parts[2] ?? '');
  const d = octet(parts[3] ?? '');
  if (a === undefined || b === undefined || c === undefined || d === undefined) return false;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

export function checkApiUrl(url: string, dev: boolean): string {
  const trimmed = url.trim();
  if (!trimmed) throw new Error(MISSING_URL);
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(MISSING_URL);
  }
  if (parsed.username || parsed.password) {
    throw new Error('EXPO_PUBLIC_API_URL must not include a username or password');
  }
  if (parsed.protocol === 'https:') return trimmed.replace(/\/$/, '');
  const devHttp = dev && parsed.protocol === 'http:' && devHttpHost(parsed.hostname);
  if (!devHttp) {
    throw new Error(
      dev
        ? 'http:// is allowed in development only for localhost, 127.0.0.1, 10.0.2.2, and private LAN addresses'
        : 'EXPO_PUBLIC_API_URL must start with https://',
    );
  }
  return trimmed.replace(/\/$/, '');
}

function isLoopback(host: string): boolean {
  const value = host.toLowerCase();
  return value === 'localhost' || value === '127.0.0.1' || value === '10.0.2.2';
}

function hostOf(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    return end > 1 ? trimmed.slice(1, end) : undefined;
  }
  const host = trimmed.split(':')[0];
  return host || undefined;
}

/**
 * `10.0.2.2` and localhost only reach this computer from an emulator or from the computer itself.
 * A physical phone has to use the same LAN host Metro already used to load the bundle.
 */
export function rewriteDevApiHost(url: string, runtime: DevRuntime): string {
  const parsed = new URL(url);
  const configured = parsed.hostname.toLowerCase();
  if (!isLoopback(configured)) return url;

  let next: string | undefined;
  if (runtime.platform === 'web') {
    const page = runtime.pageHost?.toLowerCase();
    if (page && !isLoopback(page)) next = page;
    else if (configured === '10.0.2.2') next = '127.0.0.1';
  } else if (runtime.physicalDevice) {
    const packager = runtime.packagerHost?.toLowerCase();
    if (packager && !isLoopback(packager)) next = packager;
  } else if (runtime.platform === 'android') {
    const packager = runtime.packagerHost?.toLowerCase();
    const loadedThroughReverse = packager === '127.0.0.1' || packager === 'localhost';
    // adb reverse makes the emulator's own loopback reach this computer.
    // 10.0.2.2 is the fallback when the bundle was not loaded that way.
    if (loadedThroughReverse && configured === '10.0.2.2') next = '127.0.0.1';
    else if (!loadedThroughReverse && (configured === 'localhost' || configured === '127.0.0.1')) next = '10.0.2.2';
  } else if (configured === '10.0.2.2') {
    next = '127.0.0.1';
  }

  if (!next || next === configured || !devHttpHost(next)) return url;
  parsed.hostname = next;
  return parsed.toString().replace(/\/$/, '');
}

function packagerHost(includeLoopback = false): string | undefined {
  if (Platform.OS === 'web') return undefined;
  try {
    const source = TurboModuleRegistry.get('SourceCode') as {
      getConstants?: () => { scriptURL?: string | null };
      scriptURL?: string | null;
    } | null;
    const scriptURL = source?.getConstants?.().scriptURL ?? source?.scriptURL;
    if (typeof scriptURL === 'string' && /^https?:/i.test(scriptURL)) {
      const host = new URL(scriptURL).hostname;
      if (host && (includeLoopback || !isLoopback(host))) return host;
    }
  } catch {
    // The bundle URL is a fallback. Constants still names the packager.
  }
  const fromManifest =
    hostOf(Constants.expoConfig?.hostUri) ??
    hostOf((Constants.expoGoConfig as { debuggerHost?: string } | null)?.debuggerHost);
  if (fromManifest && (includeLoopback || !isLoopback(fromManifest))) return fromManifest;
  return undefined;
}

let warnedUnreachable = false;

export function assertApiConfig(): string {
  const checked = checkApiUrl(configuredApiUrl(), __DEV__);
  if (!__DEV__) return checked;
  const rewritten = rewriteDevApiHost(checked, {
    platform: Platform.OS,
    physicalDevice: Platform.OS !== 'web' && Device.isDevice,
    packagerHost: packagerHost(true),
    pageHost: Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hostname : undefined,
  });
  if (
    rewritten === checked &&
    Platform.OS !== 'web' &&
    Device.isDevice &&
    isLoopback(new URL(checked).hostname) &&
    !warnedUnreachable
  ) {
    warnedUnreachable = true;
    console.warn(
      'EXPO_PUBLIC_API_URL uses localhost or 10.0.2.2, which this phone cannot reach. Set it to this computer’s LAN address (the same host Metro is using).',
    );
  }
  return rewritten;
}
