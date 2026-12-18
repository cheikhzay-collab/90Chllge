import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  exportDatabaseToJsonFile,
  getPhoneStorageInfo,
  loadSnapshotFromPhoneDb,
  LocalDatabaseSnapshot,
  parseAndValidateBackupJson,
  PhoneStorageInfo,
  saveSnapshotToPhoneDb,
} from '../lib/localDb';
import { loadSavingsSheet, saveSavingsSheet } from '../lib/savingsSheet';
import { loadSmartTasksMeta, saveSmartTasksMeta } from '../lib/smartTasks';
import {
  ExcusedDaysMap,
  ExcuseReasonKey,
  getMonthForDay,
  getMonthlyShieldUsage,
} from '../lib/streakShield';
import {
  addDaysToIso,
  Bill,
  BillStatus,
  BuiltInHabitKey,
  ChallengeKPIs,
  clampNum,
  DailyLog,
  formatIsoDate,
  generateSafeId,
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
import {
  createCsvStarterData,
  DAILY_HABITS,
  inferHabitEmoji,
  resolveHabitEmoji,
} from '../data/challengeBlueprint';

const LOCAL_STORAGE_KEY = 'challenge_90_local_v1';

const VALID_PRAYER_KEYS: PrayerKey[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
  'morningAdhkar',
  'eveningAdhkar',
];

const EXCUSED_STORAGE_KEY = 'challenge_90_excused_days_v1';

function loadExcusedDaysFromStorage(): ExcusedDaysMap {
  try {
    const raw = localStorage.getItem(EXCUSED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as ExcusedDaysMap) : {};
  } catch {
    return {};
  }
}

interface LocalSnapshot {
  profile: UserChallengeProfile;
  dailyLogs: Record<string, DailyLog>;
  habitOverrides: HabitItem[];
  weeklyReviews: Record<string, WeeklyReview>;
  files: PendingFile[];
  bills: Bill[];
  microEntries: MicroFinanceEntry[];
  excusedDays?: ExcusedDaysMap;
}

function getDefaultLocalSnapshot(): LocalSnapshot {
  const todayIso = formatIsoDate(new Date());
  const starter = createCsvStarterData('local', todayIso);
  return {
    profile: {
      ownerId: 'local',
      startDate: todayIso,
      dailyDeepWorkTargetHours: 4,
      totalTargetFiles: 15,
    },
    dailyLogs: {},
    habitOverrides: [],
    weeklyReviews: {},
    files: starter.files,
    bills: starter.bills,
    microEntries: starter.microEntries,
  };
}

function loadLocalSnapshot(): LocalSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return getDefaultLocalSnapshot();
    const parsed = JSON.parse(raw) as Partial<LocalSnapshot>;
    const fallback = getDefaultLocalSnapshot();
    const normalizedLogs: Record<string, DailyLog> = {};
    if (parsed.dailyLogs && typeof parsed.dailyLogs === 'object') {
      for (const [k, v] of Object.entries(parsed.dailyLogs)) {
        normalizedLogs[k] = {
          ...v,
          completedCustomHabitIds: Array.isArray(v.completedCustomHabitIds)
            ? v.completedCustomHabitIds
            : [],
          quranHizbCount: typeof v.quranHizbCount === 'number' ? v.quranHizbCount : 0,
          completedPrayers: Array.isArray(v.completedPrayers)
            ? v.completedPrayers.filter((p): p is PrayerKey =>
                VALID_PRAYER_KEYS.includes(p as PrayerKey)
              )
            : [],
        };
      }
    }
    return {
      profile: parsed.profile ?? fallback.profile,
      dailyLogs: normalizedLogs,
      habitOverrides: Array.isArray(parsed.habitOverrides) ? parsed.habitOverrides : [],
      weeklyReviews:
        parsed.weeklyReviews && typeof parsed.weeklyReviews === 'object'
          ? parsed.weeklyReviews
          : {},
      files: Array.isArray(parsed.files) ? parsed.files : fallback.files,
      bills: Array.isArray(parsed.bills) ? parsed.bills : fallback.bills,
      microEntries: Array.isArray(parsed.microEntries)
        ? parsed.microEntries
        : fallback.microEntries,
    };
  } catch {
    return getDefaultLocalSnapshot();
  }
}

export function createEmptyDayLog(
  dayNumber: number,
  startDate: string,
  ownerId: string
): DailyLog {
  const safeDay = clampNum(Math.round(dayNumber), 1, 90);
  return {
    id: `day_${safeDay}`,
    ownerId,
    dayNumber: safeDay,
    dateStr: addDaysToIso(startDate, safeDay - 1),
    noSmartphone: false,
    deepWorkHours: 0,
    eyeRest4515: false,
    eyeRestSessions: 0,
    breakfastBeforeCoffee: false,
    surahBaqarah: false,
    walkingExercise: false,
    prayersAdhkar: false,
    readingWriting: false,
    noImpulseSpending: false,
    journalNote: '',
    completedCustomHabitIds: [],
    quranHizbCount: 0,
    completedPrayers: [],
  };
}

export function isHabitCompletedInLog(habit: HabitItem, log: DailyLog): boolean {
  if (habit.builtInKey) {
    return Boolean(log[habit.builtInKey]);
  }
  return Array.isArray(log.completedCustomHabitIds)
    ? log.completedCustomHabitIds.includes(habit.id)
    : false;
}

export function isLogActive(log: DailyLog): boolean {
  return (
    log.noSmartphone ||
    log.deepWorkHours > 0 ||
    log.eyeRest4515 ||
    log.eyeRestSessions > 0 ||
    log.breakfastBeforeCoffee ||
    log.surahBaqarah ||
    log.walkingExercise ||
    log.prayersAdhkar ||
    log.readingWriting ||
    log.noImpulseSpending ||
    (log.quranHizbCount ?? 0) > 0 ||
    (Array.isArray(log.completedPrayers) && log.completedPrayers.length > 0) ||
    (Array.isArray(log.completedCustomHabitIds) && log.completedCustomHabitIds.length > 0) ||
    log.journalNote.trim().length > 0
  );
}

