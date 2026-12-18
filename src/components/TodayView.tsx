import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  BookOpenText,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListChecks,
  Minus,
  MoonStar,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Shield,
  ShieldAlert,
  Sparkles,
  Timer,
} from 'lucide-react';
import { ROADMAP_PHASES } from '../data/challengeBlueprint';
import { createEmptyDayLog, isHabitCompletedInLog } from '../hooks/useChallengeStore';
import { evaluateCommitmentMonitor, MonitorLevel } from '../lib/commitmentMonitor';
import {
  buildSmartRecoveryPlan,
  ExcusedDaysMap,
  ExcuseReasonKey,
  getExcuseReasonLabel,
  getMonthForDay,
  getMonthlyShieldUsage,
} from '../lib/streakShield';
import {
  addDaysToIso,
  ChallengeDateStatus,
  ChallengeKPIs,
  DailyLog,
  formatArabicFullDate,
  formatArabicShortDate,
  HabitItem,
  PrayerKey,
  SCHEMA_LIMITS,
  TabId,
  UserChallengeProfile,
} from '../types/challenge';
import { CommitmentHeatmap } from './CommitmentHeatmap';
import { CommitmentMonitorCard } from './CommitmentMonitorCard';
import { HabitEditorModal } from './HabitEditorModal';
import { HabitIconBadge } from './HabitIcon';
import { SpiritualTrackerCard } from './SpiritualTrackerCard';
import { StreakShieldModal } from './StreakShieldModal';

type TodaySubTab = 'tasks' | 'focus' | 'stats';

const SUBTAB_STORAGE_KEY = 'challenge_90_today_subtab_v1';
const COLLAPSE_DONE_STORAGE_KEY = 'challenge_90_collapse_done_v1';

function loadSavedSubTab(): TodaySubTab {
  try {
    const raw = sessionStorage.getItem(SUBTAB_STORAGE_KEY);
    if (raw === 'tasks' || raw === 'focus' || raw === 'stats') return raw;
    return 'tasks';
  } catch {
    return 'tasks';
  }
}

