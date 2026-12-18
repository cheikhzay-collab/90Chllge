import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  CalendarCheck2,
  ChevronDown,
  Cloud,
  CloudOff,
  Compass,
  Database,
  Download,
  ListTodo,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  Timer,
  Upload,
  UserCircle2,
  Wallet,
  X,
} from 'lucide-react';
import { AppLaunchSplash } from './components/AppLaunchSplash';
import { CompletionCertificateModal } from './components/CompletionCertificateModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EveningAccountabilityModal } from './components/EveningAccountabilityModal';
import { FilesView, FocusedTaskRef } from './components/FilesView';
import { FinanceView } from './components/FinanceView';
import { FocusTimer4515 } from './components/FocusTimer4515';
import { PinLockScreen, PinSetupModal } from './components/PinLockScreen';
import { PlanSubTab, PlanView } from './components/PlanView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SosModal } from './components/SosModal';
import { TodayView } from './components/TodayView';
import { createEmptyDayLog, useChallengeStore } from './hooks/useChallengeStore';
import { evaluateCommitmentMonitor, sendAppNotification } from './lib/commitmentMonitor';
import { exportChallengeToCsv } from './lib/exportCsv';
import { signInWithGoogle, signOutAccount } from './lib/firebase';
import {
  addMinutesToHHMM,
  computeDailyPrayerTimes,
  PRESET_CITIES,
} from './lib/prayerTimes';
import {
  AUTO_LOCK_OPTIONS,
  AutoLockTimeoutMinutes,
  clearPinSessionUnlock,
  isPinSessionCurrentlyUnlocked,
  loadPinLockConfig,
  markPinSessionUnlocked,
  PinLockConfig,
  savePinLockConfig,
  touchPinSessionActivity,
} from './lib/privacyLock';
import {
  computeOverdueTasksSummary,
  createDefaultTaskMeta,
  evaluateTaskUrgency,
  loadSmartTasksMeta,
  markSmartTaskCompleted,
  SMART_TASKS_UPDATED_EVENT,
  SmartTaskMeta,
} from './lib/smartTasks';
import {
  formatIsoDate,
  getChallengeDateStatus,
  TabId,
  ThemeMode,
} from './types/challenge';

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'اليوم', icon: CalendarCheck2 },
  { id: 'timer', label: 'مؤقت 45/15', icon: Timer },
  { id: 'files', label: 'المهام', icon: ListTodo },
  { id: 'finance', label: 'المالية', icon: Wallet },
  { id: 'plan', label: 'الخطة', icon: Compass },
];

interface ReminderPrefs {
  enabled: boolean;
  breakfastTime: string;
  eveningTime: string;
  postIshaEnabled: boolean;
  postIshaTime: string;
  autoIshaByCity: boolean;
  cityId: string;
  customLat: number | null;
  customLng: number | null;
  postIshaOffsetMin: number;
  middayCheckEnabled: boolean;
  morningAnchorEnabled: boolean;
  morningAnchorTime: string;
  morningAnchorHabitId: string; // '' means auto first habit
}

const REMINDER_STORAGE_KEY = 'challenge_90_reminders_v1';

function loadReminderPrefs(): ReminderPrefs {
  const defaults: ReminderPrefs = {
    enabled: false,
    breakfastTime: '08:00',
    eveningTime: '21:15',
    postIshaEnabled: true,
    postIshaTime: '21:15',
    autoIshaByCity: true,
    cityId: 'casablanca',
    customLat: null,
    customLng: null,
    postIshaOffsetMin: 15,
    middayCheckEnabled: true,
    morningAnchorEnabled: true,
    morningAnchorTime: '07:30',
    morningAnchorHabitId: '',
  };
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ReminderPrefs>;
    const legacyEvening =
      typeof parsed.eveningTime === 'string' ? parsed.eveningTime : defaults.eveningTime;
    return {
      enabled: Boolean(parsed.enabled),
      breakfastTime:
        typeof parsed.breakfastTime === 'string' ? parsed.breakfastTime : defaults.breakfastTime,
      eveningTime: legacyEvening,
      postIshaEnabled:
        typeof parsed.postIshaEnabled === 'boolean' ? parsed.postIshaEnabled : true,
      postIshaTime:
        typeof parsed.postIshaTime === 'string' ? parsed.postIshaTime : legacyEvening,
      autoIshaByCity:
        typeof parsed.autoIshaByCity === 'boolean' ? parsed.autoIshaByCity : true,
      cityId: typeof parsed.cityId === 'string' ? parsed.cityId : defaults.cityId,
      customLat: typeof parsed.customLat === 'number' ? parsed.customLat : null,
      customLng: typeof parsed.customLng === 'number' ? parsed.customLng : null,
      postIshaOffsetMin:
        typeof parsed.postIshaOffsetMin === 'number' && Number.isFinite(parsed.postIshaOffsetMin)
          ? Math.max(5, Math.min(60, parsed.postIshaOffsetMin))
          : 15,
      middayCheckEnabled:
        typeof parsed.middayCheckEnabled === 'boolean' ? parsed.middayCheckEnabled : true,
      morningAnchorEnabled:
        typeof parsed.morningAnchorEnabled === 'boolean' ? parsed.morningAnchorEnabled : true,
      morningAnchorTime:
        typeof parsed.morningAnchorTime === 'string' ? parsed.morningAnchorTime : '07:30',
      morningAnchorHabitId:
        typeof parsed.morningAnchorHabitId === 'string' ? parsed.morningAnchorHabitId : '',
    };
  } catch {
    return defaults;
  }
}

