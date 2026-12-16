import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  CalendarCheck2,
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
import { FilesView } from './components/FilesView';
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
  const [accountabilityOpen, setAccountabilityOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [planSubTabRequest, setPlanSubTabRequest] = useState<PlanSubTab | undefined>(undefined);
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
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-[#0F6B52] dark:text-[#2EB88A] border-[#0F6B52] dark:border-[#2EB88A] font-semibold'
                      : 'border-transparent hover:text-[#16201B] dark:hover:text-[#EDF2EE]'
                  }`}
                >
                  {item.label}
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
          />
        )}

        {activeTab === 'timer' && (
          <FocusTimer4515
            selectedDay={selectedDay}
            startDate={store.profile.startDate}
            currentLog={currentDayLog}
            onLogFocusBlock={handleLogFocusBlock}
          />
        )}

        {activeTab === 'files' && (
          <FilesView
            files={store.files}
            totalTargetFiles={store.profile.totalTargetFiles}
            onAddFile={store.addPendingFile}
            onUpdateFileStatus={store.updatePendingFileStatus}
            onDeleteFile={store.deletePendingFile}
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
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className="text-xs font-medium leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account, Cloud Sync, 3-Mode Eye-Comfort Theme, Reminders, Backup Export & PWA Sheet */}
      {accountSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setAccountSheetOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1.5 bg-[#D4DCD6] dark:bg-[#31403A] rounded-full mx-auto -mt-2" />

            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                الإعدادات والمزامنة والنسخ الاحتياطي
              </h2>
              <button
                type="button"
                onClick={() => setAccountSheetOpen(false)}
                aria-label="إغلاق"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* On-Phone Local Database (IndexedDB) */}
            <div className="rounded-2xl border border-[#C3E3D6] dark:border-[#224A3C] bg-[#F5FBF8] dark:bg-[#111E19] p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#E6F3EE] dark:bg-[#163228] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                    قاعدة البيانات على الهاتف (IndexedDB)
                  </p>
                  <p className="text-xs text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
                    جميع بياناتك محفوظة في قاعدة بيانات منظمة داخل هاتفك وتعمل بدون إنترنت ودون الحاجة لتسجيل الدخول
                    {store.phoneDbInfo.persisted ? ' · التخزين الدائم محمي.' : '.'}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[#0F6B52] dark:text-[#6EE7B7]">
                    السجلات: {Object.keys(store.dailyLogs).length} يوم · {store.habits.length} عادة ·{' '}
                    {store.files.length} ملف · {store.bills.length} فاتورة
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    store.exportPhoneDatabase();
                    setDbBackupFeedback({
                      ok: true,
                      text: 'تم تنزيل نسخة قاعدة البيانات الكاملة (.json) على جهازك.',
                    });
                  }}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F6B52] px-3 text-xs font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>حفظ قاعدة البيانات</span>
                </button>

                <button
                  type="button"
                  onClick={() => dbRestoreInputRef.current?.click()}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] bg-white dark:bg-[#161E1B] px-3 text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] whitespace-nowrap"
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
            <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-4 space-y-3">
              <div className="flex items-start gap-3">
                {store.user ? (
                  <Cloud className="w-5 h-5 text-[#0F6B52] dark:text-[#2EB88A] shrink-0 mt-0.5" />
                ) : (
                  <CloudOff className="w-5 h-5 text-[#6C7A72] shrink-0 mt-0.5" />
                )}
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                    {store.user ? 'المزامنة السحابية مفعلة' : 'مزامنة سحابية اختيارية (Google)'}
                  </p>
                  <p className="text-xs text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
                    {store.user
                      ? `متصل بحساب ${store.user.displayName || store.user.email || 'Google'} — بياناتك محفوظة على الهاتف ومزامنة سحابياً.`
                      : 'قاعدة بيانات الهاتف تعمل تلقائياً بدون حساب، ويمكنك ربط Google اختيارياً للمزامنة مع جهاز آخر.'}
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
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] bg-white dark:bg-[#161E1B] text-sm font-medium text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleGoogleSignIn()}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742] disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{authBusy ? 'جارٍ الاتصال...' : 'المزامنة بحساب Google'}</span>
                </button>
              )}
            </div>

            {/* Local Privacy PIN Lock Card */}
            <div className="rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF1EC] dark:bg-[#1E2925] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                      قفل الخصوصية برمز سري (PIN)
                    </p>
                    <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] leading-relaxed">
                      {pinConfig.enabled
                        ? 'يومياتك ومحاسبتك وميزانيتك محمية برمز سري محلي من 4 أرقام.'
                        : 'احمِ يومياتك ومحاسبتك المسائية برمز سري محلي على هاتفك.'}
                    </p>
                  </div>
                </div>
              </div>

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
                <div className="pt-2.5 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-1.5">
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
                      className="min-h-[38px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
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

            {/* Challenge Start Date Setting */}
            <div className="rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] p-4 flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE] inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
                  <span>تاريخ بداية التحدي</span>
                </p>
                <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  يُحسب اليوم الحالي والتواريخ تلقائياً انطلاقاً من هذا التاريخ
                </p>
              </div>
              <input
                type="date"
                value={store.profile.startDate}
                onChange={(e) => void store.updateStartDate(e.target.value)}
                aria-label="تاريخ بداية التحدي"
                className="min-h-[42px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs sm:text-sm font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52] shrink-0"
              />
            </div>

            {/* 3-Mode Eye-Comfort Theme Selector */}
            <div className="rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] p-4 space-y-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE]">
                  مظهر الشاشة وراحة العين
                </p>
                <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  اختر الفلتر الدافئ أو الداكن لتقليل الضوء الأزرق وإجهاد العين
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EEF1EC] dark:bg-[#0E1412]">
                <button
                  type="button"
                  onClick={() => setThemeMode('light')}
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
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
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    themeMode === 'warm'
                      ? 'bg-white text-[#92400E] shadow-xs'
                      : 'text-[#4E5D55] dark:text-[#9EB0A6]'
                  }`}
                >
                  <Sunset className="w-3.5 h-3.5" />
                  <span>دافئ للعين</span>
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode('dark')}
                  className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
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

            {/* Smart Local Reminders & Post-Isha Digital Monitor Accountability */}
            <div
              ref={remindersSectionRef}
              className="rounded-2xl border border-[#C3E3D6] dark:border-[#224A3C] bg-[#F7FBF9] dark:bg-[#111D18] p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                    تنبيهات المراقب الرقمي والمحاسبة
                  </p>
                  <p className="text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                    إشعارات (Notification) لمتابعة التزامك وتذكيرك بمحاسبة المساء بعد العشاء
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleReminders()}
                  className={`min-h-[42px] inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    reminders.enabled
                      ? 'bg-[#0F6B52] text-white'
                      : 'bg-white dark:bg-[#23302B] border border-[#D4DCD6] dark:border-[#2C3A34] text-[#16201B] dark:text-[#EDF2EE]'
                  }`}
                >
                  {reminders.enabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span>{reminders.enabled ? 'مفعّلة' : 'تفعيل الإشعارات'}</span>
                </button>
              </div>

              {notifStatus === 'denied' && (
                <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                  تم رفض إذن الإشعارات في المتصفح — يمكنك السماح به من إعدادات الموقع ليصلك تنبيه العشاء.
                </p>
              )}

              {/* Dynamic Post-Isha Prayer Schedule & Accountability Setting */}
              <div className="rounded-xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                      تنبيه المحاسبة المسائية بعد صلاة العشاء
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#6C7A72] dark:text-[#8CA095] leading-relaxed">
                      يتكيّف تلقائياً مع تغيّر وقت العشاء في مدينتك طوال فصول السنة (موعد اليوم:{' '}
                      <strong className="font-mono text-[#0F6B52] dark:text-[#6EE7B7]">
                        {effectivePostIshaTime}
                      </strong>
                      ).
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={reminders.postIshaEnabled}
                    onChange={(e) =>
                      setReminders((prev) => ({ ...prev, postIshaEnabled: e.target.checked }))
                    }
                    aria-label="تفعيل تنبيه المحاسبة بعد العشاء"
                    className="mt-1 h-5 w-5 accent-[#0F6B52] shrink-0 cursor-pointer"
                  />
                </div>

                {/* Auto Prayer Time Toggle + City Selector */}
                <div className="space-y-2.5 pt-2 border-t border-[#EEF1EC] dark:border-[#23302B]">
                  <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE] cursor-pointer">
                    <span>حساب تلقائي بعد صلاة العشاء حسب المدينة</span>
                    <input
                      type="checkbox"
                      checked={reminders.autoIshaByCity}
                      onChange={(e) =>
                        setReminders((prev) => ({ ...prev, autoIshaByCity: e.target.checked }))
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
                          className="min-h-[40px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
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
                          className="min-h-[40px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
                        >
                          <option value={10}>بعد العشاء بـ 10 دقائق</option>
                          <option value={15}>بعد العشاء بـ 15 دقيقة</option>
                          <option value={20}>بعد العشاء بـ 20 دقيقة</option>
                          <option value={30}>بعد العشاء بـ 30 دقيقة</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4E5D55] dark:text-[#9EB0A6]">
                        <span className="font-mono tabular-nums">
                          العشاء اليوم: {dailyPrayerTimes.isha} · التنبيه: {effectivePostIshaTime}
                        </span>
                        <button
                          type="button"
                          onClick={handleDetectGpsForPrayer}
                          className="inline-flex items-center gap-1 font-semibold text-[#0F6B52] dark:text-[#34D399] hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>استخدام موقعي (GPS)</span>
                        </button>
                      </div>
                      {geoStatus && (
                        <p className="text-[11px] text-[#0F6B52] dark:text-[#6EE7B7]">{geoStatus}</p>
                      )}
                    </div>
                  ) : (
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                        وقت المحاسبة بعد العشاء (يدوي)
                      </span>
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
                        className="w-full min-h-[42px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-sm font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]"
                      />
                    </label>
                  )}
                </div>

                {/* Smart Morning Single-Habit Priority Reminder */}
                <div className="space-y-2 pt-2.5 border-t border-[#EEF1EC] dark:border-[#23302B]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16201B] dark:text-[#EDF2EE]">
                      <Sunrise className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
                      <span>تذكير الصباح الباكر بعادة واحدة أساسية</span>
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
                        className="min-h-[40px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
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
                        className="min-h-[40px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-sm font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]"
                      />
                    </div>
                  )}
                </div>

                {/* Breakfast & Midday Check */}
                <div className="space-y-2 pt-2.5 border-t border-[#EEF1EC] dark:border-[#23302B]">
                  <label className="flex items-center justify-between gap-2 text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                    <span>تذكير الفطور قبل القهوة</span>
                    <input
                      type="time"
                      value={reminders.breakfastTime}
                      onChange={(e) =>
                        setReminders((prev) => ({ ...prev, breakfastTime: e.target.value }))
                      }
                      className="min-h-[38px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 text-xs text-[#4E5D55] dark:text-[#9EB0A6] cursor-pointer">
                    <span>تنبيه المراقب الرقمي منتصف اليوم (14:30) عند تراجع الالتزام</span>
                    <input
                      type="checkbox"
                      checked={reminders.middayCheckEnabled}
                      onChange={(e) =>
                        setReminders((prev) => ({ ...prev, middayCheckEnabled: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#0F6B52] shrink-0"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleTestNotification()}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F6B52] px-3.5 text-xs font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5 shrink-0" />
                  <span>تجربة إشعار المحاسبة الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountSheetOpen(false);
                    setAccountabilityOpen(true);
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] bg-white dark:bg-[#161E1B] text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] whitespace-nowrap"
                >
                  فتح المحاسبة الآن
                </button>
              </div>

              {testNotifFeedback && (
                <p className="text-xs text-[#0F6B52] dark:text-[#6EE7B7] leading-relaxed">
                  {testNotifFeedback}
                </p>
              )}
            </div>

            {/* Export Excel / CSV Backup */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] p-4">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE]">
                  نسخة احتياطية (Excel / CSV)
                </p>
                <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  تصدير الأيام، الملفات، الفواتير، والمراجعات الأسبوعية
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] px-3.5 text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>تصدير CSV</span>
              </button>
            </div>

            {/* Smartphone Home-Screen Install */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                  تثبيت كتطبيق هاتف مستقل (PWA)
                </span>
                <PWAInstallButton compact />
              </div>
              <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] leading-relaxed">
                يمكنك فتح هذا التطبيق من متصفح هاتفك وإضافته إلى الشاشة الرئيسية ليعمل بدون شريط المتصفح وحتى بدون إنترنت.
              </p>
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
