import {
  Bill,
  BillStatus,
  BuiltInHabitKey,
  clampNum,
  DailyLog,
  formatIsoDate,
  HabitItem,
  MicroEntryKind,
  MicroFinanceEntry,
  PendingFile,
  PendingFileStatus,
  PrayerKey,
  sanitizeStr,
  SCHEMA_LIMITS,
  UserChallengeProfile,
  WeeklyReview,
} from '../types/challenge';
import { sanitizeSavingsSheetData, SavingsSheetData } from './savingsSheet';
import { sanitizeSmartTasksMetaMap, SmartTaskMeta } from './smartTasks';
import { ExcusedDaysMap, ExcuseReasonKey } from './streakShield';

export const PHONE_DB_NAME = 'challenge_90_phone_db';
export const PHONE_DB_VERSION = 1;

const STORES = {
  META: 'meta',
  DAILY_LOGS: 'dailyLogs',
  HABITS: 'habits',
  WEEKLY_REVIEWS: 'weeklyReviews',
  PENDING_FILES: 'pendingFiles',
  BILLS: 'bills',
  MICRO_ENTRIES: 'microEntries',
} as const;

const VALID_PRAYER_KEYS: PrayerKey[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
  'morningAdhkar',
  'eveningAdhkar',
];

export interface LocalDatabaseSnapshot {
  profile: UserChallengeProfile;
  dailyLogs: Record<string, DailyLog>;
  habitOverrides: HabitItem[];
  weeklyReviews: Record<string, WeeklyReview>;
  files: PendingFile[];
  bills: Bill[];
  microEntries: MicroFinanceEntry[];
  excusedDays?: ExcusedDaysMap;
  smartTasksMeta?: Record<string, SmartTaskMeta>;
  savingsSheet?: SavingsSheetData;
}