function loadCollapseDonePref(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_DONE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function getMonitorStripStyle(level: MonitorLevel): {
  wrapper: string;
  badge: string;
  dot: string;
} {
  switch (level) {
    case 'excellent':
      return {
        wrapper:
          'bg-[#ECF8F2] dark:bg-[#11261E] border-[#CBEAD9] dark:border-[#1E4A3A] text-[#0D5B45] dark:text-[#6EE7B7]',
        badge: 'bg-[#0F6B52] text-white',
        dot: 'bg-[#0F6B52] dark:bg-[#34D399]',
      };
    case 'good':
      return {
        wrapper:
          'bg-[#F1F9F5] dark:bg-[#12241D] border-[#D3EADF] dark:border-[#214235] text-[#0F6B52] dark:text-[#6EE7B7]',
        badge: 'bg-[#157F61] text-white',
        dot: 'bg-[#157F61] dark:bg-[#34D399]',
      };
    case 'fair':
      return {
        wrapper:
          'bg-[#FCF8EE] dark:bg-[#231D0F] border-[#EEDFB8] dark:border-[#4A3B1B] text-[#8F5B0D] dark:text-[#FCD34D]',
        badge: 'bg-[#B45309] text-white',
        dot: 'bg-[#D97706] dark:bg-[#FBBF24]',
      };
    case 'warning':
    case 'critical':
      return {
        wrapper:
          'bg-[#FEF4F3] dark:bg-[#2A1514] border-[#F6CBC7] dark:border-[#592623] text-[#B42318] dark:text-[#FCA5A5]',
        badge: 'bg-[#C81E1E] text-white',
        dot: 'bg-[#DC2626] dark:bg-[#F87171]',
      };
  }
}

interface TodayViewProps {
  profile: UserChallengeProfile;
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  archivedHabits: HabitItem[];
  excusedDays: ExcusedDaysMap;
  kpis: ChallengeKPIs;
  selectedDay: number;
  dateStatus: ChallengeDateStatus;
  onSelectDay: (day: number) => void;
  onUpdateStartDate: (newStartDate: string) => Promise<void>;
  onUpsertDailyLog: (
    dayNumber: number,
    patch: Partial<Omit<DailyLog, 'id' | 'ownerId' | 'dayNumber'>>
  ) => Promise<void>;
  onToggleHabitForDay: (dayNumber: number, habit: HabitItem) => Promise<void>;
  onTogglePrayerForDay: (dayNumber: number, prayer: PrayerKey) => Promise<void>;
  onActivateStreakShield: (dayNumber: number, reasonKey: ExcuseReasonKey, note: string) => void;
  onRemoveStreakShield: (dayNumber: number) => void;
  onAddHabit: (title: string, application: string, icon?: string) => Promise<void>;
  onUpdateHabit: (
    habit: HabitItem,
    title: string,
    application: string,
    icon?: string
  ) => Promise<void>;
  onDeleteOrArchiveHabit: (habit: HabitItem) => Promise<void>;
  onRestoreHabit: (habit: HabitItem) => Promise<void>;
  postIshaTime: string;
  remindersEnabled: boolean;
  onOpenAccountability: () => void;
  onOpenReminderSettings: () => void;
  onOpenSos: () => void;
  onOpenAnalytics: () => void;
  onOpenCertificate: () => void;
  onNavigateTab: (tab: TabId) => void;
  overdueTasksCount?: number;
  firstOverdueTaskTitle?: string | null;
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  dailyLogs,
  habits,
  archivedHabits,
  excusedDays,
  kpis,
  selectedDay,
  dateStatus,
  onSelectDay,
  onUpdateStartDate,
  onUpsertDailyLog,
  onToggleHabitForDay,
  onTogglePrayerForDay,
  onActivateStreakShield,
  onRemoveStreakShield,
  onAddHabit,
  onUpdateHabit,
  onDeleteOrArchiveHabit,
  onRestoreHabit,
  postIshaTime,
  remindersEnabled,
  onOpenAccountability,
  onOpenReminderSettings,
  onOpenSos,
  onOpenAnalytics,
  onOpenCertificate,
  onNavigateTab,
  overdueTasksCount = 0,
  firstOverdueTaskTitle = null,
}) => {
  const dayKey = `day_${selectedDay}`;
  const currentLog = useMemo(
    () => dailyLogs[dayKey] ?? createEmptyDayLog(selectedDay, profile.startDate, profile.ownerId),
    [dailyLogs, dayKey, selectedDay, profile.startDate, profile.ownerId]
  );

  const [subTab, setSubTab] = useState<TodaySubTab>(() => loadSavedSubTab());
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [collapseCompleted, setCollapseCompleted] = useState<boolean>(() => loadCollapseDonePref());
  const [showDoneAccordion, setShowDoneAccordion] = useState(false);

  const [journalDraft, setJournalDraft] = useState(currentLog.journalNote);
  const [savedNotice, setSavedNotice] = useState(false);
  const [monthFilter, setMonthFilter] = useState<1 | 2 | 3>(
    selectedDay <= 30 ? 1 : selectedDay <= 60 ? 2 : 3
  );
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [shieldModalOpen, setShieldModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [expandedHabits, setExpandedHabits] = useState<Record<string, boolean>>({});
  const [pendingAdvanceToDay, setPendingAdvanceToDay] = useState<number | null>(null);
  const dayStripRef = useRef<HTMLDivElement>(null);
  const selectedDayBtnRef = useRef<HTMLButtonElement | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  const handleSelectSubTab = (next: TodaySubTab) => {
    setSubTab(next);
    try {
      sessionStorage.setItem(SUBTAB_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleCollapseCompletedPref = () => {
    setCollapseCompleted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_DONE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const selectedDateIso = useMemo(
    () => addDaysToIso(profile.startDate, selectedDay - 1),
    [profile.startDate, selectedDay]
  );
  const selectedDateFull = useMemo(
    () => formatArabicFullDate(selectedDateIso),
    [selectedDateIso]
  );
  const isViewingCalendarToday =
    dateStatus.phaseStatus === 'active' && selectedDay === dateStatus.calendarDay;

  const cancelAutoAdvance = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    setPendingAdvanceToDay(null);
  }, []);

  const prevCompletionRef = useRef<{ day: number; done: number; total: number }>({
    day: selectedDay,
    done: -1,
    total: habits.length,
  });

  const challengeEndDateIso = useMemo(
    () => addDaysToIso(profile.startDate, 89),
    [profile.startDate]
  );

  const toggleExpandHabit = (habitId: string) => {
    setExpandedHabits((prev) => ({ ...prev, [habitId]: !prev[habitId] }));
  };

  useEffect(() => {
    setJournalDraft(currentLog.journalNote);
    setSavedNotice(false);
  }, [selectedDay, currentLog.journalNote]);

  useEffect(() => {
    const expectedMonth: 1 | 2 | 3 = selectedDay <= 30 ? 1 : selectedDay <= 60 ? 2 : 3;
    setMonthFilter(expectedMonth);
    cancelAutoAdvance();
  }, [selectedDay, cancelAutoAdvance]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!calendarExpanded) return;
    const btn = selectedDayBtnRef.current;
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [selectedDay, monthFilter, calendarExpanded]);

  const monthDays = useMemo(() => {
    const start = (monthFilter - 1) * 30 + 1;
    return Array.from({ length: 30 }, (_, i) => start + i);
  }, [monthFilter]);

  const activePhase = ROADMAP_PHASES[monthFilter - 1];

  const { pendingHabits, completedHabits } = useMemo(() => {
    const pending: { habit: HabitItem; index: number }[] = [];
    const completed: { habit: HabitItem; index: number }[] = [];
    habits.forEach((habit, index) => {
      if (isHabitCompletedInLog(habit, currentLog)) {
        completed.push({ habit, index });
      } else {
        pending.push({ habit, index });
      }
    });
    return { pendingHabits: pending, completedHabits: completed };
  }, [habits, currentLog]);

  const todayHabitsDone = completedHabits.length;

  const [currentMinuteTick, setCurrentMinuteTick] = useState<number>(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setCurrentMinuteTick(now.getHours() * 60 + now.getMinutes());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const isPostIshaWindow = useMemo(() => {
    if (!isViewingCalendarToday) return false;
    const [hh, mm] = postIshaTime.split(':').map(Number);
    const targetMins =
      Number.isFinite(hh) && Number.isFinite(mm) ? hh * 60 + mm : 21 * 60 + 15;
    return currentMinuteTick >= targetMins;
  }, [isViewingCalendarToday, postIshaTime, currentMinuteTick]);

  const monitorAssessment = useMemo(
    () =>
      evaluateCommitmentMonitor({
        selectedDay,
        currentLog,
        dailyLogs,
        habits,
        profile,
        kpis,
        isViewingToday: isViewingCalendarToday,
        currentHour: Math.floor(currentMinuteTick / 60),
      }),
    [
      selectedDay,
      currentLog,
      dailyLogs,
      habits,
      profile,
      kpis,
      isViewingCalendarToday,
      currentMinuteTick,
    ]
  );

  const monitorStripStyle = getMonitorStripStyle(monitorAssessment.level);
  const totalHabitsCount = Math.max(1, habits.length);
  const todayPercent = Math.round((todayHabitsDone / totalHabitsCount) * 100);
  const isDayFullyCompleted = habits.length > 0 && todayHabitsDone === habits.length;
  const currentExcuse = excusedDays[dayKey] ?? null;
  const monthShieldUsage = useMemo(
    () => getMonthlyShieldUsage(excusedDays, getMonthForDay(selectedDay)),
    [excusedDays, selectedDay]
  );
  const recoveryPlan = useMemo(
    () =>
      buildSmartRecoveryPlan({
        selectedDay,
        dailyLogs,
        excusedDays,
        habits,
        isHabitCompleted: isHabitCompletedInLog,
        currentLog,
      }),
    [selectedDay, dailyLogs, excusedDays, habits, currentLog]
  );

  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (todayPercent / 100) * ringCircumference;
  const deepWorkPct = Math.min(
    100,
    Math.round(
      (currentLog.deepWorkHours / Math.max(1, profile.dailyDeepWorkTargetHours)) * 100
    )
  );

  // Automatically advance to the next day whenever the current day transitions from incomplete -> 100% complete
  useEffect(() => {
    const prev = prevCompletionRef.current;
    const sameDay = prev.day === selectedDay;
    const sameTotal = prev.total === habits.length;
    const justCompletedDay =
      sameDay &&
      sameTotal &&
      prev.done >= 0 &&
      prev.done < habits.length &&
      habits.length > 0 &&
      todayHabitsDone === habits.length;

    prevCompletionRef.current = {
      day: selectedDay,
      done: todayHabitsDone,
      total: habits.length,
    };

    if (justCompletedDay && selectedDay < 90) {
      const nextDay = selectedDay + 1;
      cancelAutoAdvance();
      setPendingAdvanceToDay(nextDay);
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        setPendingAdvanceToDay(null);
        onSelectDay(nextDay);
      }, 2200);
    } else if (sameDay && todayHabitsDone < habits.length) {
      cancelAutoAdvance();
    }
  }, [selectedDay, todayHabitsDone, habits.length, cancelAutoAdvance, onSelectDay]);

  const handleToggleHabit = async (habit: HabitItem) => {
    await onToggleHabitForDay(selectedDay, habit);
  };

  const handleAdjustDeepWork = async (delta: number) => {
    const next = Math.max(0, Math.min(16, Math.round((currentLog.deepWorkHours + delta) * 10) / 10));
    await onUpsertDailyLog(selectedDay, { deepWorkHours: next });
  };

  const handleSaveJournal = async () => {
    if (journalDraft.trim() === currentLog.journalNote.trim()) {
      setSavedNotice(true);
      return;
    }
    await onUpsertDailyLog(selectedDay, { journalNote: journalDraft });
    setSavedNotice(true);
  };

  const handleSaveHabitModal = async (
    title: string,
    application: string,
    targetHabit: HabitItem | null,
    icon?: string
  ) => {
    if (targetHabit) {
      await onUpdateHabit(targetHabit, title, application, icon);
    } else {
      await onAddHabit(title, application, icon);
    }
  };

  const kpiCards = [
    { label: 'أيام التحدي المنقضية', value: `${kpis.elapsedDays}`, unit: 'يوم من 90' },
    { label: 'معدل الالتزام العام', value: `${kpis.commitmentRate.toFixed(1)}%`, unit: 'متوسط العادات اليومية' },
    { label: 'ساعات العمل العميق', value: `${kpis.totalDeepWorkHours}`, unit: 'ساعة من 360' },
    { label: 'أيام مقاطعة الهاتف', value: `${kpis.noSmartphoneDays}`, unit: 'يوم من 90' },
    { label: 'أيام سورة البقرة', value: `${kpis.surahBaqarahDays}`, unit: 'يوم من 90' },
    { label: 'راحة العين والوقوف 45/15', value: `${kpis.eyeRestDays}`, unit: 'يوم من 90' },
    { label: 'أيام المشي والرياضة', value: `${kpis.walkingDays}`, unit: 'يوم من 90' },
    { label: 'أيام الفطور قبل القهوة', value: `${kpis.breakfastDays}`, unit: 'يوم من 90' },
    { label: 'الملفات المنجزة والمغلقة', value: `${kpis.completedFilesCount}`, unit: `من ${profile.totalTargetFiles} ملف` },
    { label: 'الفواتير المسددة', value: `${kpis.paidBillsMad}`, unit: 'د.م' },
    { label: 'الفواتير المتبقية', value: `${kpis.remainingBillsMad}`, unit: 'د.م', warn: kpis.remainingBillsMad > 0 },
    { label: 'إجمالي المبالغ الموفّرة', value: `${kpis.totalSavedMad}`, unit: 'د.م', positive: true },
  ];

  const renderHabitRow = (habit: HabitItem, index: number) => {
    const checked = isHabitCompletedInLog(habit, currentLog);
    const isExpanded = Boolean(expandedHabits[habit.id]);
    return (
      <div
        key={habit.id}
        className={`rounded-2xl transition-colors duration-200 ${
          isExpanded
            ? 'bg-[#F5F8F6] dark:bg-[#19231F] ring-1 ring-[#D9E4DD] dark:ring-[#293831]'
            : checked
              ? 'bg-[#EFF8F3]/85 dark:bg-[#13261F]/70 hover:bg-[#E7F4ED] dark:hover:bg-[#162E25]'
              : 'bg-transparent hover:bg-[#F6F8F6] dark:hover:bg-[#1A2420]'
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 px-1.5 py-1.5 sm:px-2 sm:py-2">
          <button
            type="button"
            onClick={() => void handleToggleHabit(habit)}
            aria-pressed={checked}
            aria-label={checked ? `إلغاء إتمام ${habit.title}` : `تحديد ${habit.title} كمكتملة`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl shrink-0 active:scale-90 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B52]/50"
          >
            <span
              className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all duration-200 ${
                checked
                  ? 'bg-[#0F6B52] dark:bg-[#1F8F6E] text-white shadow-xs'
                  : 'border-2 border-[#C3CFC8] dark:border-[#394A43] bg-white/80 dark:bg-[#121916] hover:border-[#0F6B52] dark:hover:border-[#2EB88A]'
              }`}
            >
              {checked && <Check className="w-4 h-4 stroke-[2.75]" />}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleExpandHabit(habit.id)}
            aria-expanded={isExpanded}
            className="flex-1 min-h-[46px] flex items-center gap-3 text-right py-1 pl-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B52]/50"
          >
            <HabitIconBadge habit={habit} checked={checked} size="lg" />

            <span
              className={`flex-1 min-w-0 font-display font-semibold text-[15px] sm:text-[16px] leading-[1.5] transition-colors ${
                checked
                  ? 'text-[#5A6D63] dark:text-[#83988D] line-through decoration-[#0F6B52]/45 dark:decoration-[#2EB88A]/45'
                  : 'text-[#121E18] dark:text-[#F1F6F3]'
              }`}
            >
              {habit.title}
            </span>

            <ChevronDown
              aria-hidden="true"
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                isExpanded
                  ? 'rotate-180 text-[#0F6B52] dark:text-[#34D399]'
                  : 'text-[#86968D] dark:text-[#6F8479]'
              }`}
            />
          </button>
        </div>

        {isExpanded && (
          <div className="animate-habit-reveal px-4 sm:pr-[4.5rem] sm:pl-4 pb-3.5 pt-0.5">
            <div className="border-t border-[#E2EAE5] dark:border-[#26352E] pt-3 space-y-3">
              {habit.application ? (
                <p className="text-[13.5px] sm:text-[14px] text-[#44544C] dark:text-[#A5B7AD] leading-[1.85]">
                  {habit.application}
                </p>
              ) : (
                <p className="text-[13px] text-[#7A8A81] dark:text-[#7D9186]">
                  لا توجد تفاصيل مضافة لهذه العادة بعد.
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-0.5">
                <span className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                  العادة {index + 1} · {checked ? 'مكتملة اليوم' : 'بانتظار الإنجاز'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingHabit(habit);
                    setHabitModalOpen(true);
                  }}
                  aria-label={`تعديل عادة ${habit.title}`}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#0F6B52] dark:text-[#34D399] hover:bg-[#E5F3ED] dark:hover:bg-[#17352A] transition-colors whitespace-nowrap shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                  <span>تعديل العادة</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* ============================================================ */}
      {/* ULTRA-SIMPLE CALM HERO CARD                                  */}
      {/* ============================================================ */}
      <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-3.5 sm:gap-4">
            {/* Compact Progress Ring */}
            <div className="relative w-[70px] h-[70px] shrink-0 flex items-center justify-center">
              <svg className="w-[70px] h-[70px] -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6.5"
                  className="text-[#EEF1EC] dark:text-[#23302B]"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="text-[#0F6B52] dark:text-[#2EB88A] transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                  {todayPercent}%
                </span>
                <span className="text-[10px] text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                  {todayHabitsDone}/{habits.length}
                </span>
              </div>
            </div>

            {/* Day Identity + Motto + Single Clean Tools Menu */}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 text-xs font-semibold text-[#0F6B52] dark:text-[#34D399]">
                  <button
                    type="button"
                    onClick={() => onSelectDay(Math.max(1, selectedDay - 1))}
                    disabled={selectedDay <= 1}
                    aria-label="اليوم السابق"
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarExpanded((v) => !v);
                      setToolsExpanded(false);
                    }}
                    aria-expanded={calendarExpanded}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] transition-colors whitespace-nowrap"
                  >
                    <span>اليوم {selectedDay} من 90</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        calendarExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectDay(Math.min(90, selectedDay + 1))}
                    disabled={selectedDay >= 90}
                    aria-label="اليوم التالي"
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                {/* Single Minimalist Quick-Tools Toggle (Hides Shield, SOS, Certificate cleanly) */}
                <button
                  type="button"
                  onClick={() => {
                    setToolsExpanded((v) => !v);
                    setCalendarExpanded(false);
                  }}
                  aria-expanded={toolsExpanded}
                  aria-label="أدوات إضافية"
                  className={`min-h-[34px] inline-flex items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors shrink-0 ${
                    toolsExpanded || currentExcuse
                      ? 'bg-[#EEF1EC] dark:bg-[#23302B] text-[#16201B] dark:text-[#EDF2EE]'
                      : 'text-[#6C7A72] dark:text-[#8CA095] hover:bg-[#F6F7F5] dark:hover:bg-[#1D2723]'
                  }`}
                >
                  <MoreHorizontal className="w-4 h-4" />
                  <span className="hidden sm:inline">أدوات</span>
                </button>
              </div>

              <h1 className="text-base sm:text-xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE] leading-snug text-balance">
                {activePhase.motto}
              </h1>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6C7A72] dark:text-[#8CA095]">
                <span>{selectedDateFull}</span>
                {dateStatus.phaseStatus === 'upcoming' && (
                  <span className="font-medium text-[#B45309] dark:text-[#FBBF24]">
                    · يبدأ بعد {dateStatus.daysUntilStart}{' '}
                    {dateStatus.daysUntilStart === 1 ? 'يوم' : 'أيام'}
                  </span>
                )}
                {dateStatus.phaseStatus === 'active' && !isViewingCalendarToday && (
                  <button
                    type="button"
                    onClick={() => onSelectDay(dateStatus.calendarDay)}
                    className="font-semibold text-[#0F6B52] dark:text-[#2EB88A] underline underline-offset-4"
                  >
                    العودة لليوم الفعلي
                  </button>
                )}
                {dateStatus.phaseStatus === 'finished' && (
                  <button
                    type="button"
                    onClick={onOpenCertificate}
                    className="font-bold text-[#9A6F18] dark:text-[#F5DC8B] underline underline-offset-4"
                  >
                    اطبع شهادتك الذهبية
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* On-Demand Secondary Tools Drawer (Zero Clutter When Closed) */}
          {toolsExpanded && (
            <div className="animate-habit-reveal pt-3 border-t border-[#EEF1EC] dark:border-[#23302B] grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setToolsExpanded(false);
                  setShieldModalOpen(true);
                }}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  currentExcuse
                    ? 'border-[#D97706] bg-[#FDF5E4] dark:bg-[#2A2110] text-[#92400E] dark:text-[#FBBF24]'
                    : 'border-[#E4E7E2] dark:border-[#25312C] bg-[#F6F7F5] dark:bg-[#0E1412] text-[#4E5D55] dark:text-[#9EB0A6]'
                }`}
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>{currentExcuse ? 'درع مفعّل' : 'درع السلسلة'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setToolsExpanded(false);
                  onOpenSos();
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E6C9A2] dark:border-[#4A3820] bg-[#FDF8F0] dark:bg-[#241B10] px-2.5 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24] whitespace-nowrap"
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>طوارئ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setToolsExpanded(false);
                  onOpenCertificate();
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/75 bg-gradient-to-l from-[#FDF6E1] to-[#F8E9B8] dark:from-[#241D0D] dark:to-[#1B160B] px-2.5 text-xs font-bold text-[#8A6414] dark:text-[#F5DC8B] whitespace-nowrap"
              >
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>الشهادة</span>
              </button>
            </div>
          )}

          {/* On-Demand 90-Day Calendar Drawer (Opens by tapping "اليوم X من 90") */}
          {calendarExpanded && (
            <div className="animate-habit-reveal pt-3 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3 py-1.5 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                    <Calendar className="w-3.5 h-3.5 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
                    <span>البداية:</span>
                    <input
                      type="date"
                      value={profile.startDate}
                      onChange={(e) => void onUpdateStartDate(e.target.value)}
                      aria-label="تاريخ بداية التحدي"
                      className="bg-transparent font-mono tabular-nums font-semibold text-[#16201B] dark:text-[#EDF2EE] focus:outline-none cursor-pointer"
                    />
                  </label>
                  <span className="text-[11px] text-[#6C7A72] dark:text-[#8CA095] font-mono tabular-nums">
                    → {challengeEndDateIso}
                  </span>
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF1EC] dark:bg-[#0E1412]">
                  {([1, 2, 3] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMonthFilter(m);
                        const firstDayOfMonth = (m - 1) * 30 + 1;
                        if (selectedDay < firstDayOfMonth || selectedDay > m * 30) {
                          onSelectDay(firstDayOfMonth);
                        }
                      }}
                      className={`min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        monthFilter === m
                          ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
                          : 'text-[#4E5D55] dark:text-[#9EB0A6]'
                      }`}
                    >
                      الشهر {m}
                    </button>
                  ))}
                </div>
              </div>

              <div
                ref={dayStripRef}
                className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              >
                {monthDays.map((dayNum) => {
                  const dayIso = addDaysToIso(profile.startDate, dayNum - 1);
                  const log = dailyLogs[`day_${dayNum}`];
                  const isExcusedCard = Boolean(excusedDays[`day_${dayNum}`]);
                  const doneCount = log
                    ? habits.filter((h) => isHabitCompletedInLog(h, log)).length
                    : 0;
                  const isSelected = dayNum === selectedDay;
                  const isTodayCard =
                    dateStatus.phaseStatus === 'active' && dayNum === dateStatus.calendarDay;
                  const isComplete = habits.length > 0 && doneCount >= Math.ceil(habits.length * 0.75);
                  return (
                    <button
                      key={dayNum}
                      ref={isSelected ? selectedDayBtnRef : undefined}
                      type="button"
                      onClick={() => {
                        onSelectDay(dayNum);
                        setCalendarExpanded(false);
                      }}
                      title={`اليوم ${dayNum} · ${formatArabicFullDate(dayIso)}`}
                      className={`relative min-h-[54px] min-w-[50px] px-2 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors shrink-0 ${
                        isSelected
                          ? 'bg-[#0F6B52] text-white'
                          : isExcusedCard
                            ? 'bg-[#FDF5E4] dark:bg-[#2E2311] text-[#92400E] dark:text-[#FCD34D] border border-[#E9C97E] dark:border-[#5C461B]'
                            : isComplete
                              ? 'bg-[#E6F3EE] dark:bg-[#163128] text-[#0F6B52] dark:text-[#6EE7B7] border border-[#C3E3D6] dark:border-[#224A3C]'
                              : isTodayCard
                                ? 'bg-white dark:bg-[#161E1B] text-[#0F6B52] dark:text-[#2EB88A] border-2 border-[#0F6B52] dark:border-[#2EB88A]'
                                : 'bg-[#F6F7F5] dark:bg-[#0E1412] text-[#16201B] dark:text-[#EDF2EE] border border-[#E4E7E2] dark:border-[#25312C]'
                      }`}
                    >
                      <span className="text-sm font-bold font-mono tabular-nums leading-tight">
                        {dayNum}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums opacity-75 leading-none">
                        {formatArabicShortDate(dayIso)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Minimalist Single-Action Live Digital Monitor Strip */}
        <div
          className={`px-4 sm:px-5 py-2.5 border-t flex items-center justify-between gap-2.5 ${monitorStripStyle.wrapper}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${monitorStripStyle.dot}`} />
            <span
              className={`px-2 py-0.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 ${monitorStripStyle.badge}`}
            >
              {monitorAssessment.verdictBadge} · {monitorAssessment.todayCompositeScore}%
            </span>
            <p className="hidden sm:block text-xs font-medium truncate min-w-0">
              {monitorAssessment.verdictTitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAccountability}
            className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isPostIshaWindow
                ? 'bg-[#0F6B52] text-white hover:bg-[#0C5742]'
                : 'bg-white/80 dark:bg-black/25 hover:bg-white dark:hover:bg-black/40'
            }`}
          >
            <MoonStar className="w-3.5 h-3.5 shrink-0" />
            <span>محاسبة {postIshaTime}</span>
          </button>
        </div>
      </section>

      {/* Quiet Single-Line Overdue Tasks Strip (only shown when overdue tasks exist) */}
      {overdueTasksCount > 0 && (
        <button
          type="button"
          onClick={() => onNavigateTab('files')}
          className="w-full min-h-[46px] rounded-2xl bg-[#FFF7F7] dark:bg-[#231516] border border-[#F3C6C6] dark:border-[#52272A] px-4 py-2.5 flex items-center justify-between gap-3 text-right hover:bg-[#FEF0F0] dark:hover:bg-[#2A191A] transition-colors"
        >
          <span className="flex items-center gap-2 min-w-0 text-xs sm:text-sm font-semibold text-[#B42318] dark:text-[#FCA5A5]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {overdueTasksCount === 1
                ? `مهمة متأخرة: ${firstOverdueTaskTitle ?? 'تحقق من مهامك'}`
                : overdueTasksCount === 2
                  ? 'لديك مهمتان متأخرتان في لائحة المهام'
                  : `لديك ${overdueTasksCount} مهام متأخرة في لائحة المهام`}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B42318] dark:text-[#FCA5A5] whitespace-nowrap shrink-0">
            <span>المهام</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {/* ============================================================ */}
      {/* CLEAN 3-TAB SEGMENTED CONTROL                                */}
      {/* ============================================================ */}
      <div
        role="tablist"
        aria-label="أقسام صفحة اليوم"
        className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#EEF1EC] dark:bg-[#161E1B]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'tasks'}
          onClick={() => handleSelectSubTab('tasks')}
          className={`min-h-[42px] min-w-0 px-2 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all ${
            subTab === 'tasks'
              ? 'bg-white dark:bg-[#24312C] text-[#0F6B52] dark:text-[#6EE7B7] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          <ListChecks className="w-4 h-4 shrink-0" />
          <span className="truncate">المهام</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'focus'}
          onClick={() => handleSelectSubTab('focus')}
          className={`min-h-[42px] min-w-0 px-2 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all ${
            subTab === 'focus'
              ? 'bg-white dark:bg-[#24312C] text-[#0F6B52] dark:text-[#6EE7B7] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          <BookOpenText className="w-4 h-4 shrink-0" />
          <span className="truncate">التركيز</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'stats'}
          onClick={() => handleSelectSubTab('stats')}
          className={`min-h-[42px] min-w-0 px-2 rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all ${
            subTab === 'stats'
              ? 'bg-white dark:bg-[#24312C] text-[#0F6B52] dark:text-[#6EE7B7] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span className="truncate">المؤشرات</span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* TAB 1: DAILY TASKS (Habits + Spiritual Tracker)              */}
      {/* ============================================================ */}
      {subTab === 'tasks' && (
        <div className="space-y-5 animate-habit-reveal">
          {/* Active Streak Shield Banner (only when active) */}
          {currentExcuse && (
            <section className="rounded-2xl bg-[#FDF8EE] dark:bg-[#221A0D] border border-[#EAD5A6] dark:border-[#4C3A18] px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Shield className="w-4 h-4 text-[#92400E] dark:text-[#FCD34D] shrink-0" />
                <p className="text-xs sm:text-sm font-semibold text-[#92400E] dark:text-[#FCD34D] truncate">
                  يوم محمي بدرع السلسلة · {getExcuseReasonLabel(currentExcuse.reasonKey)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShieldModalOpen(true)}
                className="text-xs font-bold text-[#92400E] dark:text-[#FCD34D] underline underline-offset-4 shrink-0"
              >
                تعديل
              </button>
            </section>
          )}

          {/* Smart Recovery Micro-Plan Card (only when needed) */}
          {recoveryPlan.needed && (
            <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#C3E3D6] dark:border-[#224A3C] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold font-display text-[#0F6B52] dark:text-[#6EE7B7]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{recoveryPlan.headline}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {recoveryPlan.anchorHabits.map((h) => {
                  const done = isHabitCompletedInLog(h, currentLog);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => void handleToggleHabit(h)}
                      className={`min-h-[46px] px-3 py-2 rounded-2xl border text-right flex items-center gap-2.5 transition-colors ${
                        done
                          ? 'bg-[#E6F3EE] dark:bg-[#153127] border-[#0F6B52] dark:border-[#2EB88A] text-[#0F6B52] dark:text-[#6EE7B7]'
                          : 'bg-[#F6F7F5] dark:bg-[#0E1412] border-[#E4E7E2] dark:border-[#25312C] text-[#16201B] dark:text-[#EDF2EE]'
                      }`}
                    >
                      <HabitIconBadge habit={h} checked={done} size="sm" />
                      <span className={`text-xs font-semibold flex-1 truncate ${done ? 'line-through' : ''}`}>
                        {h.title}
                      </span>
                      {done && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2-Column Split: Habits Checklist + Spiritual Tracker */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#EEF1EC] dark:border-[#23302B] flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                    عادات اليوم
                  </h2>
                  <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                    منجز {todayHabitsDone} من {habits.length}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {completedHabits.length > 0 && (
                    <button
                      type="button"
                      onClick={toggleCollapseCompletedPref}
                      className="text-xs font-semibold text-[#0F6B52] dark:text-[#34D399] hover:opacity-80 whitespace-nowrap"
                    >
                      {collapseCompleted ? 'إظهار الكل' : 'طيّ المكتمل'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditingHabit(null);
                      setHabitModalOpen(true);
                    }}
                    className="min-h-[36px] inline-flex items-center gap-1 rounded-xl bg-[#0F6B52] px-3 text-xs font-semibold text-white hover:bg-[#0C5742] transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>عادة</span>
                  </button>
                </div>
              </div>

              {pendingAdvanceToDay !== null && (
                <div className="px-4 py-3 bg-[#E6F3EE] dark:bg-[#163128] border-b border-[#C3E3D6] dark:border-[#224A3C] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0F6B52] dark:text-[#6EE7B7]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      اكتمل اليوم {selectedDay}! جارٍ الانتقال لليوم {pendingAdvanceToDay}...
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={cancelAutoAdvance}
                      className="min-h-[34px] px-2.5 rounded-xl border border-[#0F6B52]/30 text-xs font-semibold text-[#0F6B52] dark:text-[#6EE7B7]"
                    >
                      البقاء
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = pendingAdvanceToDay;
                        cancelAutoAdvance();
                        onSelectDay(target);
                      }}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 rounded-xl bg-[#0F6B52] text-white text-xs font-semibold"
                    >
                      <span>انتقل</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="p-2.5 sm:p-3 space-y-1">
                {!collapseCompleted ? (
                  habits.map((habit, index) => renderHabitRow(habit, index))
                ) : (
                  <>
                    {pendingHabits.length > 0 ? (
                      pendingHabits.map(({ habit, index }) => renderHabitRow(habit, index))
                    ) : (
                      <div className="rounded-2xl bg-[#EFF8F3] dark:bg-[#13261F] px-4 py-4 text-center">
                        <p className="text-sm font-bold text-[#0F6B52] dark:text-[#6EE7B7]">
                          أتممت جميع عادات اليوم {selectedDay} بالكامل!
                        </p>
                      </div>
                    )}

                    {completedHabits.length > 0 && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => setShowDoneAccordion((v) => !v)}
                          aria-expanded={showDoneAccordion}
                          className="w-full min-h-[40px] px-3.5 py-2 rounded-2xl bg-[#F6F7F5] dark:bg-[#111916] flex items-center justify-between gap-2 text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399]" />
                            <span>مكتملة اليوم ({completedHabits.length})</span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              showDoneAccordion ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {showDoneAccordion && (
                          <div className="mt-1.5 space-y-1 animate-habit-reveal">
                            {completedHabits.map(({ habit, index }) => renderHabitRow(habit, index))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {isDayFullyCompleted && selectedDay < 90 && pendingAdvanceToDay === null && (
                <div className="px-4 py-3 bg-[#F2F8F5] dark:bg-[#13261F] border-t border-[#D6EAE1] dark:border-[#1E3B30] flex flex-wrap items-center justify-between gap-2.5">
                  <span className="text-xs font-semibold text-[#0F6B52] dark:text-[#6EE7B7]">
                    اكتمل اليوم {selectedDay} بنجاح!
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectDay(selectedDay + 1)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F6B52] px-3.5 text-xs font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap"
                  >
                    <span>اليوم {selectedDay + 1}</span>
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              )}

              {isDayFullyCompleted && selectedDay === 90 && (
                <div className="px-4 py-3.5 bg-gradient-to-l from-[#10141F] to-[#192033] border-t border-[#D4AF37]/45 flex flex-wrap items-center justify-between gap-2.5">
                  <span className="text-xs sm:text-sm font-bold text-[#F6DF96]">
                    مبارك! أتممت اليوم 90 — شهادتك جاهزة للطباعة
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCertificate}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#E2BE52] to-[#C39623] px-3.5 text-xs font-bold text-[#0B0F17] whitespace-nowrap"
                  >
                    <Award className="w-4 h-4 shrink-0" />
                    <span>طباعة الشهادة</span>
                  </button>
                </div>
              )}

              {archivedHabits.length > 0 && (
                <div className="px-4 py-3 bg-[#FAFBF9] dark:bg-[#121916] border-t border-[#EEF1EC] dark:border-[#23302B] space-y-2">
                  <p className="text-xs font-medium text-[#6C7A72] dark:text-[#8CA095]">
                    عادات مخفية ({archivedHabits.length}):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {archivedHabits.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => void onRestoreHabit(h)}
                        className="min-h-[34px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] px-2.5 py-1 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]"
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-[180px]">{h.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Spiritual Tracker right beside habits */}
            <section className="lg:col-span-5">
              <SpiritualTrackerCard
                selectedDay={selectedDay}
                selectedDateLabel={formatArabicShortDate(selectedDateIso)}
                currentLog={currentLog}
                totalQuranHizbs={kpis.totalQuranHizbs}
                onTogglePrayer={onTogglePrayerForDay}
                onUpdateHizbCount={async (dayNum, count) => {
                  await onUpsertDailyLog(dayNum, { quranHizbCount: count });
                }}
              />
            </section>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: DEEP WORK FOCUS & DAILY JOURNAL                       */}
      {/* ============================================================ */}
      {subTab === 'focus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-habit-reveal">
          <div className="lg:col-span-5 space-y-4">
            {/* Deep Work Card */}
            <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                    ساعات العمل العميق
                  </h2>
                  <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                    الهدف اليومي {profile.dailyDeepWorkTargetHours} ساعات
                  </p>
                </div>
                <span className="text-lg font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#34D399] whitespace-nowrap shrink-0">
                  {currentLog.deepWorkHours} / {profile.dailyDeepWorkTargetHours} س
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#EEF1EC] dark:bg-[#23302B] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0F6B52] dark:bg-[#2EB88A] transition-all duration-300"
                  style={{ width: `${deepWorkPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleAdjustDeepWork(-0.5)}
                    aria-label="إنقاص نصف ساعة"
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] text-[#16201B] dark:text-[#EDF2EE]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAdjustDeepWork(0.5)}
                    aria-label="إضافة نصف ساعة"
                    className="min-h-[42px] px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F6B52] text-white text-xs font-semibold hover:bg-[#0C5742]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+0.5 س</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateTab('timer')}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#C3E3D6] dark:border-[#224A3C] bg-[#F5FBF8] dark:bg-[#13251F] px-3 text-xs font-semibold text-[#0F6B52] dark:text-[#6EE7B7] whitespace-nowrap"
                >
                  <Timer className="w-4 h-4 shrink-0" />
                  <span>مؤقت 45/15</span>
                </button>
              </div>
            </div>

            {/* Eye Rest Sessions Logger */}
            <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 flex items-center justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 text-[#16201B] dark:text-[#EDF2EE]">
                  <Clock className="w-4 h-4 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
                  <h3 className="text-sm font-bold font-display">جلسات 45/15 اليوم</h3>
                </div>
                <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  الهدف 4 إلى 5 جلسات لراحة العين
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void onUpsertDailyLog(selectedDay, {
                      eyeRestSessions: Math.max(0, currentLog.eyeRestSessions - 1),
                    })
                  }
                  aria-label="إنقاص جلسة"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#E4E7E2] dark:border-[#25312C]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-7 text-center text-base font-bold font-mono tabular-nums">
                  {currentLog.eyeRestSessions}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void onUpsertDailyLog(selectedDay, {
                      eyeRestSessions: Math.min(20, currentLog.eyeRestSessions + 1),
                      eyeRest4515: true,
                    })
                  }
                  aria-label="إضافة جلسة"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#0F6B52] text-white"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Daily Journal Note */}
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                ملاحظة اليوم {selectedDay}
              </h2>
              <span className="text-xs text-[#6C7A72] dark:text-[#8CA095] font-mono tabular-nums">
                {journalDraft.length}/{SCHEMA_LIMITS.JOURNAL_MAX_LENGTH}
              </span>
            </div>
            <textarea
              value={journalDraft}
              onChange={(e) => {
                setJournalDraft(e.target.value.slice(0, SCHEMA_LIMITS.JOURNAL_MAX_LENGTH));
                setSavedNotice(false);
              }}
              onBlur={() => void handleSaveJournal()}
              rows={5}
              placeholder="اكتب خلاصة يومك، صفاء ذهنك، أو أي ملف أغلقته..."
              className="w-full rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-4 py-3 text-sm text-[#16201B] dark:text-[#EDF2EE] placeholder:text-[#7E8C84] focus:outline-none focus:border-[#0F6B52] resize-none leading-relaxed"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#0F6B52] dark:text-[#2EB88A] min-h-[1rem]">
                {savedNotice ? 'تم الحفظ' : ''}
              </span>
              <button
                type="button"
                onClick={() => void handleSaveJournal()}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-4 text-sm font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                <span>حفظ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: MONITOR REPORT, 90-DAY HEATMAP & LIVE KPIs            */}
      {/* ============================================================ */}
      {subTab === 'stats' && (
        <div className="space-y-5 animate-habit-reveal">
          <CommitmentMonitorCard
            assessment={monitorAssessment}
            deepWorkHours={currentLog.deepWorkHours}
            deepWorkTargetHours={profile.dailyDeepWorkTargetHours}
            currentStreak={kpis.currentStreak}
            postIshaTime={postIshaTime}
            remindersEnabled={remindersEnabled}
            isPostIshaWindow={isPostIshaWindow}
            onOpenAccountability={onOpenAccountability}
            onOpenReminderSettings={onOpenReminderSettings}
          />

          <CommitmentHeatmap
            dailyLogs={dailyLogs}
            habits={habits}
            kpis={kpis}
            excusedDays={excusedDays}
            selectedDay={selectedDay}
            startDate={profile.startDate}
            calendarDay={dateStatus.phaseStatus === 'active' ? dateStatus.calendarDay : null}
            onSelectDay={(day) => {
              onSelectDay(day);
              handleSelectSubTab('tasks');
            }}
          />

          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                مؤشرات الأداء الحية
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenCertificate}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/70 bg-gradient-to-l from-[#FDF6E1] to-[#F9ECC3] dark:from-[#261F0E] dark:to-[#1E190C] px-3 text-xs font-bold text-[#8A6414] dark:text-[#F5DC8B] whitespace-nowrap"
                >
                  <Award className="w-4 h-4 shrink-0" />
                  <span>شهادة التحدي</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAnalytics}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#C3E3D6] dark:border-[#224A3C] bg-[#F5FBF8] dark:bg-[#13251F] px-3 text-xs font-semibold text-[#0F6B52] dark:text-[#6EE7B7] whitespace-nowrap"
                >
                  <Award className="w-4 h-4 shrink-0" />
                  <span>التحليلات</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {kpiCards.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-3.5 space-y-1.5"
                >
                  <p className="text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6] leading-snug">
                    {item.label}
                  </p>
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span
                      className={`text-xl font-bold font-mono tabular-nums ${
                        item.warn
                          ? 'text-[#B45309] dark:text-[#FBBF24]'
                          : item.positive
                            ? 'text-[#0F6B52] dark:text-[#2EB88A]'
                            : 'text-[#16201B] dark:text-[#EDF2EE]'
                      }`}
                    >
                      {item.value}
                    </span>
                    <span className="text-[11px] text-[#6C7A72] dark:text-[#8CA095]">{item.unit}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <HabitEditorModal
        open={habitModalOpen}
        editingHabit={editingHabit}
        onClose={() => setHabitModalOpen(false)}
        onSave={handleSaveHabitModal}
        onDeleteOrArchive={onDeleteOrArchiveHabit}
      />

      <StreakShieldModal
        open={shieldModalOpen}
        dayNumber={selectedDay}
        dateLabel={selectedDateFull}
        existingRecord={currentExcuse}
        remainingInMonth={monthShieldUsage.remaining}
        maxInMonth={monthShieldUsage.max}
        onClose={() => setShieldModalOpen(false)}
        onActivate={onActivateStreakShield}
        onRemove={onRemoveStreakShield}
      />
    </div>
  );
};
