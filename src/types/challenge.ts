export type TabId = 'today' | 'timer' | 'files' | 'finance' | 'plan';
export type ThemeMode = 'light' | 'warm' | 'dark';

export type PendingFileStatus = 'queued' | 'active' | 'completed';
export type BillStatus = 'pending' | 'paid';
export type MicroEntryKind = 'saved' | 'spent';
export type PrayerKey =
  | 'fajr'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha'
  | 'morningAdhkar'
  | 'eveningAdhkar';

export interface UserChallengeProfile {
  ownerId: string;
  startDate: string; // YYYY-MM-DD
  dailyDeepWorkTargetHours: number;
  totalTargetFiles: number;
}

export type BuiltInHabitKey =
  | 'noSmartphone'
  | 'eyeRest4515'
  | 'breakfastBeforeCoffee'
  | 'surahBaqarah'
  | 'walkingExercise'
  | 'readingWriting'
  | 'prayersAdhkar'
  | 'noImpulseSpending';

export interface HabitItem {
  id: string;
  ownerId: string;
  builtInKey: BuiltInHabitKey | '';
  title: string;
  application: string;
  icon?: string;
  orderIndex: number;
  archived: boolean;
}

export interface DailyLog {
  id: string; // day_1 .. day_90
  ownerId: string;
  dayNumber: number; // 1..90
  dateStr: string; // YYYY-MM-DD
  noSmartphone: boolean;
  deepWorkHours: number;
  eyeRest4515: boolean;
  eyeRestSessions: number;
  breakfastBeforeCoffee: boolean;
  surahBaqarah: boolean;
  walkingExercise: boolean;
  prayersAdhkar: boolean;
  readingWriting: boolean;
  noImpulseSpending: boolean;
  journalNote: string;
  completedCustomHabitIds: string[];
  quranHizbCount: number;
  completedPrayers: PrayerKey[];
}

export interface WeeklyReview {
  id: string; // week_1 .. week_13
  ownerId: string;
  weekNumber: number; // 1..13
  biggestWin: string;
  mainObstacle: string;
  nextWeekAdjustment: string;
}

export interface PendingFile {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  status: PendingFileStatus;
  notes: string;
  fiveMinStarted: boolean;
}

export interface Bill {
  id: string;
  ownerId: string;
  title: string;
  amountMad: number;
  targetMonth: 1 | 2 | 3;
  status: BillStatus;
  notes: string;
}

export interface MicroFinanceEntry {
  id: string;
  ownerId: string;
  title: string;
  amountMad: number;
  kind: MicroEntryKind;
  dateStr: string; // YYYY-MM-DD
}

export interface ChallengeKPIs {
  elapsedDays: number;
  commitmentRate: number;
  totalDeepWorkHours: number;
  noSmartphoneDays: number;
  surahBaqarahDays: number;
  eyeRestDays: number;
  walkingDays: number;
  breakfastDays: number;
  completedFilesCount: number;
  paidBillsMad: number;
  remainingBillsMad: number;
  totalSavedMad: number;
  totalSpentMad: number;
  currentStreak: number;
  longestStreak: number;
  totalQuranHizbs: number;
}

// Validation constants synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  JOURNAL_MAX_LENGTH: 1000,
  WEEKLY_REVIEW_MAX_LENGTH: 600,
  HABIT_TITLE_MAX_LENGTH: 140,
  HABIT_APPLICATION_MAX_LENGTH: 300,
  HABIT_ICON_MAX_LENGTH: 16,
  MAX_CUSTOM_HABITS: 30,
  MAX_DAILY_HIZBS: 10,
  FILE_TITLE_MAX_LENGTH: 160,
  FILE_CATEGORY_MAX_LENGTH: 60,
  FILE_NOTES_MAX_LENGTH: 500,
  BILL_TITLE_MAX_LENGTH: 140,
  BILL_NOTES_MAX_LENGTH: 300,
  BILL_MAX_AMOUNT: 1000000,
  MICRO_TITLE_MAX_LENGTH: 140,
  MICRO_MAX_AMOUNT: 100000,
} as const;

export function sanitizeStr(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export interface ChallengeDateStatus {
  rawDayNumber: number;
  calendarDay: number;
  phaseStatus: 'upcoming' | 'active' | 'finished';
  daysUntilStart: number;
  todayIso: string;
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(isoDate: string): Date {
  const parts = isoDate.split('-').map(Number);
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDaysToIso(isoDate: string, daysOffset: number): string {
  const base = parseIsoDate(isoDate);
  base.setDate(base.getDate() + daysOffset);
  return formatIsoDate(base);
}

export function getChallengeDateStatus(
  startDate: string,
  referenceTodayIso?: string
): ChallengeDateStatus {
  const todayIso = referenceTodayIso ?? formatIsoDate(new Date());
  const start = parseIsoDate(startDate);
  const today = parseIsoDate(todayIso);
  const diffDays =
    Math.round((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  if (diffDays < 1) {
    return {
      rawDayNumber: diffDays,
      calendarDay: 1,
      phaseStatus: 'upcoming',
      daysUntilStart: 1 - diffDays,
      todayIso,
    };
  }
  if (diffDays > 90) {
    return {
      rawDayNumber: diffDays,
      calendarDay: 90,
      phaseStatus: 'finished',
      daysUntilStart: 0,
      todayIso,
    };
  }
  return {
    rawDayNumber: diffDays,
    calendarDay: diffDays,
    phaseStatus: 'active',
    daysUntilStart: 0,
    todayIso,
  };
}

export function formatArabicFullDate(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  try {
    return new Intl.DateTimeFormat('ar-u-nu-latn', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return isoDate;
  }
}

export function formatArabicShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
