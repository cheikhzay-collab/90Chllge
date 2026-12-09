const PIN_STORAGE_KEY = 'challenge_90_pin_v1';
const PIN_SALT = 'challenge_90_local_pin_salt_v1';

export interface PinLockConfig {
  enabled: boolean;
  pinHash: string;
  autoLockOnHide: boolean;
  failedAttempts: number;
  lockedUntilMs: number;
}

const DEFAULT_CONFIG: PinLockConfig = {
  enabled: false,
  pinHash: '',
  autoLockOnHide: true,
  failedAttempts: 0,
  lockedUntilMs: 0,
};

export function loadPinLockConfig(): PinLockConfig {
  try {
    const raw = localStorage.getItem(PIN_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<PinLockConfig>;
    return {
      enabled: Boolean(parsed.enabled && parsed.pinHash),
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : '',
      autoLockOnHide:
        typeof parsed.autoLockOnHide === 'boolean' ? parsed.autoLockOnHide : true,
      failedAttempts:
        typeof parsed.failedAttempts === 'number' && Number.isFinite(parsed.failedAttempts)
          ? Math.max(0, parsed.failedAttempts)
          : 0,
      lockedUntilMs:
        typeof parsed.lockedUntilMs === 'number' && Number.isFinite(parsed.lockedUntilMs)
          ? Math.max(0, parsed.lockedUntilMs)
          : 0,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function savePinLockConfig(config: PinLockConfig): void {
  try {
    localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export async function hashPinCode(pin: string): Promise<string> {
  const input = `${PIN_SALT}:${pin.trim()}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const bytes = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below when subtle crypto is unavailable
  }

  // Deterministic non-empty fallback hash (FNV-1a 64-bit split) for insecure local contexts
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyPinCode(pin: string, expectedHash: string): Promise<boolean> {
  if (!expectedHash || !/^\d{4}$/.test(pin)) return false;
  const computed = await hashPinCode(pin);
  return computed === expectedHash;
}
