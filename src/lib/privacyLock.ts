const PIN_STORAGE_KEY = 'challenge_90_pin_v1';
const PIN_SESSION_KEY = 'challenge_90_pin_session_v1';
const PIN_SALT = 'challenge_90_local_pin_salt_v1';

export type AutoLockTimeoutMinutes = 0 | 5 | 15 | 30 | 60;

export const AUTO_LOCK_OPTIONS: { value: AutoLockTimeoutMinutes; label: string }[] = [
  { value: 5, label: 'بعد 5 دقائق' },
  { value: 15, label: 'بعد 15 دقيقة (مستحسن)' },
  { value: 30, label: 'بعد 30 دقيقة' },
  { value: 60, label: 'بعد ساعة' },
  { value: 0, label: 'عند إغلاق التطبيق فقط' },
];

export interface PinLockConfig {
  enabled: boolean;
  pinHash: string;
  autoLockOnHide: boolean;
  autoLockMinutes: AutoLockTimeoutMinutes;
  failedAttempts: number;
  lockedUntilMs: number;
}

interface PinUnlockSessionRecord {
  pinHash: string;
  lastActiveAt: number;
}

const DEFAULT_CONFIG: PinLockConfig = {
  enabled: false,
  pinHash: '',
  autoLockOnHide: true,
  autoLockMinutes: 15,
  failedAttempts: 0,
  lockedUntilMs: 0,
};

function sanitizeAutoLockMinutes(val: unknown): AutoLockTimeoutMinutes {
  if (val === 0 || val === 5 || val === 15 || val === 30 || val === 60) {
    return val;
  }
  return 15;
}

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
      autoLockMinutes: sanitizeAutoLockMinutes(parsed.autoLockMinutes),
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

function readUnlockSession(storage: Storage | undefined): PinUnlockSessionRecord | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PinUnlockSessionRecord>;
    if (
      typeof parsed.pinHash === 'string' &&
      typeof parsed.lastActiveAt === 'number' &&
      Number.isFinite(parsed.lastActiveAt)
    ) {
      return { pinHash: parsed.pinHash, lastActiveAt: parsed.lastActiveAt };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Records that the user successfully unlocked the app (persists seamlessly across page refreshes).
 */
export function markPinSessionUnlocked(pinHash: string): void {
  if (!pinHash) return;
  const payload = JSON.stringify({
    pinHash,
    lastActiveAt: Date.now(),
  } satisfies PinUnlockSessionRecord);
  try {
    sessionStorage.setItem(PIN_SESSION_KEY, payload);
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(PIN_SESSION_KEY, payload);
  } catch {
    // ignore
  }
}

/**
 * Refreshes the active session timestamp while the user is actively using the app.
 */
export function touchPinSessionActivity(pinHash: string): void {
  if (!pinHash) return;
  markPinSessionUnlocked(pinHash);
}

/**
 * Explicitly clears the unlocked session (used on manual lock or PIN disable).
 */
export function clearPinSessionUnlock(): void {
  try {
    sessionStorage.removeItem(PIN_SESSION_KEY);
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(PIN_SESSION_KEY);
  } catch {
    // ignore
  }
}

/**
 * Checks whether the current session is still unlocked so page refreshes or brief app switches
 * do NOT re-prompt for the PIN unnecessarily.
 */
export function isPinSessionCurrentlyUnlocked(config: PinLockConfig): boolean {
  if (!config.enabled || !config.pinHash) return true;

  const sessionRec =
    typeof sessionStorage !== 'undefined' ? readUnlockSession(sessionStorage) : null;
  const localRec =
    typeof localStorage !== 'undefined' ? readUnlockSession(localStorage) : null;

  // Mode 0: Stay unlocked across refreshes until the tab/app is closed (sessionStorage only)
  if (config.autoLockMinutes === 0) {
    return Boolean(sessionRec && sessionRec.pinHash === config.pinHash);
  }

  // Timed grace window (5 / 15 / 30 / 60 min): prefer the newest valid timestamp
  const validCandidates = [sessionRec, localRec].filter(
    (rec): rec is PinUnlockSessionRecord => Boolean(rec && rec.pinHash === config.pinHash)
  );
  if (validCandidates.length === 0) return false;

  const latestActive = Math.max(...validCandidates.map((r) => r.lastActiveAt));
  const elapsedMs = Math.max(0, Date.now() - latestActive);
  const timeoutMs = config.autoLockMinutes * 60_000;
  return elapsedMs < timeoutMs;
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