function ChallengeAppContent() {
  const store = useChallengeStore();
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [todayIso, setTodayIso] = useState<string>(() => formatIsoDate(new Date()));
  const dateStatus = useMemo(
    () => getChallengeDateStatus(store.profile.startDate, todayIso),
    [store.profile.startDate, todayIso]
  );
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    getChallengeDateStatus(store.profile.startDate).calendarDay
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('challenge_90_theme');
      if (saved === 'dark' || saved === 'warm' || saved === 'light') return saved;
      return 'light';
    } catch {
      return 'light';
    }
  });
  const [reminders, setReminders] = useState<ReminderPrefs>(() => loadReminderPrefs());
  const [notifStatus, setNotifStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [openSettingsSection, setOpenSettingsSection] = useState<
    'appearance' | 'privacy' | 'challenge' | 'data' | null
  >('appearance');
  const [accountabilityOpen, setAccountabilityOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [planSubTabRequest, setPlanSubTabRequest] = useState<PlanSubTab | undefined>(undefined);
  const [smartTasksMeta, setSmartTasksMeta] = useState<Record<string, SmartTaskMeta>>(() =>
    loadSmartTasksMeta()
  );
  const [tasksNowMs, setTasksNowMs] = useState<number>(() => Date.now());
  const [focusedTask, setFocusedTask] = useState<FocusedTaskRef | null>(null);
  const [pinConfig, setPinConfig] = useState<PinLockConfig>(() => loadPinLockConfig());
  const [isAppLocked, setIsAppLocked] = useState<boolean>(
    () => !isPinSessionCurrentlyUnlocked(loadPinLockConfig())
  );
  const [pinModalMode, setPinModalMode] = useState<'setup' | 'disable' | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [testNotifFeedback, setTestNotifFeedback] = useState<string | null>(null);
  const [dbBackupFeedback, setDbBackupFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [importingStarter, setImportingStarter] = useState(false);
  const lastFiredMinuteRef = useRef<string>('');
  const lastPinTouchMsRef = useRef<number>(0);
  const remindersSectionRef = useRef<HTMLDivElement | null>(null);
  const dbRestoreInputRef = useRef<HTMLInputElement | null>(null);
  const lastSyncedStartDateRef = useRef<string>(store.profile.startDate);
  const lastSyncedTodayIsoRef = useRef<string>(todayIso);

  // Keep smart tasks overdue count & timer task picker live across all tabs
  useEffect(() => {
    const syncTasks = () => {
      setSmartTasksMeta(loadSmartTasksMeta());
      setTasksNowMs(Date.now());
    };
    const interval = window.setInterval(() => setTasksNowMs(Date.now()), 60_000);
    window.addEventListener(SMART_TASKS_UPDATED_EVENT, syncTasks);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener(SMART_TASKS_UPDATED_EVENT, syncTasks);
    };
  }, []);

  const overdueSummary = useMemo(
    () => computeOverdueTasksSummary(store.files, smartTasksMeta, tasksNowMs),
    [store.files, smartTasksMeta, tasksNowMs]
  );

  const availableFocusTasks = useMemo<FocusedTaskRef[]>(() => {
    return store.files
      .map((file) => {
        const inferred = file.category && file.category.includes('أسبوع') ? 'weekly' : 'daily';
        const meta =
          smartTasksMeta[file.id] ??
          createDefaultTaskMeta(inferred, file.status === 'completed', tasksNowMs);
        const urgency = evaluateTaskUrgency(meta, tasksNowMs);
        return {
          id: file.id,
          title: file.title,
          cadence: meta.cadence,
          isDone: urgency.isDoneForCurrentCycle,
          priorityScore: urgency.priorityScore,
        };
      })
      .filter((t) => !t.isDone)
      .sort((a, b) => b.priorityScore - a.priorityScore)
      .map(({ id, title, cadence }) => ({ id, title, cadence }));
  }, [store.files, smartTasksMeta, tasksNowMs]);

  const handleStartFocusTask = (task: FocusedTaskRef) => {
    setFocusedTask(task);
    setActiveTab('timer');
  };

  const handleCompleteFocusedTask = (task: FocusedTaskRef) => {
    markSmartTaskCompleted(task.id, task.cadence);
    setFocusedTask(null);
  };

  const handleUpdatePinConfig = (next: PinLockConfig) => {
    const hashChanged = next.pinHash !== pinConfig.pinHash;
    setPinConfig(next);
    savePinLockConfig(next);
    if (!next.enabled) {
      clearPinSessionUnlock();
      setIsAppLocked(false);
    } else if (hashChanged && next.pinHash) {
      markPinSessionUnlocked(next.pinHash);
      setIsAppLocked(false);
    }
  };

  const handleUnlockApp = () => {
    markPinSessionUnlocked(pinConfig.pinHash);
    lastPinTouchMsRef.current = Date.now();
    setIsAppLocked(false);
  };

  const handleManualLockNow = () => {
    clearPinSessionUnlock();
    setAccountSheetOpen(false);
    setIsAppLocked(true);
  };

  // Smart PIN session lifecycle: keeps unlocked smoothly across page refreshes and brief app switches,
  // and only re-locks after the chosen idle/background timeout expires.
  useEffect(() => {
    if (!pinConfig.enabled || isAppLocked) return;

    const recordActivity = (force = false) => {
      const now = Date.now();
      if (force || now - lastPinTouchMsRef.current >= 15_000) {
        lastPinTouchMsRef.current = now;
        touchPinSessionActivity(pinConfig.pinHash);
      }
    };

    recordActivity(true);

    const onUserActivity = () => recordActivity(false);
    const onBeforeUnload = () => recordActivity(true);
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        recordActivity(true);
      } else if (document.visibilityState === 'visible') {
        if (!isPinSessionCurrentlyUnlocked(pinConfig)) {
          clearPinSessionUnlock();
          setIsAppLocked(true);
        } else {
          recordActivity(true);
        }
      }
    };

    window.addEventListener('pointerdown', onUserActivity, { passive: true });
    window.addEventListener('keydown', onUserActivity, { passive: true });
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onVisChange);

    const idleCheckTimer =
      pinConfig.autoLockMinutes > 0
        ? window.setInterval(() => {
            if (!isPinSessionCurrentlyUnlocked(pinConfig)) {
              clearPinSessionUnlock();
              setIsAppLocked(true);
            }
          }, 30_000)
        : null;

    return () => {
      window.removeEventListener('pointerdown', onUserActivity);
      window.removeEventListener('keydown', onUserActivity);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisChange);
      if (idleCheckTimer !== null) {
        window.clearInterval(idleCheckTimer);
      }
    };
  }, [pinConfig, isAppLocked]);

  // Dynamic daily prayer times based on selected city or device GPS
  const dailyPrayerTimes = useMemo(() => {
    const refDate = new Date(`${todayIso}T12:00:00`);
    if (
      reminders.cityId === 'gps' &&
      reminders.customLat !== null &&
      reminders.customLng !== null
    ) {
      return computeDailyPrayerTimes(reminders.customLat, reminders.customLng, refDate, 17.5);
    }
    const city =
      PRESET_CITIES.find((c) => c.id === reminders.cityId) ?? PRESET_CITIES[0];
    return computeDailyPrayerTimes(city.lat, city.lng, refDate, city.ishaAngle);
  }, [todayIso, reminders.cityId, reminders.customLat, reminders.customLng]);

  const effectivePostIshaTime = useMemo(() => {
    if (reminders.autoIshaByCity) {
      return addMinutesToHHMM(dailyPrayerTimes.isha, reminders.postIshaOffsetMin);
    }
    return reminders.postIshaTime;
  }, [
    reminders.autoIshaByCity,
    dailyPrayerTimes.isha,
    reminders.postIshaOffsetMin,
    reminders.postIshaTime,
  ]);

  const selectedMorningHabit = useMemo(() => {
    if (reminders.morningAnchorHabitId) {
      const found = store.habits.find((h) => h.id === reminders.morningAnchorHabitId);
      if (found) return found;
    }
    return store.habits[0] ?? null;
  }, [reminders.morningAnchorHabitId, store.habits]);

  // Real-time calendar rollover: automatically detect when midnight passes or app returns to foreground
  useEffect(() => {
    const checkDateChange = () => {
      const latestIso = formatIsoDate(new Date());
      setTodayIso((prev) => (prev === latestIso ? prev : latestIso));
    };
    const interval = window.setInterval(checkDateChange, 30000);
    window.addEventListener('focus', checkDateChange);
    document.addEventListener('visibilitychange', checkDateChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', checkDateChange);
      document.removeEventListener('visibilitychange', checkDateChange);
    };
  }, []);

  // Automatically jump to the matching calendar day when startDate changes OR a new calendar day arrives
  useEffect(() => {
    const startChanged = lastSyncedStartDateRef.current !== store.profile.startDate;
    const dayRolledOver = lastSyncedTodayIsoRef.current !== todayIso;
    if (startChanged || dayRolledOver) {
      lastSyncedStartDateRef.current = store.profile.startDate;
      lastSyncedTodayIsoRef.current = todayIso;
      setSelectedDay(dateStatus.calendarDay);
    }
  }, [store.profile.startDate, todayIso, dateStatus.calendarDay]);

  // Sync theme classes cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('challenge_90_theme', themeMode);
    } catch {
      // ignore
    }
  }, [themeMode]);

  // Save reminder preferences locally
  useEffect(() => {
    try {
      localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(reminders));
    } catch {
      // ignore
    }
  }, [reminders]);

  const liveTodayLog = useMemo(() => {
    const dayNum = dateStatus.calendarDay;
    return (
      store.dailyLogs[`day_${dayNum}`] ??
      createEmptyDayLog(dayNum, store.profile.startDate, store.profile.ownerId)
    );
  }, [store.dailyLogs, dateStatus.calendarDay, store.profile.startDate, store.profile.ownerId]);

  const liveTodayAssessment = useMemo(
    () =>
      evaluateCommitmentMonitor({
        selectedDay: dateStatus.calendarDay,
        currentLog: liveTodayLog,
        dailyLogs: store.dailyLogs,
        habits: store.habits,
        profile: store.profile,
        kpis: store.kpis,
        isViewingToday: true,
      }),
    [dateStatus.calendarDay, liveTodayLog, store.dailyLogs, store.habits, store.profile, store.kpis]
  );

  // Digital Commitment Monitor, Smart Morning Anchor & Dynamic Post-Isha Accountability scheduler
  useEffect(() => {
    if (!reminders.enabled) return;

    const tickReminders = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const stamp = `${now.toDateString()}_${currentHHMM}`;
      if (lastFiredMinuteRef.current === stamp) return;

      if (reminders.morningAnchorEnabled && currentHHMM === reminders.morningAnchorTime) {
        lastFiredMinuteRef.current = stamp;
        const anchorTitle = selectedMorningHabit?.title ?? 'إبعاد الهاتف والبدء بتركيز';
        void sendAppNotification(
          'تحدي 90 يوماً — عادتك الأساسية لبدء الصباح',
          `ابدأ صباحك الآن بهذه العادة الواحدة فقط: ${anchorTitle}. إنجازها يفتح لك يوماً منضبطاً.`,
          'challenge-morning-anchor'
        );
      } else if (currentHHMM === reminders.breakfastTime) {
        lastFiredMinuteRef.current = stamp;
        void sendAppNotification(
          'تحدي 90 يوماً — قاعدة الصباح',
          'اشرب كوبين من الماء وتناول فطورك الصحي قبل أول قطرة قهوة، وأبعد الهاتف عنك.',
          'challenge-breakfast'
        );
      } else if (
        reminders.middayCheckEnabled &&
        currentHHMM === '14:30' &&
        liveTodayAssessment.todayCompositeScore < 40
      ) {
        lastFiredMinuteRef.current = stamp;
        void sendAppNotification(
          'المراقب الرقمي — تنبيه التزام منتصف اليوم',
          `نسبة التزامك حتى الآن ${liveTodayAssessment.todayCompositeScore}% (${liveTodayAssessment.todayHabitsDone} من ${liveTodayAssessment.todayHabitsTotal} عادات). استدرك الآن بعادة واحدة!`,
          'challenge-midday'
        );
      } else if (reminders.postIshaEnabled && currentHHMM === effectivePostIshaTime) {
        lastFiredMinuteRef.current = stamp;
        const done = liveTodayAssessment.todayHabitsDone;
        const total = liveTodayAssessment.todayHabitsTotal;
        const score = liveTodayAssessment.todayCompositeScore;
        const body =
          done < total
            ? `أنجزت اليوم ${done} من ${total} عادات (${score}%). افتح التطبيق الآن لإتمام محاسبة المساء وتحديد العادات التي التزمت بها.`
            : `أحسنت! التزامك اليوم ${score}% (${done} من ${total} عادات). أداء رائع — اختم ليلتك براحة بال.`;
        void sendAppNotification(
          'المراقب الرقمي — محاسبة المساء بعد العشاء',
          body,
          'challenge-post-isha'
        );
        if (done < total) {
          setSelectedDay(dateStatus.calendarDay);
          setAccountabilityOpen(true);
        }
      }
    };

    const timer = window.setInterval(tickReminders, 20000);
    return () => window.clearInterval(timer);
  }, [
    reminders,
    effectivePostIshaTime,
    selectedMorningHabit,
    liveTodayAssessment,
    dateStatus.calendarDay,
  ]);

  const currentDayLog = useMemo(
    () =>
      store.dailyLogs[`day_${selectedDay}`] ??
      createEmptyDayLog(selectedDay, store.profile.startDate, store.profile.ownerId),
    [store.dailyLogs, selectedDay, store.profile.startDate, store.profile.ownerId]
  );

  const handleLogFocusBlock = async (addHours: number, addEyeRestSession: boolean) => {
    const nextHours = Math.round((currentDayLog.deepWorkHours + addHours) * 100) / 100;
    const nextSessions = addEyeRestSession
      ? currentDayLog.eyeRestSessions + 1
      : currentDayLog.eyeRestSessions;
    await store.upsertDailyLog(selectedDay, {
      deepWorkHours: nextHours,
      eyeRestSessions: nextSessions,
      eyeRest4515: addEyeRestSession ? true : currentDayLog.eyeRest4515,
    });
  };

  const handleToggleReminders = async () => {
    if (reminders.enabled) {
      setReminders((prev) => ({ ...prev, enabled: false }));
      return;
    }
    if (typeof Notification === 'undefined') {
      setNotifStatus('unsupported');
      return;
    }
    if (Notification.permission === 'granted') {
      setNotifStatus('granted');
      setReminders((prev) => ({ ...prev, enabled: true }));
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === 'granted') {
      setReminders((prev) => ({ ...prev, enabled: true, postIshaEnabled: true }));
    }
  };

  const handleTestNotification = async () => {
    setTestNotifFeedback(null);
    if (typeof Notification === 'undefined') {
      setNotifStatus('unsupported');
      setTestNotifFeedback('هذا المتصفح لا يدعم إشعارات النظام.');
      return;
    }
    let perm = Notification.permission;
    if (perm !== 'granted') {
      perm = await Notification.requestPermission();
      setNotifStatus(perm);
    }
    if (perm !== 'granted') {
      setTestNotifFeedback('يرجى السماح بالإشعارات من إعدادات المتصفح أولاً.');
      return;
    }
    setReminders((prev) => ({ ...prev, enabled: true, postIshaEnabled: true }));
    const sent = await sendAppNotification(
      'المراقب الرقمي — محاسبة المساء بعد العشاء',
      `التزمت اليوم بـ ${liveTodayAssessment.todayHabitsDone} من ${liveTodayAssessment.todayHabitsTotal} عادات (${liveTodayAssessment.todayCompositeScore}% · ${liveTodayAssessment.verdictBadge}). افتح المحاسبة لتحديث التزامك.`,
      'challenge-test-notif'
    );
    setTestNotifFeedback(
      sent
        ? 'تم إرسال تنبيه تجريبي بنجاح! سيصلك نفس الإشعار يومياً بعد العشاء.'
        : 'تعذر عرض الإشعار داخل نافذة المعاينة، جرّب فتح التطبيق مباشرة في المتصفح أو تثبيته على الهاتف.'
    );
  };

  const handleDetectGpsForPrayer = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('تحديد الموقع غير مدعوم في هذا المتصفح — اختر مدينتك من القائمة.');
      return;
    }
    setGeoStatus('جارٍ تحديد موقعك لحساب وقت العشاء بدقة...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setReminders((prev) => ({
          ...prev,
          autoIshaByCity: true,
          cityId: 'gps',
          customLat: Number(pos.coords.latitude.toFixed(4)),
          customLng: Number(pos.coords.longitude.toFixed(4)),
        }));
        setGeoStatus('تم ضبط موقعك تلقائياً وحساب وقت صلاة العشاء محلياً على جهازك.');
      },
      () => {
        setGeoStatus('تعذر الوصول للموقع — يمكنك اختيار أقرب مدينة من القائمة.');
      },
      { timeout: 8000 }
    );
  };

  const openReminderSettings = () => {
    setOpenSettingsSection('appearance');
    setAccountSheetOpen(true);
    window.setTimeout(() => {
      remindersSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? 'تعذر إتمام تسجيل الدخول. تأكد من السماح بالنوافذ المنبثقة.'
          : 'حدث خطأ.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutAccount();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleExportCsv = () => {
    exportChallengeToCsv({
      startDate: store.profile.startDate,
      kpis: store.kpis,
      habits: store.habits,
      dailyLogs: store.dailyLogs,
      files: store.files,
      bills: store.bills,
      microEntries: store.microEntries,
      weeklyReviews: store.weeklyReviews,
    });
  };

  const handleRestoreJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = await store.importPhoneDatabase(text);
      setDbBackupFeedback({ ok: result.ok, text: result.message });
    } catch {
      setDbBackupFeedback({
        ok: false,
        text: 'حدث خطأ أثناء قراءة ملف النسخة الاحتياطية.',
      });
    }
  };

  const showCloudStarterPrompt =
    Boolean(store.user) &&
    !store.cloudLoading &&
    store.files.length === 0 &&
    store.bills.length === 0 &&
    store.microEntries.length === 0;

  return (
    <div
      dir="rtl"
      className={`min-h-screen transition-colors ${
        themeMode === 'warm'
          ? 'bg-[#F3EFE6] text-[#221F1A]'
          : 'bg-[#F6F7F5] dark:bg-[#0E1412] text-[#16201B] dark:text-[#EDF2EE]'
      }`}
    >
      {/* Gentle Blue-Light Reduction Shield when Warm Eye-Comfort Mode is active */}
      {themeMode === 'warm' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[70] bg-[#E8B86D]/14 mix-blend-multiply"
        />
      )}

      {/* Top Bar: Clean 3-Zone Desktop Contract & Compact 56px Mobile App Bar */}
      <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/90 dark:bg-[#131B18]/90 backdrop-blur-md border-b border-[#E4E7E2] dark:border-[#23302B]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Emblem + Title */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="inline-flex items-center gap-2.5 text-lg sm:text-xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE] whitespace-nowrap shrink-0"
          >
            <img
              src="/pwa-192x192.png"
              alt=""
              width={32}
              height={32}
              className="w-8 h-8 rounded-[9px] shadow-xs shrink-0"
            />
            <span>تحدي 90 يوماً</span>
          </button>

          {/* Zone 2: Desktop Single-Line Text Navigation Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#4E5D55] dark:text-[#9EB0A6]"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const badgeCount = item.id === 'files' ? overdueSummary.overdueCount : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-[#0F6B52] dark:text-[#2EB88A] border-[#0F6B52] dark:border-[#2EB88A] font-semibold'
                      : 'border-transparent hover:text-[#16201B] dark:hover:text-[#EDF2EE]'
                  }`}
                >
                  <span>{item.label}</span>
                  {badgeCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-mono tabular-nums font-bold inline-flex items-center justify-center leading-none">
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Contextual Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setAccountSheetOpen(true)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F6B52] px-3 py-1.5 text-xs sm:text-sm font-medium text-white hover:bg-[#0C5742] transition-colors whitespace-nowrap shrink-0"
            >
              <UserCircle2 className="w-4 h-4 shrink-0" />
              <span>الإعدادات</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-12">
        {showCloudStarterPrompt && (
          <div className="mb-6 rounded-2xl bg-white dark:bg-[#161E1B] border border-[#C3E3D6] dark:border-[#224A3C] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                حسابك السحابي جاهز للمزامنة
              </p>
              <p className="text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                هل تريد استيراد بيانات البداية من جدول التحدي (ملف منجز، فواتير 450/280 د.م، ووفر 35 د.م)؟
              </p>
            </div>
            <button
              type="button"
              disabled={importingStarter}
              onClick={async () => {
                setImportingStarter(true);
                try {
                  await store.importStarterToCloud();
                } finally {
                  setImportingStarter(false);
                }
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#0F6B52] text-white text-xs sm:text-sm font-semibold hover:bg-[#0C5742] disabled:opacity-50 whitespace-nowrap"
            >
              {importingStarter ? 'جارٍ الاستيراد...' : 'استيراد بيانات الجدول'}
            </button>
          </div>
        )}

        {activeTab === 'today' && (
          <TodayView
            profile={store.profile}
            dailyLogs={store.dailyLogs}
            habits={store.habits}
            archivedHabits={store.archivedHabits}
            excusedDays={store.excusedDays}
            kpis={store.kpis}
            selectedDay={selectedDay}
            dateStatus={dateStatus}
            onSelectDay={setSelectedDay}
            onUpdateStartDate={store.updateStartDate}
            onUpsertDailyLog={store.upsertDailyLog}
            onToggleHabitForDay={store.toggleHabitForDay}
            onTogglePrayerForDay={store.togglePrayerForDay}
            onActivateStreakShield={store.activateStreakShield}
            onRemoveStreakShield={store.removeStreakShield}
            onAddHabit={store.addHabit}
            onUpdateHabit={store.updateHabit}
            onDeleteOrArchiveHabit={store.deleteOrArchiveHabit}
            onRestoreHabit={store.restoreHabit}
            postIshaTime={effectivePostIshaTime}
            remindersEnabled={reminders.enabled && reminders.postIshaEnabled}
            onOpenAccountability={() => setAccountabilityOpen(true)}
            onOpenReminderSettings={openReminderSettings}
            onOpenSos={() => setSosOpen(true)}
            onOpenAnalytics={() => {
              setPlanSubTabRequest('analytics');
              setActiveTab('plan');
            }}
            onOpenCertificate={() => setCertificateOpen(true)}
            onNavigateTab={setActiveTab}
            overdueTasksCount={overdueSummary.overdueCount}
            firstOverdueTaskTitle={overdueSummary.firstOverdueTitle}
          />
        )}

        {activeTab === 'timer' && (
          <FocusTimer4515
            selectedDay={selectedDay}
            startDate={store.profile.startDate}
            currentLog={currentDayLog}
            onLogFocusBlock={handleLogFocusBlock}
            focusedTask={focusedTask}
            availableTasks={availableFocusTasks}
            onSelectFocusedTask={setFocusedTask}
            onCompleteFocusedTask={handleCompleteFocusedTask}
          />
        )}

        {activeTab === 'files' && (
          <FilesView
            files={store.files}
            totalTargetFiles={store.profile.totalTargetFiles}
            onAddFile={store.addPendingFile}
            onUpdateFileStatus={store.updatePendingFileStatus}
            onUpdateFileDetails={store.updatePendingFileDetails}
            onDeleteFile={store.deletePendingFile}
            onStartFocusTask={handleStartFocusTask}
          />
        )}

        {activeTab === 'finance' && (
          <FinanceView
            bills={store.bills}
            microEntries={store.microEntries}
            kpis={store.kpis}
            onAddBill={store.addBill}
            onMarkBillPaid={store.markBillPaid}
            onDeleteBill={store.deleteBill}
            onAddMicroEntry={store.addMicroEntry}
            onDeleteMicroEntry={store.deleteMicroEntry}
          />
        )}

        {activeTab === 'plan' && (
          <PlanView
            profile={store.profile}
            habits={store.habits}
            selectedDay={selectedDay}
            dailyLogs={store.dailyLogs}
            weeklyReviews={store.weeklyReviews}
            kpis={store.kpis}
            excusedDays={store.excusedDays}
            preferredSubTab={planSubTabRequest}
            onUpdateStartDate={store.updateStartDate}
            onAddHabit={store.addHabit}
            onUpdateHabit={store.updateHabit}
            onDeleteOrArchiveHabit={store.deleteOrArchiveHabit}
            onSaveWeeklyReview={store.upsertWeeklyReview}
            onOpenCertificate={() => setCertificateOpen(true)}
          />
        )}
      </main>

      {/* Fixed Mobile Bottom Tab Bar */}
      <nav
        aria-label="شريط التنقل السفلي"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#131B18]/95 backdrop-blur-md border-t border-[#E4E7E2] dark:border-[#23302B] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16 max-w-lg mx-auto px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badgeCount = item.id === 'files' ? overdueSummary.overdueCount : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                  isActive
                    ? 'text-[#0F6B52] dark:text-[#2EB88A]'
                    : 'text-[#6C7A72] dark:text-[#8CA095]'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                  {badgeCount > 0 && (
                    <span className="absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-mono tabular-nums font-bold flex items-center justify-center leading-none">
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </span>
                  )}
                </span>
                <span className="text-xs font-medium leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Clean 4-Section Collapsible Settings Sheet */}
      {accountSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setAccountSheetOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 space-y-3.5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1.5 bg-[#D4DCD6] dark:bg-[#31403A] rounded-full mx-auto -mt-1.5" />

            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                  الإعدادات
                </h2>
                <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  اختر القسم المطلوب للتحكم السريع بدون تعقيد
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountSheetOpen(false)}
                aria-label="إغلاق"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Section 1: Appearance & Smart Reminders */}
            <div className="rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenSettingsSection((s) => (s === 'appearance' ? null : 'appearance'))
                }
                aria-expanded={openSettingsSection === 'appearance'}
                className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-right hover:bg-[#F6F7F5] dark:hover:bg-[#1B2521] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF8F4] dark:bg-[#152B23] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                      المظهر والتنبيهات
                    </p>
                    <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095] truncate">
                      {themeMode === 'dark' ? 'داكن' : themeMode === 'warm' ? 'دافئ للعين' : 'فاتح'}{' '}
                      · {reminders.enabled ? `التنبيهات مفعّلة (${effectivePostIshaTime})` : 'التنبيهات متوقفة'}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#6C7A72] transition-transform shrink-0 ${
                    openSettingsSection === 'appearance' ? 'rotate-180 text-[#0F6B52]' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'appearance' && (
                <div className="px-4 pb-4 pt-2 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-4">
                  {/* 3-Mode Eye-Comfort Theme Selector */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                      مظهر الشاشة وراحة العين
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EEF1EC] dark:bg-[#0E1412]">
                      <button
                        type="button"
                        onClick={() => setThemeMode('light')}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          themeMode === 'light'
                            ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
                            : 'text-[#4E5D55] dark:text-[#9EB0A6]'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>فاتح</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setThemeMode('warm')}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          themeMode === 'warm'
                            ? 'bg-white text-[#92400E] shadow-xs'
                            : 'text-[#4E5D55] dark:text-[#9EB0A6]'
                        }`}
                      >
                        <Sunset className="w-3.5 h-3.5" />
                        <span>دافئ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setThemeMode('dark')}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          themeMode === 'dark'
                            ? 'bg-[#24312C] text-[#EDF2EE] shadow-xs'
                            : 'text-[#4E5D55] dark:text-[#9EB0A6]'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>داكن</span>
                      </button>
                    </div>
                  </div>

                  {/* Smart Local Reminders & Post-Isha Accountability */}
                  <div
                    ref={remindersSectionRef}
                    className="rounded-xl border border-[#C3E3D6] dark:border-[#224A3C] bg-[#F7FBF9] dark:bg-[#111D18] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs sm:text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                          تنبيهات المراقب الرقمي والمحاسبة
                        </p>
                        <p className="text-[11px] text-[#4E5D55] dark:text-[#9EB0A6]">
                          موعد المحاسبة اليوم:{' '}
                          <strong className="font-mono text-[#0F6B52] dark:text-[#6EE7B7]">
                            {effectivePostIshaTime}
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleReminders()}
                        className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          reminders.enabled
                            ? 'bg-[#0F6B52] text-white'
                            : 'bg-white dark:bg-[#23302B] border border-[#D4DCD6] dark:border-[#2C3A34] text-[#16201B] dark:text-[#EDF2EE]'
                        }`}
                      >
                        {reminders.enabled ? (
                          <Bell className="w-3.5 h-3.5" />
                        ) : (
                          <BellOff className="w-3.5 h-3.5" />
                        )}
                        <span>{reminders.enabled ? 'مفعّلة' : 'تفعيل'}</span>
                      </button>
                    </div>

                    {notifStatus === 'denied' && (
                      <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                        تم رفض إذن الإشعارات في المتصفح — يمكنك السماح به من إعدادات الموقع.
                      </p>
                    )}

                    <div className="space-y-2.5 pt-2 border-t border-[#DCEAE3] dark:border-[#1E3B30]">
                      <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE] cursor-pointer">
                        <span>حساب تلقائي بعد صلاة العشاء حسب المدينة</span>
                        <input
                          type="checkbox"
                          checked={reminders.autoIshaByCity}
                          onChange={(e) =>
                            setReminders((prev) => ({
                              ...prev,
                              autoIshaByCity: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 accent-[#0F6B52] shrink-0"
                        />
                      </label>

                      {reminders.autoIshaByCity ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              aria-label="اختر مدينتك لحساب وقت العشاء"
                              value={reminders.cityId}
                              onChange={(e) =>
                                setReminders((prev) => ({ ...prev, cityId: e.target.value }))
                              }
                              className="min-h-[38px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
                            >
                              {reminders.cityId === 'gps' && (
                                <option value="gps">موقعي الحالي (GPS)</option>
                              )}
                              {PRESET_CITIES.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} — {c.country}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label="مدة الانتظار بعد أذان العشاء"
                              value={reminders.postIshaOffsetMin}
                              onChange={(e) =>
                                setReminders((prev) => ({
                                  ...prev,
                                  postIshaOffsetMin: Number(e.target.value),
                                }))
                              }
                              className="min-h-[38px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
                            >
                              <option value={10}>بعد العشاء بـ 10 د</option>
                              <option value={15}>بعد العشاء بـ 15 د</option>
                              <option value={20}>بعد العشاء بـ 20 د</option>
                              <option value={30}>بعد العشاء بـ 30 د</option>
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4E5D55] dark:text-[#9EB0A6]">
                            <span className="font-mono tabular-nums">
                              العشاء: {dailyPrayerTimes.isha} · التنبيه: {effectivePostIshaTime}
                            </span>
                            <button
                              type="button"
                              onClick={handleDetectGpsForPrayer}
                              className="inline-flex items-center gap-1 font-semibold text-[#0F6B52] dark:text-[#34D399] hover:underline"
                            >
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span>موقعي (GPS)</span>
                            </button>
                          </div>
                          {geoStatus && (
                            <p className="text-[11px] text-[#0F6B52] dark:text-[#6EE7B7]">
                              {geoStatus}
                            </p>
                          )}
                        </div>
                      ) : (
                        <label className="flex items-center justify-between gap-2 text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                          <span>وقت المحاسبة اليدوي</span>
                          <input
                            type="time"
                            value={reminders.postIshaTime}
                            onChange={(e) =>
                              setReminders((prev) => ({
                                ...prev,
                                postIshaTime: e.target.value,
                                eveningTime: e.target.value,
                              }))
                            }
                            className="min-h-[38px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]"
                          />
                        </label>
                      )}

                      {/* Morning Anchor + Breakfast + Midday */}
                      <div className="space-y-2 pt-2 border-t border-[#DCEAE3] dark:border-[#1E3B30]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]">
                            <Sunrise className="w-3.5 h-3.5 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
                            <span>تذكير العادة الصباحية الأساسية</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={reminders.morningAnchorEnabled}
                            onChange={(e) =>
                              setReminders((prev) => ({
                                ...prev,
                                morningAnchorEnabled: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-[#0F6B52] shrink-0"
                          />
                        </div>

                        {reminders.morningAnchorEnabled && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              aria-label="العادة الأساسية للتذكير الصباحي"
                              value={reminders.morningAnchorHabitId}
                              onChange={(e) =>
                                setReminders((prev) => ({
                                  ...prev,
                                  morningAnchorHabitId: e.target.value,
                                }))
                              }
                              className="min-h-[38px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
                            >
                              <option value="">تلقائي (أول عادة صباحية)</option>
                              {store.habits.map((h) => (
                                <option key={h.id} value={h.id}>
                                  {h.title}
                                </option>
                              ))}
                            </select>

                            <input
                              type="time"
                              aria-label="وقت تذكير الصباح الباكر"
                              value={reminders.morningAnchorTime}
                              onChange={(e) =>
                                setReminders((prev) => ({
                                  ...prev,
                                  morningAnchorTime: e.target.value,
                                }))
                              }
                              className="min-h-[38px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]"
                            />
                          </div>
                        )}

                        <label className="flex items-center justify-between gap-2 text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                          <span>تذكير الفطور قبل القهوة</span>
                          <input
                            type="time"
                            value={reminders.breakfastTime}
                            onChange={(e) =>
                              setReminders((prev) => ({ ...prev, breakfastTime: e.target.value }))
                            }
                            className="min-h-[36px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2 text-xs font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]"
                          />
                        </label>

                        <label className="flex items-center justify-between gap-2 text-xs text-[#4E5D55] dark:text-[#9EB0A6] cursor-pointer">
                          <span>تنبيه منتصف اليوم (14:30) عند تراجع الالتزام</span>
                          <input
                            type="checkbox"
                            checked={reminders.middayCheckEnabled}
                            onChange={(e) =>
                              setReminders((prev) => ({
                                ...prev,
                                middayCheckEnabled: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-[#0F6B52] shrink-0"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleTestNotification()}
                        className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F6B52] px-3 text-xs font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap"
                      >
                        <Bell className="w-3.5 h-3.5 shrink-0" />
                        <span>تجربة إشعار الآن</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountSheetOpen(false);
                          setAccountabilityOpen(true);
                        }}
                        className="min-h-[40px] px-3 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] bg-white dark:bg-[#161E1B] text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] whitespace-nowrap"
                      >
                        فتح المحاسبة
                      </button>
                    </div>

                    {testNotifFeedback && (
                      <p className="text-xs text-[#0F6B52] dark:text-[#6EE7B7] leading-relaxed">
                        {testNotifFeedback}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Privacy & PIN Lock */}
            <div className="rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenSettingsSection((s) => (s === 'privacy' ? null : 'privacy'))
                }
                aria-expanded={openSettingsSection === 'privacy'}
                className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-right hover:bg-[#F6F7F5] dark:hover:bg-[#1B2521] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF1EC] dark:bg-[#1E2925] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                      الخصوصية والرمز السري (PIN)
                    </p>
                    <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095] truncate">
                      {pinConfig.enabled ? 'مفعّل · محمي برمز من 4 أرقام' : 'غير مفعّل'}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#6C7A72] transition-transform shrink-0 ${
                    openSettingsSection === 'privacy' ? 'rotate-180 text-[#0F6B52]' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'privacy' && (
                <div className="px-4 pb-4 pt-3 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {pinConfig.enabled ? (
                      <>
                        <button
                          type="button"
                          onClick={handleManualLockNow}
                          className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F6B52] px-3 text-xs font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap"
                        >
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>قفل الآن</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPinModalMode('setup')}
                          className="min-h-[40px] px-3 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] whitespace-nowrap"
                        >
                          تغيير الرمز
                        </button>
                        <button
                          type="button"
                          onClick={() => setPinModalMode('disable')}
                          className="min-h-[40px] px-3 rounded-xl border border-[#F0C8B8] dark:border-[#542D1E] text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:bg-[#FDF4F0] dark:hover:bg-[#241610] whitespace-nowrap"
                        >
                          إلغاء القفل
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPinModalMode('setup')}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F6B52] px-3.5 text-xs font-semibold text-white hover:bg-[#0C5742]"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>تفعيل الرمز السري (4 أرقام)</span>
                      </button>
                    )}
                  </div>

                  {pinConfig.enabled && (
                    <div className="pt-2 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <label
                          htmlFor="pin-timeout-select"
                          className="text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]"
                        >
                          القفل التلقائي بعد الخمول
                        </label>
                        <select
                          id="pin-timeout-select"
                          value={pinConfig.autoLockMinutes}
                          onChange={(e) => {
                            const mins = Number(e.target.value) as AutoLockTimeoutMinutes;
                            handleUpdatePinConfig({ ...pinConfig, autoLockMinutes: mins });
                          }}
                          className="min-h-[38px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE]"
                        >
                          {AUTO_LOCK_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095] leading-relaxed">
                        لن يُطلب الرمز مجدداً عند تحديث الصفحة أو الرجوع السريع خلال هذه المهلة.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section 3: Challenge Date, CSV & PWA Install */}
            <div className="rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenSettingsSection((s) => (s === 'challenge' ? null : 'challenge'))
                }
                aria-expanded={openSettingsSection === 'challenge'}
                className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-right hover:bg-[#F6F7F5] dark:hover:bg-[#1B2521] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF1EC] dark:bg-[#1E2925] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                      إعدادات التحدي والتطبيق
                    </p>
                    <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095] font-mono tabular-nums truncate">
                      بداية التحدي: {store.profile.startDate} · تثبيت وتصدير CSV
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#6C7A72] transition-transform shrink-0 ${
                    openSettingsSection === 'challenge' ? 'rotate-180 text-[#0F6B52]' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'challenge' && (
                <div className="px-4 pb-4 pt-3 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE]">
                        تاريخ بداية التحدي
                      </p>
                      <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
                        تُحسب الأيام تلقائياً انطلاقاً منه
                      </p>
                    </div>
                    <input
                      type="date"
                      value={store.profile.startDate}
                      onChange={(e) => void store.updateStartDate(e.target.value)}
                      aria-label="تاريخ بداية التحدي"
                      className="min-h-[40px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] shrink-0"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#EEF1EC] dark:border-[#23302B]">
                    <span className="text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE]">
                      تصدير سجل التحدي (Excel / CSV)
                    </span>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] px-3 text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>تصدير CSV</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#EEF1EC] dark:border-[#23302B]">
                    <span className="text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE]">
                      تثبيت على الشاشة الرئيسية (PWA)
                    </span>
                    <PWAInstallButton compact />
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: Phone Database Backup & Optional Cloud Sync */}
            <div className="rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenSettingsSection((s) => (s === 'data' ? null : 'data'))}
                aria-expanded={openSettingsSection === 'data'}
                className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-right hover:bg-[#F6F7F5] dark:hover:bg-[#1B2521] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF8F4] dark:bg-[#152B23] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <Database className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                      النسخ الاحتياطي والمزامنة السحابية
                    </p>
                    <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095] truncate">
                      {store.user ? 'مزامنة Google مفعّلة · محفوظ محلياً' : 'حفظ محلي على الهاتف · نسخة JSON'}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#6C7A72] transition-transform shrink-0 ${
                    openSettingsSection === 'data' ? 'rotate-180 text-[#0F6B52]' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'data' && (
                <div className="px-4 pb-4 pt-3 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-3.5">
                  {/* On-Phone Local Database (IndexedDB) */}
                  <div className="rounded-xl border border-[#C3E3D6] dark:border-[#224A3C] bg-[#F5FBF8] dark:bg-[#111E19] p-3.5 space-y-2.5">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#16201B] dark:text-[#EDF2EE]">
                        قاعدة البيانات على الهاتف (تتضمن المهام الذكية)
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#0F6B52] dark:text-[#6EE7B7]">
                        {Object.keys(store.dailyLogs).length} يوم · {store.habits.length} عادة ·{' '}
                        {store.files.length} مهمة · {store.bills.length} فاتورة
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          store.exportPhoneDatabase();
                          setDbBackupFeedback({
                            ok: true,
                            text: 'تم تنزيل نسخة قاعدة البيانات الكاملة (.json) شاملة المهام الذكية.',
                          });
                        }}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F6B52] px-3 text-xs font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>حفظ نسخة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => dbRestoreInputRef.current?.click()}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] bg-white dark:bg-[#161E1B] px-3 text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>استعادة نسخة</span>
                      </button>
                      <input
                        ref={dbRestoreInputRef}
                        type="file"
                        accept="application/json,.json"
                        onChange={(e) => void handleRestoreJsonFile(e)}
                        className="hidden"
                      />
                    </div>

                    {dbBackupFeedback && (
                      <p
                        className={`text-xs leading-relaxed ${
                          dbBackupFeedback.ok
                            ? 'text-[#0F6B52] dark:text-[#6EE7B7]'
                            : 'text-[#B45309] dark:text-[#FBBF24]'
                        }`}
                      >
                        {dbBackupFeedback.text}
                      </p>
                    )}
                  </div>

                  {/* Optional Cloud Sync via Google */}
                  <div className="rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] p-3.5 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      {store.user ? (
                        <Cloud className="w-4 h-4 text-[#0F6B52] dark:text-[#2EB88A] shrink-0 mt-0.5" />
                      ) : (
                        <CloudOff className="w-4 h-4 text-[#6C7A72] shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-bold text-[#16201B] dark:text-[#EDF2EE]">
                          {store.user ? 'المزامنة السحابية مفعلة' : 'مزامنة سحابية اختيارية (Google)'}
                        </p>
                        <p className="text-[11px] text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
                          {store.user
                            ? `متصل بحساب ${store.user.displayName || store.user.email || 'Google'}`
                            : 'اربط حساب Google اختيارياً للمزامنة مع جهاز آخر.'}
                        </p>
                      </div>
                    </div>

                    {authError && (
                      <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">{authError}</p>
                    )}

                    {store.user ? (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleSignOut()}
                        className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] bg-white dark:bg-[#161E1B] text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>تسجيل الخروج</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleGoogleSignIn()}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B52] text-white text-xs font-semibold hover:bg-[#0C5742] disabled:opacity-50"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{authBusy ? 'جارٍ الاتصال...' : 'المزامنة بحساب Google'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Post-Isha Evening Accountability Modal */}
      <EveningAccountabilityModal
        open={accountabilityOpen}
        selectedDay={selectedDay}
        profile={store.profile}
        currentLog={currentDayLog}
        dailyLogs={store.dailyLogs}
        habits={store.habits}
        kpis={store.kpis}
        onClose={() => setAccountabilityOpen(false)}
        onToggleHabit={store.toggleHabitForDay}
        onFinishCheckIn={() => setAccountabilityOpen(false)}
      />

      {/* SOS Anti-Temptation Emergency Sheet */}
      <SosModal
        open={sosOpen}
        selectedDay={selectedDay}
        onClose={() => setSosOpen(false)}
        onConfirmNoSmartphoneToday={async () => {
          await store.upsertDailyLog(selectedDay, { noSmartphone: true });
        }}
        onSaveAvoidedPurchase={store.addMicroEntry}
      />

      {/* Local Privacy PIN Lock Overlay */}
      {pinConfig.enabled && isAppLocked && (
        <PinLockScreen
          config={pinConfig}
          onUnlock={handleUnlockApp}
          onUpdateConfig={handleUpdatePinConfig}
        />
      )}

      {/* PIN Setup / Change / Disable Modal */}
      <PinSetupModal
        open={pinModalMode !== null}
        mode={pinModalMode ?? 'setup'}
        config={pinConfig}
        onClose={() => setPinModalMode(null)}
        onSaveConfig={handleUpdatePinConfig}
      />

      {/* Luxury Gold Completion Certificate Modal (Previewable anytime, unlocks name & print at Day 90) */}
      <CompletionCertificateModal
        open={certificateOpen}
        profile={store.profile}
        dailyLogs={store.dailyLogs}
        habits={store.habits}
        kpis={store.kpis}
        dateStatus={dateStatus}
        onClose={() => setCertificateOpen(false)}
      />

      <AppLaunchSplash />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ChallengeAppContent />
    </ErrorBoundary>
  );
}