export function useChallengeStore() {
  const initialLocal = useMemo(() => loadLocalSnapshot(), []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserChallengeProfile>(initialLocal.profile);
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>(initialLocal.dailyLogs);
  const [habitOverrides, setHabitOverrides] = useState<HabitItem[]>(initialLocal.habitOverrides);
  const [weeklyReviews, setWeeklyReviews] = useState<Record<string, WeeklyReview>>(
    initialLocal.weeklyReviews
  );
  const [files, setFiles] = useState<PendingFile[]>(initialLocal.files);
  const [bills, setBills] = useState<Bill[]>(initialLocal.bills);
  const [microEntries, setMicroEntries] = useState<MicroFinanceEntry[]>(initialLocal.microEntries);
  const [excusedDays, setExcusedDays] = useState<ExcusedDaysMap>(() => {
    const fromStorage = loadExcusedDaysFromStorage();
    return Object.keys(fromStorage).length > 0
      ? fromStorage
      : initialLocal.excusedDays ?? {};
  });
  const [profileExistsInCloud, setProfileExistsInCloud] = useState(false);
  const [phoneDbInfo, setPhoneDbInfo] = useState<PhoneStorageInfo>({
    supported: typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined',
    ready: false,
    persisted: false,
    usageBytes: 0,
    quotaBytes: 0,
  });

  const profileEnsuredRef = useRef(false);
  const localDbHydratedRef = useRef(false);

  // Hydrate structured on-phone IndexedDB database and request persistent device storage
  useEffect(() => {
    let active = true;
    void (async () => {
      const [idbSnap, storageInfo] = await Promise.all([
        loadSnapshotFromPhoneDb(),
        getPhoneStorageInfo(),
      ]);
      if (!active) return;
      setPhoneDbInfo(storageInfo);

      if (idbSnap && !auth.currentUser) {
        setProfile(idbSnap.profile);
        setDailyLogs(idbSnap.dailyLogs);
        setHabitOverrides(idbSnap.habitOverrides);
        setWeeklyReviews(idbSnap.weeklyReviews);
        setFiles(idbSnap.files);
        setBills(idbSnap.bills);
        setMicroEntries(idbSnap.microEntries);
        if (idbSnap.excusedDays && Object.keys(idbSnap.excusedDays).length > 0) {
          setExcusedDays(idbSnap.excusedDays);
        }
      } else if (!idbSnap) {
        // First-time migration from localStorage / starter data into phone IndexedDB
        await saveSnapshotToPhoneDb({ ...initialLocal, excusedDays: loadExcusedDaysFromStorage() });
      }
      localDbHydratedRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, [initialLocal]);

  // Track Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      profileEnsuredRef.current = false;
      if (!firebaseUser) {
        setProfileExistsInCloud(false);
        void (async () => {
          const idbSnap = await loadSnapshotFromPhoneDb();
          const localData = idbSnap ?? loadLocalSnapshot();
          setProfile(localData.profile);
          setDailyLogs(localData.dailyLogs);
          setHabitOverrides(localData.habitOverrides);
          setWeeklyReviews(localData.weeklyReviews);
          setFiles(localData.files);
          setBills(localData.bills);
          setMicroEntries(localData.microEntries);
          localDbHydratedRef.current = true;
        })();
      }
    });
    return unsubscribe;
  }, []);

  // Persist excused days locally across both offline & cloud modes
  useEffect(() => {
    try {
      localStorage.setItem(EXCUSED_STORAGE_KEY, JSON.stringify(excusedDays));
    } catch {
      // ignore
    }
  }, [excusedDays]);

  // Persist atomically to on-phone IndexedDB (+ instant-boot localStorage mirror) when in local mode
  useEffect(() => {
    if (!authReady || user || !localDbHydratedRef.current) return;
    const snapshot: LocalDatabaseSnapshot = {
      profile,
      dailyLogs,
      habitOverrides,
      weeklyReviews,
      files,
      bills,
      microEntries,
      excusedDays,
    };
    void saveSnapshotToPhoneDb(snapshot);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore localStorage quota errors; IndexedDB holds full capacity
    }
  }, [
    authReady,
    user,
    profile,
    dailyLogs,
    habitOverrides,
    weeklyReviews,
    files,
    bills,
    microEntries,
    excusedDays,
  ]);

  const uid = user?.uid ?? null;

  // Ensure parent /users/{uid} exists before any subcollection write
  const ensureCloudProfile = useCallback(
    async (targetUid: string, customStartDate?: string): Promise<void> => {
      if (profileEnsuredRef.current) return;
      const userDocRef = doc(db, 'users', targetUid);
      const path = `users/${targetUid}`;
      try {
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          const startDate =
            customStartDate && SCHEMA_LIMITS.DATE_PATTERN.test(customStartDate)
              ? customStartDate
              : formatIsoDate(new Date());
          await setDoc(userDocRef, {
            ownerId: targetUid,
            startDate,
            dailyDeepWorkTargetHours: 4,
            totalTargetFiles: 15,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        profileEnsuredRef.current = true;
        setProfileExistsInCloud(true);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    []
  );

  // Live Firestore subscriptions when signed in
  useEffect(() => {
    if (!authReady || !uid) return;
    setCloudLoading(true);
    setSyncError(null);

    const profileRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setProfile({
            ownerId: uid,
            startDate: typeof data.startDate === 'string' ? data.startDate : formatIsoDate(new Date()),
            dailyDeepWorkTargetHours:
              typeof data.dailyDeepWorkTargetHours === 'number' ? data.dailyDeepWorkTargetHours : 4,
            totalTargetFiles: typeof data.totalTargetFiles === 'number' ? data.totalTargetFiles : 15,
          });
          profileEnsuredRef.current = true;
          setProfileExistsInCloud(true);
        } else {
          setProfileExistsInCloud(false);
          setProfile({
            ownerId: uid,
            startDate: formatIsoDate(new Date()),
            dailyDeepWorkTargetHours: 4,
            totalTargetFiles: 15,
          });
        }
        setCloudLoading(false);
      },
      (error) => {
        setSyncError('تعذر مزامنة ملف التحدي السحابي.');
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );

    const logsPath = `users/${uid}/dailyLogs`;
    const logsQuery = query(collection(db, logsPath), where('ownerId', '==', uid), limit(90));
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const next: Record<string, DailyLog> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          next[docSnap.id] = {
            id: docSnap.id,
            ownerId: uid,
            dayNumber: Number(d.dayNumber) || 1,
            dateStr: String(d.dateStr || ''),
            noSmartphone: Boolean(d.noSmartphone),
            deepWorkHours: Number(d.deepWorkHours) || 0,
            eyeRest4515: Boolean(d.eyeRest4515),
            eyeRestSessions: Number(d.eyeRestSessions) || 0,
            breakfastBeforeCoffee: Boolean(d.breakfastBeforeCoffee),
            surahBaqarah: Boolean(d.surahBaqarah),
            walkingExercise: Boolean(d.walkingExercise),
            prayersAdhkar: Boolean(d.prayersAdhkar),
            readingWriting: Boolean(d.readingWriting),
            noImpulseSpending: Boolean(d.noImpulseSpending),
            journalNote: String(d.journalNote || ''),
            completedCustomHabitIds: Array.isArray(d.completedCustomHabitIds)
              ? d.completedCustomHabitIds.filter((x: unknown): x is string => typeof x === 'string')
              : [],
            quranHizbCount: Number(d.quranHizbCount) || 0,
            completedPrayers: Array.isArray(d.completedPrayers)
              ? d.completedPrayers.filter((p: unknown): p is PrayerKey =>
                  VALID_PRAYER_KEYS.includes(p as PrayerKey)
                )
              : [],
          };
        });
        setDailyLogs(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, logsPath);
      }
    );

    const habitsPath = `users/${uid}/habits`;
    const habitsQuery = query(collection(db, habitsPath), where('ownerId', '==', uid), limit(50));
    const unsubHabits = onSnapshot(
      habitsQuery,
      (snap) => {
        const list: HabitItem[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            ownerId: uid,
            builtInKey: (typeof d.builtInKey === 'string' ? d.builtInKey : '') as BuiltInHabitKey | '',
            title: String(d.title || ''),
            application: String(d.application || ''),
            icon: typeof d.icon === 'string' ? d.icon : undefined,
            orderIndex: Number(d.orderIndex) || 0,
            archived: Boolean(d.archived),
          });
        });
        setHabitOverrides(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, habitsPath);
      }
    );

    const reviewsPath = `users/${uid}/weeklyReviews`;
    const reviewsQuery = query(collection(db, reviewsPath), where('ownerId', '==', uid), limit(20));
    const unsubReviews = onSnapshot(
      reviewsQuery,
      (snap) => {
        const map: Record<string, WeeklyReview> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          map[docSnap.id] = {
            id: docSnap.id,
            ownerId: uid,
            weekNumber: Number(d.weekNumber) || 1,
            biggestWin: String(d.biggestWin || ''),
            mainObstacle: String(d.mainObstacle || ''),
            nextWeekAdjustment: String(d.nextWeekAdjustment || ''),
          };
        });
        setWeeklyReviews(map);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, reviewsPath);
      }
    );

    const filesPath = `users/${uid}/pendingFiles`;
    const filesQuery = query(collection(db, filesPath), where('ownerId', '==', uid), limit(100));
    const unsubFiles = onSnapshot(
      filesQuery,
      (snap) => {
        const list: PendingFile[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            ownerId: uid,
            title: String(d.title || ''),
            category: String(d.category || ''),
            status: (d.status as PendingFileStatus) || 'queued',
            notes: String(d.notes || ''),
            fiveMinStarted: Boolean(d.fiveMinStarted),
          });
        });
        setFiles(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, filesPath);
      }
    );

    const billsPath = `users/${uid}/bills`;
    const billsQuery = query(collection(db, billsPath), where('ownerId', '==', uid), limit(100));
    const unsubBills = onSnapshot(
      billsQuery,
      (snap) => {
        const list: Bill[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const m = Number(d.targetMonth);
          list.push({
            id: docSnap.id,
            ownerId: uid,
            title: String(d.title || ''),
            amountMad: Number(d.amountMad) || 0,
            targetMonth: m === 2 ? 2 : m === 3 ? 3 : 1,
            status: (d.status as BillStatus) || 'pending',
            notes: String(d.notes || ''),
          });
        });
        setBills(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, billsPath);
      }
    );

    const microPath = `users/${uid}/microEntries`;
    const microQuery = query(collection(db, microPath), where('ownerId', '==', uid), limit(200));
    const unsubMicro = onSnapshot(
      microQuery,
      (snap) => {
        const list: MicroFinanceEntry[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            ownerId: uid,
            title: String(d.title || ''),
            amountMad: Number(d.amountMad) || 0,
            kind: (d.kind as MicroEntryKind) === 'spent' ? 'spent' : 'saved',
            dateStr: String(d.dateStr || ''),
          });
        });
        setMicroEntries(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, microPath);
      }
    );

    return () => {
      unsubProfile();
      unsubLogs();
      unsubHabits();
      unsubReviews();
      unsubFiles();
      unsubBills();
      unsubMicro();
    };
  }, [authReady, uid]);

  // Merged list of all habits (built-in + overrides + custom), split into active and archived
  const { habits, archivedHabits } = useMemo(() => {
    const owner = uid ?? 'local';
    const overrideByBuiltInKey = new Map<string, HabitItem>();
    const customList: HabitItem[] = [];

    for (const item of habitOverrides) {
      if (item.builtInKey) {
        overrideByBuiltInKey.set(item.builtInKey, item);
      } else {
        customList.push(item);
      }
    }

    const mergedBuiltIns: HabitItem[] = DAILY_HABITS.map((def, idx) => {
      const override = overrideByBuiltInKey.get(def.key);
      if (override) return override;
      return {
        id: `builtin_${def.key}`,
        ownerId: owner,
        builtInKey: def.key,
        title: def.title,
        application: def.application,
        icon: def.emoji,
        orderIndex: idx,
        archived: false,
      };
    });

    const combined = [...mergedBuiltIns, ...customList].sort(
      (a, b) => a.orderIndex - b.orderIndex
    );

    return {
      habits: combined.filter((h) => !h.archived),
      archivedHabits: combined.filter((h) => h.archived),
    };
  }, [habitOverrides, uid]);

  // Habits CRUD
  const addHabit = useCallback(
    async (title: string, application: string, icon?: string) => {
      const cleanTitle = sanitizeStr(title, SCHEMA_LIMITS.HABIT_TITLE_MAX_LENGTH);
      if (!cleanTitle) return;
      const customCount = habitOverrides.filter((h) => !h.builtInKey).length;
      if (customCount >= SCHEMA_LIMITS.MAX_CUSTOM_HABITS) return;

      const cleanApp = sanitizeStr(application, SCHEMA_LIMITS.HABIT_APPLICATION_MAX_LENGTH);
      const cleanIcon = sanitizeStr(
        icon?.trim() || inferHabitEmoji(cleanTitle, cleanApp),
        SCHEMA_LIMITS.HABIT_ICON_MAX_LENGTH
      );
      const id = generateSafeId('habit');
      const owner = uid ?? 'local';
      const maxOrder = Math.max(
        DAILY_HABITS.length - 1,
        ...habitOverrides.map((h) => h.orderIndex)
      );
      const orderIndex = clampNum(maxOrder + 1, 0, 100);

      const newHabit: HabitItem = {
        id,
        ownerId: owner,
        builtInKey: '',
        title: cleanTitle,
        application: cleanApp,
        icon: cleanIcon,
        orderIndex,
        archived: false,
      };

      if (!uid) {
        setHabitOverrides((prev) => [...prev, newHabit]);
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/habits/${id}`;
      try {
        await setDoc(doc(db, `users/${uid}/habits`, id), {
          ownerId: uid,
          builtInKey: '',
          title: newHabit.title,
          application: newHabit.application,
          icon: newHabit.icon,
          orderIndex: newHabit.orderIndex,
          archived: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, habitOverrides, ensureCloudProfile]
  );

  const updateHabit = useCallback(
    async (habit: HabitItem, title: string, application: string, icon?: string) => {
      const cleanTitle = sanitizeStr(title, SCHEMA_LIMITS.HABIT_TITLE_MAX_LENGTH);
      if (!cleanTitle) return;
      const cleanApp = sanitizeStr(application, SCHEMA_LIMITS.HABIT_APPLICATION_MAX_LENGTH);
      const cleanIcon = sanitizeStr(
        icon?.trim() || resolveHabitEmoji({ ...habit, title: cleanTitle, application: cleanApp }),
        SCHEMA_LIMITS.HABIT_ICON_MAX_LENGTH
      );
      const owner = uid ?? 'local';
      const existsInOverrides = habitOverrides.some((h) => h.id === habit.id);

      const updated: HabitItem = {
        ...habit,
        ownerId: owner,
        title: cleanTitle,
        application: cleanApp,
        icon: cleanIcon,
      };

      if (!uid) {
        setHabitOverrides((prev) =>
          existsInOverrides
            ? prev.map((h) => (h.id === habit.id ? updated : h))
            : [...prev, updated]
        );
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/habits/${habit.id}`;
      const docRef = doc(db, `users/${uid}/habits`, habit.id);
      try {
        if (existsInOverrides) {
          await updateDoc(docRef, {
            title: updated.title,
            application: updated.application,
            icon: updated.icon,
            orderIndex: updated.orderIndex,
            archived: updated.archived,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: uid,
            builtInKey: updated.builtInKey,
            title: updated.title,
            application: updated.application,
            icon: updated.icon,
            orderIndex: updated.orderIndex,
            archived: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existsInOverrides ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    },
    [uid, habitOverrides, ensureCloudProfile]
  );

  const deleteOrArchiveHabit = useCallback(
    async (habit: HabitItem) => {
      const existsInOverrides = habitOverrides.some((h) => h.id === habit.id);
      if (!habit.builtInKey) {
        if (!uid) {
          setHabitOverrides((prev) => prev.filter((h) => h.id !== habit.id));
          return;
        }
        const path = `users/${uid}/habits/${habit.id}`;
        try {
          await deleteDoc(doc(db, `users/${uid}/habits`, habit.id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
        return;
      }

      const owner = uid ?? 'local';
      const archivedItem: HabitItem = { ...habit, ownerId: owner, archived: true };
      if (!uid) {
        setHabitOverrides((prev) =>
          existsInOverrides
            ? prev.map((h) => (h.id === habit.id ? archivedItem : h))
            : [...prev, archivedItem]
        );
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/habits/${habit.id}`;
      const docRef = doc(db, `users/${uid}/habits`, habit.id);
      try {
        if (existsInOverrides) {
          await updateDoc(docRef, {
            archived: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: uid,
            builtInKey: archivedItem.builtInKey,
            title: archivedItem.title,
            application: archivedItem.application,
            icon: sanitizeStr(
              archivedItem.icon?.trim() || resolveHabitEmoji(archivedItem),
              SCHEMA_LIMITS.HABIT_ICON_MAX_LENGTH
            ),
            orderIndex: archivedItem.orderIndex,
            archived: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existsInOverrides ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    },
    [uid, habitOverrides, ensureCloudProfile]
  );

  const restoreHabit = useCallback(
    async (habit: HabitItem) => {
      if (!uid) {
        setHabitOverrides((prev) =>
          prev.map((h) => (h.id === habit.id ? { ...h, archived: false } : h))
        );
        return;
      }
      await ensureCloudProfile(uid);
      const path = `users/${uid}/habits/${habit.id}`;
      try {
        await updateDoc(doc(db, `users/${uid}/habits`, habit.id), {
          archived: false,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, ensureCloudProfile]
  );

  // Weekly Reviews CRUD
  const upsertWeeklyReview = useCallback(
    async (
      weekNumber: number,
      data: { biggestWin: string; mainObstacle: string; nextWeekAdjustment: string }
    ) => {
      const safeWeek = clampNum(Math.round(weekNumber), 1, 13);
      const weekId = `week_${safeWeek}`;
      const owner = uid ?? 'local';
      const existing = weeklyReviews[weekId];

      const next: WeeklyReview = {
        id: weekId,
        ownerId: owner,
        weekNumber: safeWeek,
        biggestWin: sanitizeStr(data.biggestWin, SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH),
        mainObstacle: sanitizeStr(data.mainObstacle, SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH),
        nextWeekAdjustment: sanitizeStr(
          data.nextWeekAdjustment,
          SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH
        ),
      };

      if (!uid) {
        setWeeklyReviews((prev) => ({ ...prev, [weekId]: next }));
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/weeklyReviews/${weekId}`;
      const docRef = doc(db, `users/${uid}/weeklyReviews`, weekId);
      try {
        if (existing) {
          await updateDoc(docRef, {
            biggestWin: next.biggestWin,
            mainObstacle: next.mainObstacle,
            nextWeekAdjustment: next.nextWeekAdjustment,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: uid,
            weekNumber: next.weekNumber,
            biggestWin: next.biggestWin,
            mainObstacle: next.mainObstacle,
            nextWeekAdjustment: next.nextWeekAdjustment,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    },
    [uid, weeklyReviews, ensureCloudProfile]
  );

  // Explicit user action: import CSV starter data into cloud account
  const importStarterToCloud = useCallback(async () => {
    if (!uid) return;
    await ensureCloudProfile(uid);
    const todayIso = formatIsoDate(new Date());
    const starter = createCsvStarterData(uid, todayIso);
    const batch = writeBatch(db);
    for (const f of starter.files) {
      batch.set(doc(db, `users/${uid}/pendingFiles`, f.id), {
        ownerId: uid,
        title: sanitizeStr(f.title, SCHEMA_LIMITS.FILE_TITLE_MAX_LENGTH),
        category: sanitizeStr(f.category, SCHEMA_LIMITS.FILE_CATEGORY_MAX_LENGTH),
        status: f.status,
        notes: sanitizeStr(f.notes, SCHEMA_LIMITS.FILE_NOTES_MAX_LENGTH),
        fiveMinStarted: f.fiveMinStarted,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const b of starter.bills) {
      batch.set(doc(db, `users/${uid}/bills`, b.id), {
        ownerId: uid,
        title: sanitizeStr(b.title, SCHEMA_LIMITS.BILL_TITLE_MAX_LENGTH),
        amountMad: clampNum(b.amountMad, 0, SCHEMA_LIMITS.BILL_MAX_AMOUNT),
        targetMonth: b.targetMonth,
        status: b.status,
        notes: sanitizeStr(b.notes, SCHEMA_LIMITS.BILL_NOTES_MAX_LENGTH),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const m of starter.microEntries) {
      batch.set(doc(db, `users/${uid}/microEntries`, m.id), {
        ownerId: uid,
        title: sanitizeStr(m.title, SCHEMA_LIMITS.MICRO_TITLE_MAX_LENGTH),
        amountMad: clampNum(m.amountMad, 0, SCHEMA_LIMITS.MICRO_MAX_AMOUNT),
        kind: m.kind,
        dateStr: m.dateStr,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }, [uid, ensureCloudProfile]);

  const updateStartDate = useCallback(
    async (newStartDate: string) => {
      if (!SCHEMA_LIMITS.DATE_PATTERN.test(newStartDate)) return;
      setProfile((prev) => ({ ...prev, startDate: newStartDate }));
      if (!uid) return;
      await ensureCloudProfile(uid, newStartDate);
      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          startDate: newStartDate,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, ensureCloudProfile]
  );

  const upsertDailyLog = useCallback(
    async (dayNumber: number, patch: Partial<Omit<DailyLog, 'id' | 'ownerId' | 'dayNumber'>>) => {
      const safeDay = clampNum(Math.round(dayNumber), 1, 90);
      const dayId = `day_${safeDay}`;
      const currentOwner = uid ?? 'local';
      const existingLog = dailyLogs[dayId];
      const base = existingLog ?? createEmptyDayLog(safeDay, profile.startDate, currentOwner);
      const rawCustomIds = patch.completedCustomHabitIds ?? base.completedCustomHabitIds ?? [];
      const safeCustomIds = Array.from(
        new Set(rawCustomIds.filter((id) => typeof id === 'string' && SCHEMA_LIMITS.ID_PATTERN.test(id)))
      ).slice(0, SCHEMA_LIMITS.MAX_CUSTOM_HABITS);

      const rawPrayers = patch.completedPrayers ?? base.completedPrayers ?? [];
      const safePrayers = Array.from(
        new Set(rawPrayers.filter((p): p is PrayerKey => VALID_PRAYER_KEYS.includes(p)))
      ).slice(0, 7);

      const safeHizbs = clampNum(
        Math.round(patch.quranHizbCount ?? base.quranHizbCount ?? 0),
        0,
        SCHEMA_LIMITS.MAX_DAILY_HIZBS
      );

      const next: DailyLog = {
        ...base,
        ...patch,
        id: dayId,
        ownerId: currentOwner,
        dayNumber: safeDay,
        dateStr:
          patch.dateStr && SCHEMA_LIMITS.DATE_PATTERN.test(patch.dateStr)
            ? patch.dateStr
            : addDaysToIso(profile.startDate, safeDay - 1),
        deepWorkHours: clampNum(
          Number((patch.deepWorkHours ?? base.deepWorkHours).toFixed(2)),
          0,
          16
        ),
        eyeRestSessions: clampNum(Math.round(patch.eyeRestSessions ?? base.eyeRestSessions), 0, 20),
        journalNote: sanitizeStr(
          patch.journalNote ?? base.journalNote,
          SCHEMA_LIMITS.JOURNAL_MAX_LENGTH
        ),
        completedCustomHabitIds: safeCustomIds,
        quranHizbCount: safeHizbs,
        completedPrayers: safePrayers,
      };

      if (!uid) {
        setDailyLogs((prev) => ({ ...prev, [dayId]: next }));
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/dailyLogs/${dayId}`;
      const docRef = doc(db, `users/${uid}/dailyLogs`, dayId);
      try {
        if (existingLog) {
          await updateDoc(docRef, {
            dateStr: next.dateStr,
            noSmartphone: next.noSmartphone,
            deepWorkHours: next.deepWorkHours,
            eyeRest4515: next.eyeRest4515,
            eyeRestSessions: next.eyeRestSessions,
            breakfastBeforeCoffee: next.breakfastBeforeCoffee,
            surahBaqarah: next.surahBaqarah,
            walkingExercise: next.walkingExercise,
            prayersAdhkar: next.prayersAdhkar,
            readingWriting: next.readingWriting,
            noImpulseSpending: next.noImpulseSpending,
            journalNote: next.journalNote,
            completedCustomHabitIds: next.completedCustomHabitIds,
            quranHizbCount: next.quranHizbCount,
            completedPrayers: next.completedPrayers,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: uid,
            dayNumber: next.dayNumber,
            dateStr: next.dateStr,
            noSmartphone: next.noSmartphone,
            deepWorkHours: next.deepWorkHours,
            eyeRest4515: next.eyeRest4515,
            eyeRestSessions: next.eyeRestSessions,
            breakfastBeforeCoffee: next.breakfastBeforeCoffee,
            surahBaqarah: next.surahBaqarah,
            walkingExercise: next.walkingExercise,
            prayersAdhkar: next.prayersAdhkar,
            readingWriting: next.readingWriting,
            noImpulseSpending: next.noImpulseSpending,
            journalNote: next.journalNote,
            completedCustomHabitIds: next.completedCustomHabitIds,
            quranHizbCount: next.quranHizbCount,
            completedPrayers: next.completedPrayers,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existingLog ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    },
    [uid, dailyLogs, profile.startDate, ensureCloudProfile]
  );

  const toggleHabitForDay = useCallback(
    async (dayNumber: number, habit: HabitItem) => {
      const safeDay = clampNum(Math.round(dayNumber), 1, 90);
      const dayKey = `day_${safeDay}`;
      const log =
        dailyLogs[dayKey] ?? createEmptyDayLog(safeDay, profile.startDate, uid ?? 'local');
      if (habit.builtInKey) {
        await upsertDailyLog(safeDay, { [habit.builtInKey]: !log[habit.builtInKey] });
        return;
      }
      const currentIds = Array.isArray(log.completedCustomHabitIds)
        ? log.completedCustomHabitIds
        : [];
      const exists = currentIds.includes(habit.id);
      const nextIds = exists
        ? currentIds.filter((id) => id !== habit.id)
        : [...currentIds, habit.id];
      await upsertDailyLog(safeDay, { completedCustomHabitIds: nextIds });
    },
    [dailyLogs, profile.startDate, uid, upsertDailyLog]
  );

  const togglePrayerForDay = useCallback(
    async (dayNumber: number, prayer: PrayerKey) => {
      const safeDay = clampNum(Math.round(dayNumber), 1, 90);
      const dayKey = `day_${safeDay}`;
      const log =
        dailyLogs[dayKey] ?? createEmptyDayLog(safeDay, profile.startDate, uid ?? 'local');
      const current = Array.isArray(log.completedPrayers) ? log.completedPrayers : [];
      const exists = current.includes(prayer);
      const next = exists ? current.filter((p) => p !== prayer) : [...current, prayer];
      const fivePrayersDone = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).every(
        (p) => next.includes(p)
      );
      await upsertDailyLog(safeDay, {
        completedPrayers: next,
        prayersAdhkar: fivePrayersDone ? true : log.prayersAdhkar,
      });
    },
    [dailyLogs, profile.startDate, uid, upsertDailyLog]
  );

  // Pending Files / Smart Tasks CRUD
  const addPendingFile = useCallback(
    async (title: string, category: string, notes: string): Promise<string | null> => {
      const cleanTitle = sanitizeStr(title, SCHEMA_LIMITS.FILE_TITLE_MAX_LENGTH);
      if (!cleanTitle) return null;
      const cleanCategory = sanitizeStr(category || 'عام', SCHEMA_LIMITS.FILE_CATEGORY_MAX_LENGTH);
      const cleanNotes = sanitizeStr(notes, SCHEMA_LIMITS.FILE_NOTES_MAX_LENGTH);
      const hasActive = files.some((f) => f.status === 'active');
      const status: PendingFileStatus = hasActive ? 'queued' : 'active';
      const id = generateSafeId('file');
      const currentOwner = uid ?? 'local';

      const newFile: PendingFile = {
        id,
        ownerId: currentOwner,
        title: cleanTitle,
        category: cleanCategory,
        status,
        notes: cleanNotes,
        fiveMinStarted: false,
      };

      if (!uid) {
        setFiles((prev) => [newFile, ...prev]);
        return id;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/pendingFiles/${id}`;
      try {
        await setDoc(doc(db, `users/${uid}/pendingFiles`, id), {
          ownerId: uid,
          title: newFile.title,
          category: newFile.category,
          status: newFile.status,
          notes: newFile.notes,
          fiveMinStarted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
        return null;
      }
    },
    [uid, files, ensureCloudProfile]
  );

  const updatePendingFileStatus = useCallback(
    async (fileId: string, status: PendingFileStatus, fiveMinStarted?: boolean) => {
      const target = files.find((f) => f.id === fileId);
      if (!target || target.status === 'completed') return;

      const nextFiveMin = fiveMinStarted ?? target.fiveMinStarted;
      if (!uid) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileId ? { ...f, status, fiveMinStarted: nextFiveMin } : f
          )
        );
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/pendingFiles/${fileId}`;
      try {
        await updateDoc(doc(db, `users/${uid}/pendingFiles`, fileId), {
          status,
          fiveMinStarted: nextFiveMin,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, files, ensureCloudProfile]
  );

  const updatePendingFileDetails = useCallback(
    async (fileId: string, title: string, category: string, notes: string) => {
      const target = files.find((f) => f.id === fileId);
      if (!target) return;
      const cleanTitle = sanitizeStr(title, SCHEMA_LIMITS.FILE_TITLE_MAX_LENGTH);
      if (!cleanTitle) return;
      const cleanCategory = sanitizeStr(
        category || target.category || 'عام',
        SCHEMA_LIMITS.FILE_CATEGORY_MAX_LENGTH
      );
      const cleanNotes = sanitizeStr(notes, SCHEMA_LIMITS.FILE_NOTES_MAX_LENGTH);

      if (!uid) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileId
              ? { ...f, title: cleanTitle, category: cleanCategory, notes: cleanNotes }
              : f
          )
        );
        return;
      }

      if (target.status === 'completed') return;
      await ensureCloudProfile(uid);
      const path = `users/${uid}/pendingFiles/${fileId}`;
      try {
        await updateDoc(doc(db, `users/${uid}/pendingFiles`, fileId), {
          title: cleanTitle,
          category: cleanCategory,
          notes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, files, ensureCloudProfile]
  );

  const deletePendingFile = useCallback(
    async (fileId: string) => {
      if (!uid) {
        setFiles((prev) => prev.filter((f) => f.id !== fileId));
        return;
      }
      const path = `users/${uid}/pendingFiles/${fileId}`;
      try {
        await deleteDoc(doc(db, `users/${uid}/pendingFiles`, fileId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Bills CRUD
  const addBill = useCallback(
    async (title: string, amountMad: number, targetMonth: 1 | 2 | 3, notes: string) => {
      const cleanTitle = sanitizeStr(title, SCHEMA_LIMITS.BILL_TITLE_MAX_LENGTH);
      if (!cleanTitle) return;
      const safeAmount = clampNum(Math.round(amountMad * 100) / 100, 0, SCHEMA_LIMITS.BILL_MAX_AMOUNT);
      const cleanNotes = sanitizeStr(notes, SCHEMA_LIMITS.BILL_NOTES_MAX_LENGTH);
      const id = generateSafeId('bill');
      const currentOwner = uid ?? 'local';

      const newBill: Bill = {
        id,
        ownerId: currentOwner,
        title: cleanTitle,
        amountMad: safeAmount,
        targetMonth,
        status: 'pending',
        notes: cleanNotes,
      };

      if (!uid) {
        setBills((prev) => [newBill, ...prev]);
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/bills/${id}`;
      try {
        await setDoc(doc(db, `users/${uid}/bills`, id), {
          ownerId: uid,
          title: newBill.title,
          amountMad: newBill.amountMad,
          targetMonth: newBill.targetMonth,
          status: 'pending',
          notes: newBill.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, ensureCloudProfile]
  );

  const markBillPaid = useCallback(
    async (billId: string) => {
      const target = bills.find((b) => b.id === billId);
      if (!target || target.status === 'paid') return;

      if (!uid) {
        setBills((prev) =>
          prev.map((b) => (b.id === billId ? { ...b, status: 'paid' } : b))
        );
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/bills/${billId}`;
      try {
        await updateDoc(doc(db, `users/${uid}/bills`, billId), {
          status: 'paid',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, bills, ensureCloudProfile]
  );

  const deleteBill = useCallback(
    async (billId: string) => {
      if (!uid) {
        setBills((prev) => prev.filter((b) => b.id !== billId));
        return;
      }
      const path = `users/${uid}/bills/${billId}`;
      try {
        await deleteDoc(doc(db, `users/${uid}/bills`, billId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Micro-expenses / Savings CRUD
  const addMicroEntry = useCallback(
    async (title: string, amountMad: number, kind: MicroEntryKind) => {
      const cleanTitle = sanitizeStr(title, SCHEMA_LIMITS.MICRO_TITLE_MAX_LENGTH);
      if (!cleanTitle) return;
      const safeAmount = clampNum(
        Math.round(amountMad * 100) / 100,
        0,
        SCHEMA_LIMITS.MICRO_MAX_AMOUNT
      );
      const id = generateSafeId('micro');
      const dateStr = formatIsoDate(new Date());
      const currentOwner = uid ?? 'local';

      const entry: MicroFinanceEntry = {
        id,
        ownerId: currentOwner,
        title: cleanTitle,
        amountMad: safeAmount,
        kind,
        dateStr,
      };

      if (!uid) {
        setMicroEntries((prev) => [entry, ...prev]);
        return;
      }

      await ensureCloudProfile(uid);
      const path = `users/${uid}/microEntries/${id}`;
      try {
        await setDoc(doc(db, `users/${uid}/microEntries`, id), {
          ownerId: uid,
          title: entry.title,
          amountMad: entry.amountMad,
          kind: entry.kind,
          dateStr: entry.dateStr,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid, ensureCloudProfile]
  );

  const deleteMicroEntry = useCallback(
    async (entryId: string) => {
      if (!uid) {
        setMicroEntries((prev) => prev.filter((e) => e.id !== entryId));
        return;
      }
      const path = `users/${uid}/microEntries/${entryId}`;
      try {
        await deleteDoc(doc(db, `users/${uid}/microEntries`, entryId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Compute all Live KPIs + Streaks + Quran Hizbs automatically
  const kpis: ChallengeKPIs = useMemo(() => {
    const allLogs = Object.values(dailyLogs);
    const activeLogs = allLogs.filter(isLogActive);
    const elapsedDays = activeLogs.length;

    let totalDeepWorkHours = 0;
    let noSmartphoneDays = 0;
    let surahBaqarahDays = 0;
    let eyeRestDays = 0;
    let walkingDays = 0;
    let breakfastDays = 0;
    let totalChecksCompleted = 0;
    let totalQuranHizbs = 0;

    const activeHabitCount = Math.max(1, habits.length);

    for (const log of activeLogs) {
      totalDeepWorkHours += log.deepWorkHours;
      totalQuranHizbs += log.quranHizbCount ?? 0;
      if (log.noSmartphone) noSmartphoneDays++;
      if (log.surahBaqarah) surahBaqarahDays++;
      if (log.eyeRest4515) eyeRestDays++;
      if (log.walkingExercise) walkingDays++;
      if (log.breakfastBeforeCoffee) breakfastDays++;

      const dayChecks = habits.filter((h) => isHabitCompletedInLog(h, log)).length;
      totalChecksCompleted += dayChecks;
    }

    // Streak calculations:
    // A committed day has >= 50% active habits completed.
    // A day protected by a Streak Shield bridges the streak without breaking it (and does not artificially inflate streak length by itself).
    const threshold = Math.max(1, Math.ceil(activeHabitCount * 0.5));
    let longestStreak = 0;
    let runningStreak = 0;
    let lastCommittedDay = 0;

    for (let d = 1; d <= 90; d++) {
      const key = `day_${d}`;
      const log = dailyLogs[key];
      const done = log ? habits.filter((h) => isHabitCompletedInLog(h, log)).length : 0;
      const isExcused = Boolean(excusedDays[key]);
      if (done >= threshold) {
        runningStreak++;
        lastCommittedDay = d;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
      } else if (isExcused) {
        // Shield bridges streak seamlessly without resetting runningStreak
      } else {
        runningStreak = 0;
      }
    }

    // Current streak ends at the latest committed day counting backwards, bridging excused days
    let currentStreak = 0;
    if (lastCommittedDay > 0) {
      for (let d = lastCommittedDay; d >= 1; d--) {
        const key = `day_${d}`;
        const log = dailyLogs[key];
        const done = log ? habits.filter((h) => isHabitCompletedInLog(h, log)).length : 0;
        if (done >= threshold) {
          currentStreak++;
        } else if (excusedDays[key]) {
          continue;
        } else {
          break;
        }
      }
    }

    const commitmentRate =
      elapsedDays > 0
        ? Math.round((totalChecksCompleted / (elapsedDays * activeHabitCount)) * 1000) / 10
        : 0;

    const completedFilesCount = files.filter((f) => f.status === 'completed').length;
    const paidBillsMad = bills
      .filter((b) => b.status === 'paid')
      .reduce((acc, b) => acc + b.amountMad, 0);
    const remainingBillsMad = bills
      .filter((b) => b.status === 'pending')
      .reduce((acc, b) => acc + b.amountMad, 0);
    const totalSavedMad = microEntries
      .filter((m) => m.kind === 'saved')
      .reduce((acc, m) => acc + m.amountMad, 0);
    const totalSpentMad = microEntries
      .filter((m) => m.kind === 'spent')
      .reduce((acc, m) => acc + m.amountMad, 0);

    return {
      elapsedDays,
      commitmentRate,
      totalDeepWorkHours: Math.round(totalDeepWorkHours * 10) / 10,
      noSmartphoneDays,
      surahBaqarahDays,
      eyeRestDays,
      walkingDays,
      breakfastDays,
      completedFilesCount,
      paidBillsMad,
      remainingBillsMad,
      totalSavedMad,
      totalSpentMad,
      currentStreak,
      longestStreak,
      totalQuranHizbs,
    };
  }, [dailyLogs, habits, files, bills, microEntries, excusedDays]);

  const activateStreakShield = useCallback(
    (dayNumber: number, reasonKey: ExcuseReasonKey, note: string) => {
      const safeDay = clampNum(Math.round(dayNumber), 1, 90);
      const key = `day_${safeDay}`;
      setExcusedDays((prev) => {
        const alreadyExcused = Boolean(prev[key]);
        const month = getMonthForDay(safeDay);
        const usage = getMonthlyShieldUsage(prev, month);
        if (!alreadyExcused && usage.remaining <= 0) {
          return prev;
        }
        return {
          ...prev,
          [key]: {
            dayNumber: safeDay,
            reasonKey,
            note: sanitizeStr(note, 140),
            createdAt: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const removeStreakShield = useCallback((dayNumber: number) => {
    const safeDay = clampNum(Math.round(dayNumber), 1, 90);
    const key = `day_${safeDay}`;
    setExcusedDays((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const exportPhoneDatabase = useCallback(() => {
    exportDatabaseToJsonFile({
      profile,
      dailyLogs,
      habitOverrides,
      weeklyReviews,
      files,
      bills,
      microEntries,
      excusedDays,
      smartTasksMeta: loadSmartTasksMeta(),
      savingsSheet: loadSavingsSheet(),
    });
  }, [profile, dailyLogs, habitOverrides, weeklyReviews, files, bills, microEntries, excusedDays]);

  const importPhoneDatabase = useCallback(
    async (rawJson: string): Promise<{ ok: boolean; message: string }> => {
      const validated = parseAndValidateBackupJson(rawJson);
      if (!validated) {
        return {
          ok: false,
          message: 'تعذر قراءة الملف — تأكد من أنه نسخة احتياطية صالحة بصيغة JSON من هذا التطبيق.',
        };
      }

      if (validated.smartTasksMeta) {
        saveSmartTasksMeta(validated.smartTasksMeta);
      }
      if (validated.savingsSheet) {
        saveSavingsSheet(validated.savingsSheet);
      }

      if (!uid) {
        localDbHydratedRef.current = true;
        setProfile(validated.profile);
        setDailyLogs(validated.dailyLogs);
        setHabitOverrides(validated.habitOverrides);
        setWeeklyReviews(validated.weeklyReviews);
        setFiles(validated.files);
        setBills(validated.bills);
        setMicroEntries(validated.microEntries);
        setExcusedDays(validated.excusedDays ?? {});
        await saveSnapshotToPhoneDb(validated);
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(validated));
        } catch {
          // ignore
        }
        return {
          ok: true,
          message: 'تمت استعادة قاعدة البيانات والمهام الذكية على هاتفك بنجاح.',
        };
      }

      // When signed in, also sync imported backup cleanly into Firestore
      await ensureCloudProfile(uid, validated.profile.startDate);
      const batch = writeBatch(db);
      batch.set(
        doc(db, 'users', uid),
        {
          ownerId: uid,
          startDate: validated.profile.startDate,
          dailyDeepWorkTargetHours: validated.profile.dailyDeepWorkTargetHours,
          totalTargetFiles: validated.profile.totalTargetFiles,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      for (const log of Object.values(validated.dailyLogs)) {
        batch.set(doc(db, `users/${uid}/dailyLogs`, log.id), {
          ownerId: uid,
          dayNumber: log.dayNumber,
          dateStr: log.dateStr,
          noSmartphone: log.noSmartphone,
          deepWorkHours: log.deepWorkHours,
          eyeRest4515: log.eyeRest4515,
          eyeRestSessions: log.eyeRestSessions,
          breakfastBeforeCoffee: log.breakfastBeforeCoffee,
          surahBaqarah: log.surahBaqarah,
          walkingExercise: log.walkingExercise,
          prayersAdhkar: log.prayersAdhkar,
          readingWriting: log.readingWriting,
          noImpulseSpending: log.noImpulseSpending,
          journalNote: log.journalNote,
          completedCustomHabitIds: log.completedCustomHabitIds,
          quranHizbCount: log.quranHizbCount,
          completedPrayers: log.completedPrayers,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const h of validated.habitOverrides) {
        batch.set(doc(db, `users/${uid}/habits`, h.id), {
          ownerId: uid,
          builtInKey: h.builtInKey,
          title: h.title,
          application: h.application,
          icon: h.icon ?? '',
          orderIndex: h.orderIndex,
          archived: h.archived,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const r of Object.values(validated.weeklyReviews)) {
        batch.set(doc(db, `users/${uid}/weeklyReviews`, r.id), {
          ownerId: uid,
          weekNumber: r.weekNumber,
          biggestWin: r.biggestWin,
          mainObstacle: r.mainObstacle,
          nextWeekAdjustment: r.nextWeekAdjustment,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const f of validated.files) {
        batch.set(doc(db, `users/${uid}/pendingFiles`, f.id), {
          ownerId: uid,
          title: f.title,
          category: f.category,
          status: f.status,
          notes: f.notes,
          fiveMinStarted: f.fiveMinStarted,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const b of validated.bills) {
        batch.set(doc(db, `users/${uid}/bills`, b.id), {
          ownerId: uid,
          title: b.title,
          amountMad: b.amountMad,
          targetMonth: b.targetMonth,
          status: b.status,
          notes: b.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const m of validated.microEntries) {
        batch.set(doc(db, `users/${uid}/microEntries`, m.id), {
          ownerId: uid,
          title: m.title,
          amountMad: m.amountMad,
          kind: m.kind,
          dateStr: m.dateStr,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        return {
          ok: true,
          message: 'تمت استعادة النسخة الاحتياطية ومزامنتها بنجاح.',
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
      }
    },
    [uid, ensureCloudProfile]
  );

  return {
    user,
    authReady,
    cloudLoading,
    syncError,
    profileExistsInCloud,
    phoneDbInfo,
    profile,
    dailyLogs,
    habits,
    archivedHabits,
    weeklyReviews,
    files,
    bills,
    microEntries,
    excusedDays,
    kpis,
    updateStartDate,
    upsertDailyLog,
    toggleHabitForDay,
    togglePrayerForDay,
    activateStreakShield,
    removeStreakShield,
    upsertWeeklyReview,
    addHabit,
    updateHabit,
    deleteOrArchiveHabit,
    restoreHabit,
    addPendingFile,
    updatePendingFileStatus,
    updatePendingFileDetails,
    deletePendingFile,
    addBill,
    markBillPaid,
    deleteBill,
    addMicroEntry,
    deleteMicroEntry,
    importStarterToCloud,
    exportPhoneDatabase,
    importPhoneDatabase,
  };
}