export interface PhoneStorageInfo {
  supported: boolean;
  ready: boolean;
  persisted: boolean;
  usageBytes: number;
  quotaBytes: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openPhoneDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(PHONE_DB_NAME, PHONE_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORES.META)) {
          db.createObjectStore(STORES.META, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORES.DAILY_LOGS)) {
          const store = db.createObjectStore(STORES.DAILY_LOGS, { keyPath: 'id' });
          store.createIndex('dayNumber', 'dayNumber', { unique: false });
          store.createIndex('dateStr', 'dateStr', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.HABITS)) {
          const store = db.createObjectStore(STORES.HABITS, { keyPath: 'id' });
          store.createIndex('orderIndex', 'orderIndex', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.WEEKLY_REVIEWS)) {
          const store = db.createObjectStore(STORES.WEEKLY_REVIEWS, { keyPath: 'id' });
          store.createIndex('weekNumber', 'weekNumber', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.PENDING_FILES)) {
          const store = db.createObjectStore(STORES.PENDING_FILES, { keyPath: 'id' });
          store.createIndex('status', 'status', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.BILLS)) {
          const store = db.createObjectStore(STORES.BILLS, { keyPath: 'id' });
          store.createIndex('targetMonth', 'targetMonth', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORES.MICRO_ENTRIES)) {
          const store = db.createObjectStore(STORES.MICRO_ENTRIES, { keyPath: 'id' });
          store.createIndex('dateStr', 'dateStr', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function readAllFromStore<T>(store: IDBObjectStore): Promise<T[]> {
  return new Promise((resolve) => {
    try {
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function readOneFromStore<T>(store: IDBObjectStore, key: IDBValidKey): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadSnapshotFromPhoneDb(): Promise<LocalDatabaseSnapshot | null> {
  const db = await openPhoneDatabase();
  if (!db) return null;

  try {
    const tx = db.transaction(
      [
        STORES.META,
        STORES.DAILY_LOGS,
        STORES.HABITS,
        STORES.WEEKLY_REVIEWS,
        STORES.PENDING_FILES,
        STORES.BILLS,
        STORES.MICRO_ENTRIES,
      ],
      'readonly'
    );

    const [
      profileRow,
      excusedRow,
      smartTasksRow,
      savingsSheetRow,
      logsList,
      habitsList,
      reviewsList,
      filesList,
      billsList,
      microList,
    ] = await Promise.all([
      readOneFromStore<{ key: string; value: UserChallengeProfile }>(
        tx.objectStore(STORES.META),
        'profile'
      ),
      readOneFromStore<{ key: string; value: ExcusedDaysMap }>(
        tx.objectStore(STORES.META),
        'excusedDays'
      ),
      readOneFromStore<{ key: string; value: Record<string, SmartTaskMeta> }>(
        tx.objectStore(STORES.META),
        'smartTasksMeta'
      ),
      readOneFromStore<{ key: string; value: SavingsSheetData }>(
        tx.objectStore(STORES.META),
        'savingsSheet'
      ),
      readAllFromStore<DailyLog>(tx.objectStore(STORES.DAILY_LOGS)),
      readAllFromStore<HabitItem>(tx.objectStore(STORES.HABITS)),
      readAllFromStore<WeeklyReview>(tx.objectStore(STORES.WEEKLY_REVIEWS)),
      readAllFromStore<PendingFile>(tx.objectStore(STORES.PENDING_FILES)),
      readAllFromStore<Bill>(tx.objectStore(STORES.BILLS)),
      readAllFromStore<MicroFinanceEntry>(tx.objectStore(STORES.MICRO_ENTRIES)),
    ]);

    if (!profileRow?.value) {
      return null;
    }

    const dailyLogs: Record<string, DailyLog> = {};
    for (const log of logsList) {
      dailyLogs[log.id] = {
        ...log,
        completedCustomHabitIds: Array.isArray(log.completedCustomHabitIds)
          ? log.completedCustomHabitIds
          : [],
        quranHizbCount: typeof log.quranHizbCount === 'number' ? log.quranHizbCount : 0,
        completedPrayers: Array.isArray(log.completedPrayers)
          ? log.completedPrayers.filter((p): p is PrayerKey =>
              VALID_PRAYER_KEYS.includes(p as PrayerKey)
            )
          : [],
      };
    }

    const weeklyReviews: Record<string, WeeklyReview> = {};
    for (const review of reviewsList) {
      weeklyReviews[review.id] = review;
    }

    return {
      profile: profileRow.value,
      dailyLogs,
      habitOverrides: habitsList,
      weeklyReviews,
      files: filesList,
      bills: billsList,
      microEntries: microList,
      excusedDays: excusedRow?.value && typeof excusedRow.value === 'object' ? excusedRow.value : {},
      smartTasksMeta:
        smartTasksRow?.value && typeof smartTasksRow.value === 'object'
          ? sanitizeSmartTasksMetaMap(smartTasksRow.value)
          : undefined,
      savingsSheet:
        savingsSheetRow?.value && typeof savingsSheetRow.value === 'object'
          ? sanitizeSavingsSheetData(savingsSheetRow.value)
          : undefined,
    };
  } catch {
    return null;
  }
}

export async function saveSnapshotToPhoneDb(
  snapshot: LocalDatabaseSnapshot
): Promise<boolean> {
  const db = await openPhoneDatabase();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(
        [
          STORES.META,
          STORES.DAILY_LOGS,
          STORES.HABITS,
          STORES.WEEKLY_REVIEWS,
          STORES.PENDING_FILES,
          STORES.BILLS,
          STORES.MICRO_ENTRIES,
        ],
        'readwrite'
      );

      const metaStore = tx.objectStore(STORES.META);
      metaStore.put({ key: 'profile', value: snapshot.profile });
      metaStore.put({ key: 'excusedDays', value: snapshot.excusedDays ?? {} });
      if (snapshot.smartTasksMeta) {
        metaStore.put({ key: 'smartTasksMeta', value: snapshot.smartTasksMeta });
      }
      if (snapshot.savingsSheet) {
        metaStore.put({ key: 'savingsSheet', value: snapshot.savingsSheet });
      }
      metaStore.put({ key: 'updatedAt', value: new Date().toISOString() });

      const logsStore = tx.objectStore(STORES.DAILY_LOGS);
      logsStore.clear();
      for (const log of Object.values(snapshot.dailyLogs)) {
        logsStore.put(log);
      }

      const habitsStore = tx.objectStore(STORES.HABITS);
      habitsStore.clear();
      for (const habit of snapshot.habitOverrides) {
        habitsStore.put(habit);
      }

      const reviewsStore = tx.objectStore(STORES.WEEKLY_REVIEWS);
      reviewsStore.clear();
      for (const review of Object.values(snapshot.weeklyReviews)) {
        reviewsStore.put(review);
      }

      const filesStore = tx.objectStore(STORES.PENDING_FILES);
      filesStore.clear();
      for (const file of snapshot.files) {
        filesStore.put(file);
      }

      const billsStore = tx.objectStore(STORES.BILLS);
      billsStore.clear();
      for (const bill of snapshot.bills) {
        billsStore.put(bill);
      }

      const microStore = tx.objectStore(STORES.MICRO_ENTRIES);
      microStore.clear();
      for (const entry of snapshot.microEntries) {
        microStore.put(entry);
      }

      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getPhoneStorageInfo(): Promise<PhoneStorageInfo> {
  const supported =
    typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  const db = await openPhoneDatabase();
  let persisted = false;
  let usageBytes = 0;
  let quotaBytes = 0;

  try {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      if (typeof navigator.storage.persisted === 'function') {
        persisted = await navigator.storage.persisted();
      }
      if (!persisted && typeof navigator.storage.persist === 'function') {
        persisted = await navigator.storage.persist();
      }
      if (typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage ?? 0;
        quotaBytes = est.quota ?? 0;
      }
    }
  } catch {
    // Ignore unsupported storage manager methods
  }

  return {
    supported,
    ready: Boolean(db),
    persisted,
    usageBytes,
    quotaBytes,
  };
}

export function exportDatabaseToJsonFile(snapshot: LocalDatabaseSnapshot): void {
  const payload = {
    schema: 'challenge-90-phone-db-v1',
    exportedAt: new Date().toISOString(),
    data: snapshot,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `challenge-90-db-${formatIsoDate(new Date())}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAndValidateBackupJson(
  rawText: string
): LocalDatabaseSnapshot | null {
  try {
    const parsed = JSON.parse(rawText) as {
      data?: Partial<LocalDatabaseSnapshot>;
    } & Partial<LocalDatabaseSnapshot>;
    const root = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!root || typeof root !== 'object') return null;

    const todayIso = formatIsoDate(new Date());
    const rawProfile = root.profile;
    const startDate =
      rawProfile &&
      typeof rawProfile.startDate === 'string' &&
      SCHEMA_LIMITS.DATE_PATTERN.test(rawProfile.startDate)
        ? rawProfile.startDate
        : todayIso;

    const profile: UserChallengeProfile = {
      ownerId: 'local',
      startDate,
      dailyDeepWorkTargetHours: clampNum(
        Number(rawProfile?.dailyDeepWorkTargetHours ?? 4),
        1,
        12
      ),
      totalTargetFiles: clampNum(
        Math.round(Number(rawProfile?.totalTargetFiles ?? 15)),
        1,
        100
      ),
    };

    const dailyLogs: Record<string, DailyLog> = {};
    if (root.dailyLogs && typeof root.dailyLogs === 'object') {
      for (const [, v] of Object.entries(root.dailyLogs)) {
        if (!v || typeof v !== 'object') continue;
        const dayNum = clampNum(Math.round(Number(v.dayNumber) || 1), 1, 90);
        const id = `day_${dayNum}`;
        dailyLogs[id] = {
          id,
          ownerId: 'local',
          dayNumber: dayNum,
          dateStr:
            typeof v.dateStr === 'string' && SCHEMA_LIMITS.DATE_PATTERN.test(v.dateStr)
              ? v.dateStr
              : todayIso,
          noSmartphone: Boolean(v.noSmartphone),
          deepWorkHours: clampNum(Number(v.deepWorkHours) || 0, 0, 16),
          eyeRest4515: Boolean(v.eyeRest4515),
          eyeRestSessions: clampNum(Math.round(Number(v.eyeRestSessions) || 0), 0, 20),
          breakfastBeforeCoffee: Boolean(v.breakfastBeforeCoffee),
          surahBaqarah: Boolean(v.surahBaqarah),
          walkingExercise: Boolean(v.walkingExercise),
          prayersAdhkar: Boolean(v.prayersAdhkar),
          readingWriting: Boolean(v.readingWriting),
          noImpulseSpending: Boolean(v.noImpulseSpending),
          journalNote: sanitizeStr(String(v.journalNote ?? ''), SCHEMA_LIMITS.JOURNAL_MAX_LENGTH),
          completedCustomHabitIds: Array.isArray(v.completedCustomHabitIds)
            ? v.completedCustomHabitIds
                .filter((x): x is string => typeof x === 'string' && SCHEMA_LIMITS.ID_PATTERN.test(x))
                .slice(0, SCHEMA_LIMITS.MAX_CUSTOM_HABITS)
            : [],
          quranHizbCount: clampNum(
            Math.round(Number(v.quranHizbCount) || 0),
            0,
            SCHEMA_LIMITS.MAX_DAILY_HIZBS
          ),
          completedPrayers: Array.isArray(v.completedPrayers)
            ? v.completedPrayers
                .filter((p): p is PrayerKey => VALID_PRAYER_KEYS.includes(p as PrayerKey))
                .slice(0, 7)
            : [],
        };
      }
    }

    const habitOverrides: HabitItem[] = Array.isArray(root.habitOverrides)
      ? root.habitOverrides
          .filter((h) => h && typeof h === 'object' && typeof h.id === 'string' && SCHEMA_LIMITS.ID_PATTERN.test(h.id))
          .slice(0, 50)
          .map((h, idx) => ({
            id: h.id,
            ownerId: 'local',
            builtInKey: (typeof h.builtInKey === 'string' ? h.builtInKey : '') as BuiltInHabitKey | '',
            title: sanitizeStr(String(h.title ?? ''), SCHEMA_LIMITS.HABIT_TITLE_MAX_LENGTH),
            application: sanitizeStr(
              String(h.application ?? ''),
              SCHEMA_LIMITS.HABIT_APPLICATION_MAX_LENGTH
            ),
            icon:
              typeof h.icon === 'string'
                ? sanitizeStr(h.icon, SCHEMA_LIMITS.HABIT_ICON_MAX_LENGTH)
                : undefined,
            orderIndex: clampNum(Math.round(Number(h.orderIndex ?? idx)), 0, 100),
            archived: Boolean(h.archived),
          }))
          .filter((h) => h.title.length > 0)
      : [];

    const weeklyReviews: Record<string, WeeklyReview> = {};
    if (root.weeklyReviews && typeof root.weeklyReviews === 'object') {
      for (const [, r] of Object.entries(root.weeklyReviews)) {
        if (!r || typeof r !== 'object') continue;
        const wk = clampNum(Math.round(Number(r.weekNumber) || 1), 1, 13);
        const id = `week_${wk}`;
        weeklyReviews[id] = {
          id,
          ownerId: 'local',
          weekNumber: wk,
          biggestWin: sanitizeStr(String(r.biggestWin ?? ''), SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH),
          mainObstacle: sanitizeStr(
            String(r.mainObstacle ?? ''),
            SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH
          ),
          nextWeekAdjustment: sanitizeStr(
            String(r.nextWeekAdjustment ?? ''),
            SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH
          ),
        };
      }
    }

    const files: PendingFile[] = Array.isArray(root.files)
      ? root.files
          .filter((f) => f && typeof f === 'object' && typeof f.id === 'string' && SCHEMA_LIMITS.ID_PATTERN.test(f.id))
          .slice(0, 100)
          .map((f) => ({
            id: f.id,
            ownerId: 'local',
            title: sanitizeStr(String(f.title ?? ''), SCHEMA_LIMITS.FILE_TITLE_MAX_LENGTH),
            category: sanitizeStr(String(f.category ?? 'عام'), SCHEMA_LIMITS.FILE_CATEGORY_MAX_LENGTH),
            status: (f.status === 'active' || f.status === 'completed'
              ? f.status
              : 'queued') as PendingFileStatus,
            notes: sanitizeStr(String(f.notes ?? ''), SCHEMA_LIMITS.FILE_NOTES_MAX_LENGTH),
            fiveMinStarted: Boolean(f.fiveMinStarted),
          }))
          .filter((f) => f.title.length > 0)
      : [];

    const bills: Bill[] = Array.isArray(root.bills)
      ? root.bills
          .filter((b) => b && typeof b === 'object' && typeof b.id === 'string' && SCHEMA_LIMITS.ID_PATTERN.test(b.id))
          .slice(0, 100)
          .map((b) => {
            const m = Number(b.targetMonth);
            return {
              id: b.id,
              ownerId: 'local',
              title: sanitizeStr(String(b.title ?? ''), SCHEMA_LIMITS.BILL_TITLE_MAX_LENGTH),
              amountMad: clampNum(Number(b.amountMad) || 0, 0, SCHEMA_LIMITS.BILL_MAX_AMOUNT),
              targetMonth: (m === 2 ? 2 : m === 3 ? 3 : 1) as 1 | 2 | 3,
              status: (b.status === 'paid' ? 'paid' : 'pending') as BillStatus,
              notes: sanitizeStr(String(b.notes ?? ''), SCHEMA_LIMITS.BILL_NOTES_MAX_LENGTH),
            };
          })
          .filter((b) => b.title.length > 0)
      : [];

    const microEntries: MicroFinanceEntry[] = Array.isArray(root.microEntries)
      ? root.microEntries
          .filter((m) => m && typeof m === 'object' && typeof m.id === 'string' && SCHEMA_LIMITS.ID_PATTERN.test(m.id))
          .slice(0, 200)
          .map((m) => ({
            id: m.id,
            ownerId: 'local',
            title: sanitizeStr(String(m.title ?? ''), SCHEMA_LIMITS.MICRO_TITLE_MAX_LENGTH),
            amountMad: clampNum(Number(m.amountMad) || 0, 0, SCHEMA_LIMITS.MICRO_MAX_AMOUNT),
            kind: (m.kind === 'spent' ? 'spent' : 'saved') as MicroEntryKind,
            dateStr:
              typeof m.dateStr === 'string' && SCHEMA_LIMITS.DATE_PATTERN.test(m.dateStr)
                ? m.dateStr
                : todayIso,
          }))
          .filter((m) => m.title.length > 0)
      : [];

    const excusedDays: ExcusedDaysMap = {};
    const validReasons: ExcuseReasonKey[] = ['illness', 'travel', 'family', 'emergency'];
    if (root.excusedDays && typeof root.excusedDays === 'object') {
      for (const [, rec] of Object.entries(root.excusedDays)) {
        if (!rec || typeof rec !== 'object') continue;
        const dayNum = clampNum(Math.round(Number(rec.dayNumber) || 1), 1, 90);
        const reasonKey: ExcuseReasonKey = validReasons.includes(rec.reasonKey as ExcuseReasonKey)
          ? (rec.reasonKey as ExcuseReasonKey)
          : 'emergency';
        excusedDays[`day_${dayNum}`] = {
          dayNumber: dayNum,
          reasonKey,
          note: sanitizeStr(String(rec.note ?? ''), 140),
          createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : new Date().toISOString(),
        };
      }
    }

    const smartTasksMeta =
      root.smartTasksMeta && typeof root.smartTasksMeta === 'object'
        ? sanitizeSmartTasksMetaMap(root.smartTasksMeta)
        : undefined;

    const savingsSheet =
      root.savingsSheet && typeof root.savingsSheet === 'object'
        ? sanitizeSavingsSheetData(root.savingsSheet)
        : undefined;

    return {
      profile,
      dailyLogs,
      habitOverrides,
      weeklyReviews,
      files,
      bills,
      microEntries,
      excusedDays,
      smartTasksMeta,
      savingsSheet,
    };
  } catch {
    return null;
  }
}
