import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Minus,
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
import { evaluateCommitmentMonitor } from '../lib/commitmentMonitor';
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
}) => {
  const dayKey = `day_${selectedDay}`;
  const currentLog = useMemo(
    () => dailyLogs[dayKey] ?? createEmptyDayLog(selectedDay, profile.startDate, profile.ownerId),
    [dailyLogs, dayKey, selectedDay, profile.startDate, profile.ownerId]
  );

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

  const [remainingToMidnight, setRemainingToMidnight] = useState<string>('');
  const prevCompletionRef = useRef<{ day: number; done: number; total: number }>({
    day: selectedDay,
    done: -1,
    total: habits.length,
  });

  const challengeEndDateIso = useMemo(
    () => addDaysToIso(profile.startDate, 89),
    [profile.startDate]
  );

  // Live countdown to midnight rollover when viewing today's calendar day
  useEffect(() => {
    const computeRemaining = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        0
      );
      const diffMins = Math.max(0, Math.ceil((nextMidnight.getTime() - now.getTime()) / 60000));
      const h = Math.floor(diffMins / 60);
      const m = diffMins % 60;
      setRemainingToMidnight(`${h} س ${String(m).padStart(2, '0')} د`);
    };
    computeRemaining();
    const timer = window.setInterval(computeRemaining, 30000);
    return () => window.clearInterval(timer);
  }, []);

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
    const btn = selectedDayBtnRef.current;
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [selectedDay, monthFilter]);

  const monthDays = useMemo(() => {
    const start = (monthFilter - 1) * 30 + 1;
    return Array.from({ length: 30 }, (_, i) => start + i);
  }, [monthFilter]);

  const activePhase = ROADMAP_PHASES[monthFilter - 1];

  const todayHabitsDone = useMemo(() => {
    return habits.filter((h) => isHabitCompletedInLog(h, currentLog)).length;
  }, [habits, currentLog]);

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
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (todayPercent / 100) * ringCircumference;

  // Automatically advance to the next day whenever the current day transitions from incomplete -> 100% complete
  // (whether triggered via the habit checklist, completing all 5 prayers, or logging a 45/15 eye-rest session)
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
    {
      label: 'أيام التحدي المنقضية',
      value: `${kpis.elapsedDays}`,
      unit: 'يوم من 90',
    },
    {
      label: 'معدل الالتزام العام',
      value: `${kpis.commitmentRate.toFixed(1)}%`,
      unit: 'متوسط العادات اليومية',
    },
    {
      label: 'ساعات العمل العميق',
      value: `${kpis.totalDeepWorkHours}`,
      unit: 'ساعة من 360',
    },
    {
      label: 'أيام مقاطعة الهاتف',
      value: `${kpis.noSmartphoneDays}`,
      unit: 'يوم من 90',
    },
    {
      label: 'أيام سورة البقرة',
      value: `${kpis.surahBaqarahDays}`,
      unit: 'يوم من 90',
    },
    {
      label: 'راحة العين والوقوف 45/15',
      value: `${kpis.eyeRestDays}`,
      unit: 'يوم من 90',
    },
    {
      label: 'أيام المشي والرياضة',
      value: `${kpis.walkingDays}`,
      unit: 'يوم من 90',
    },
    {
      label: 'أيام الفطور قبل القهوة',
      value: `${kpis.breakfastDays}`,
      unit: 'يوم من 90',
    },
    {
      label: 'الملفات المنجزة والمغلقة',
      value: `${kpis.completedFilesCount}`,
      unit: `من ${profile.totalTargetFiles} ملف`,
    },
    {
      label: 'الفواتير المسددة',
      value: `${kpis.paidBillsMad}`,
      unit: 'د.م',
    },
    {
      label: 'الفواتير المتبقية',
      value: `${kpis.remainingBillsMad}`,
      unit: 'د.م',
      warn: kpis.remainingBillsMad > 0,
    },
    {
      label: 'إجمالي المبالغ الموفّرة',
      value: `${kpis.totalSavedMad}`,
      unit: 'د.م',
      positive: true,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Focal Anchor: Daily Progress Summary + Deep Work Control */}
      <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-[#EEF1EC] dark:text-[#23302B]"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="text-[#0F6B52] dark:text-[#2EB88A] transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                  {todayPercent}%
                </span>
                <span className="text-[11px] text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                  {todayHabitsDone}/{habits.length}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                <span>
                  {activePhase.title} · اليوم {selectedDay} من 90
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#0F6B52] dark:text-[#2EB88A]">
                  {selectedDateFull}
                </span>
                {isViewingCalendarToday && (
                  <span className="text-[#0F6B52] dark:text-[#2EB88A] font-semibold">
                    (اليوم الفعلي)
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE] text-balance">
                {activePhase.motto}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
                <label className="inline-flex items-center gap-2 rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3 py-1.5 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                  <Calendar className="w-3.5 h-3.5 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
                  <span>بداية التحدي:</span>
                  <input
                    type="date"
                    value={profile.startDate}
                    onChange={(e) => void onUpdateStartDate(e.target.value)}
                    aria-label="تاريخ بداية التحدي"
                    className="bg-transparent font-mono tabular-nums font-semibold text-[#16201B] dark:text-[#EDF2EE] focus:outline-none cursor-pointer"
                  />
                </label>

                <span className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                  إلى <span className="font-mono">{challengeEndDateIso}</span>
                </span>

                {isViewingCalendarToday && remainingToMidnight && selectedDay < 90 && (
                  <span className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                    · اليوم الموالي بعد <strong className="font-mono text-[#16201B] dark:text-[#EDF2EE]">{remainingToMidnight}</strong>
                  </span>
                )}

                {dateStatus.phaseStatus === 'upcoming' && (
                  <span className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
                    يبدأ التحدي بعد {dateStatus.daysUntilStart}{' '}
                    {dateStatus.daysUntilStart === 1 ? 'يوم' : 'أيام'}
                  </span>
                )}

                {dateStatus.phaseStatus === 'active' && !isViewingCalendarToday && (
                  <button
                    type="button"
                    onClick={() => onSelectDay(dateStatus.calendarDay)}
                    className="text-xs font-semibold text-[#0F6B52] dark:text-[#2EB88A] underline underline-offset-4 hover:opacity-80"
                  >
                    العودة لليوم الفعلي (اليوم {dateStatus.calendarDay})
                  </button>
                )}

                {dateStatus.phaseStatus === 'finished' && (
                  <button
                    type="button"
                    onClick={onOpenCertificate}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#C89F2E] via-[#D4AF37] to-[#B0831F] px-3 py-1 text-xs font-bold text-[#071D15] hover:opacity-95 transition-opacity"
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>اكتمل التحدي — اطبع شهادتك الفخرية</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Deep Work Hours Stepper + Quick Timer Jump + SOS */}
          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-3 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#EEF1EC] dark:border-[#23302B]">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] px-4 py-2.5">
              <div className="space-y-0.5">
                <span className="block text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  العمل العميق اليوم
                </span>
                <span className="block text-base font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                  {currentLog.deepWorkHours} / {profile.dailyDeepWorkTargetHours} س
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleAdjustDeepWork(-0.5)}
                  aria-label="إنقاص نصف ساعة"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] active:scale-95 transition-transform"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleAdjustDeepWork(0.5)}
                  aria-label="إضافة نصف ساعة"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0F6B52] text-white hover:bg-[#0C5742] active:scale-95 transition-transform"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('timer')}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F6B52] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0C5742] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <Timer className="w-4 h-4 shrink-0" />
                <span>جلسة 45/15</span>
              </button>
              <button
                type="button"
                onClick={() => setShieldModalOpen(true)}
                title="درع السلسلة لأيام المرض أو السفر"
                className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3.5 py-3 text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 ${
                  currentExcuse
                    ? 'border-[#D97706] dark:border-[#F59E0B] bg-[#FDF5E4] dark:bg-[#2A2110] text-[#92400E] dark:text-[#FBBF24]'
                    : 'border-[#E4E7E2] dark:border-[#25312C] bg-[#F6F7F5] dark:bg-[#0E1412] text-[#4E5D55] dark:text-[#9EB0A6]'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>{currentExcuse ? 'درع مفعّل' : 'درع'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenSos}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#E6C9A2] dark:border-[#4A3820] bg-[#FDF8F0] dark:bg-[#241B10] px-3.5 py-3 text-sm font-semibold text-[#B45309] dark:text-[#FBBF24] hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>طوارئ</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Active Streak Shield Banner */}
      {currentExcuse && (
        <section className="rounded-3xl bg-[#FDF8EE] dark:bg-[#221A0D] border border-[#EAD5A6] dark:border-[#4C3A18] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FDE68A]/70 dark:bg-[#4A3714] text-[#92400E] dark:text-[#FCD34D] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-bold text-[#92400E] dark:text-[#FCD34D]">
                اليوم {selectedDay} محمي بدرع السلسلة · {getExcuseReasonLabel(currentExcuse.reasonKey)}
              </p>
              <p className="text-xs text-[#785A26] dark:text-[#D6B97D] leading-relaxed">
                {currentExcuse.note
                  ? currentExcuse.note
                  : 'سلسلتك محفوظة دون انقطاع. ركّز على راحتك واستعد للعودة بقوة غداً.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShieldModalOpen(true)}
            className="min-h-[40px] px-3.5 rounded-xl border border-[#D97706]/40 text-xs font-semibold text-[#92400E] dark:text-[#FCD34D] hover:bg-white/50 dark:hover:bg-black/20 whitespace-nowrap"
          >
            إدارة الدرع
          </button>
        </section>
      )}

      {/* Live Digital Commitment Monitor */}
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

      {/* Smart Recovery Micro-Plan Card (appears when bouncing back after a missed or excused day) */}
      {recoveryPlan.needed && (
        <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#C3E3D6] dark:border-[#224A3C] p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E6F3EE] dark:bg-[#163228] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                {recoveryPlan.headline}
              </h2>
              <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
                {recoveryPlan.subtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {recoveryPlan.anchorHabits.map((h) => {
              const done = isHabitCompletedInLog(h, currentLog);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => void handleToggleHabit(h)}
                  className={`min-h-[52px] px-3.5 py-2.5 rounded-2xl border text-right flex items-center gap-2.5 transition-colors ${
                    done
                      ? 'bg-[#E6F3EE] dark:bg-[#153127] border-[#0F6B52] dark:border-[#2EB88A] text-[#0F6B52] dark:text-[#6EE7B7]'
                      : 'bg-[#F6F7F5] dark:bg-[#0E1412] border-[#E4E7E2] dark:border-[#25312C] text-[#16201B] dark:text-[#EDF2EE] hover:border-[#0F6B52]'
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

      {/* Horizontal 90-Day Scroller */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              جدول الأيام (1 – 90)
            </h2>
            <span className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
              · جلسات 45/15 اليوم: {currentLog.eyeRestSessions}
            </span>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF1EC] dark:bg-[#161E1B]">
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
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  monthFilter === m
                    ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
                    : 'text-[#4E5D55] dark:text-[#9EB0A6] hover:text-[#16201B] dark:hover:text-[#EDF2EE]'
                }`}
              >
                الشهر {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectDay(Math.max(1, selectedDay - 1))}
            disabled={selectedDay <= 1}
            aria-label="اليوم السابق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] text-[#16201B] dark:text-[#EDF2EE] disabled:opacity-35"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div
            ref={dayStripRef}
            className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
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
                  onClick={() => onSelectDay(dayNum)}
                  title={`اليوم ${dayNum} · ${formatArabicFullDate(dayIso)}${isExcusedCard ? ' · درع السلسلة' : ''}`}
                  className={`relative min-h-[60px] min-w-[54px] px-2.5 py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors shrink-0 ${
                    isSelected
                      ? 'bg-[#0F6B52] text-white'
                      : isExcusedCard
                        ? 'bg-[#FDF5E4] dark:bg-[#2E2311] text-[#92400E] dark:text-[#FCD34D] border border-[#E9C97E] dark:border-[#5C461B]'
                        : isComplete
                          ? 'bg-[#E6F3EE] dark:bg-[#163128] text-[#0F6B52] dark:text-[#6EE7B7] border border-[#C3E3D6] dark:border-[#224A3C]'
                          : isTodayCard
                            ? 'bg-white dark:bg-[#161E1B] text-[#0F6B52] dark:text-[#2EB88A] border-2 border-[#0F6B52] dark:border-[#2EB88A]'
                            : 'bg-white dark:bg-[#161E1B] text-[#16201B] dark:text-[#EDF2EE] border border-[#E4E7E2] dark:border-[#25312C] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]'
                  }`}
                >
                  {isTodayCard && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-[#0F6B52] dark:bg-[#2EB88A]'
                      }`}
                    />
                  )}
                  <span className="text-[10px] opacity-80 leading-none">يوم</span>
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

          <button
            type="button"
            onClick={() => onSelectDay(Math.min(90, selectedDay + 1))}
            disabled={selectedDay >= 90}
            aria-label="اليوم التالي"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] text-[#16201B] dark:text-[#EDF2EE] disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Main 2-Column Split on Desktop: Daily Habits Checklist + Daily Journal & Eye-Rest */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Editable & Expandable Daily Habits Checklist */}
        <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1EC] dark:border-[#23302B] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                العادات اليومية — اليوم {selectedDay} ({formatArabicShortDate(selectedDateIso)})
              </h2>
              <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] mt-0.5 tabular-nums">
                منجز {todayHabitsDone} من {habits.length} · ينتقل التطبيق تلقائياً لليوم الموالي فور اكتمال العادات
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingHabit(null);
                setHabitModalOpen(true);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F6B52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0C5742] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>إضافة عادة</span>
            </button>
          </div>

          {pendingAdvanceToDay !== null && (
            <div className="px-5 py-3.5 bg-[#E6F3EE] dark:bg-[#163128] border-b border-[#C3E3D6] dark:border-[#224A3C] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#0F6B52] dark:text-[#6EE7B7]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  أحسنت! اكتمل اليوم {selectedDay} بالكامل — جارٍ الانتقال تلقائياً إلى اليوم{' '}
                  {pendingAdvanceToDay} (
                  {formatArabicShortDate(addDaysToIso(profile.startDate, pendingAdvanceToDay - 1))}
                  )...
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={cancelAutoAdvance}
                  className="min-h-[36px] px-3 rounded-xl border border-[#0F6B52]/30 dark:border-[#6EE7B7]/30 text-xs font-semibold text-[#0F6B52] dark:text-[#6EE7B7] hover:bg-white/60 dark:hover:bg-black/20"
                >
                  البقاء هنا
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = pendingAdvanceToDay;
                    cancelAutoAdvance();
                    onSelectDay(target);
                  }}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-xl bg-[#0F6B52] text-white text-xs font-semibold hover:bg-[#0C5742]"
                >
                  <span>انتقل الآن</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="p-2.5 sm:p-3 space-y-1.5">
            {habits.map((habit, index) => {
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
                      className="flex-1 min-h-[48px] flex items-center gap-3 text-right py-1 pl-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B52]/50"
                    >
                      <HabitIconBadge habit={habit} checked={checked} size="lg" />

                      <span
                        className={`flex-1 min-w-0 font-display font-semibold text-[15px] sm:text-[16px] leading-[1.55] transition-colors ${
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
            })}
          </div>

          {isDayFullyCompleted && selectedDay < 90 && pendingAdvanceToDay === null && (
            <div className="px-5 py-3.5 bg-[#F2F8F5] dark:bg-[#13261F] border-t border-[#D6EAE1] dark:border-[#1E3B30] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-semibold text-[#0F6B52] dark:text-[#6EE7B7]">
                اكتملت جميع عادات اليوم {selectedDay} بنجاح!
              </span>
              <button
                type="button"
                onClick={() => onSelectDay(selectedDay + 1)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F6B52] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap"
              >
                <span>
                  الانتقال إلى اليوم {selectedDay + 1} (
                  {formatArabicShortDate(addDaysToIso(profile.startDate, selectedDay))})
                </span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )}

          {isDayFullyCompleted && selectedDay === 90 && (
            <div className="px-5 py-4 bg-gradient-to-l from-[#0A2B20] to-[#123E2F] border-t border-[#D4AF37]/40 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-bold text-[#F6DF96]">
                مبارك! أتممت اليوم 90 بنجاح — شهادتك الذهبية جاهزة للطباعة الآن
              </span>
              <button
                type="button"
                onClick={onOpenCertificate}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#E2BE52] to-[#C39623] px-4 py-1.5 text-xs sm:text-sm font-bold text-[#071D15] hover:opacity-95 whitespace-nowrap"
              >
                <Award className="w-4 h-4 shrink-0" />
                <span>افتح واطبع الشهادة</span>
              </button>
            </div>
          )}

          {archivedHabits.length > 0 && (
            <div className="px-5 py-3.5 bg-[#FAFBF9] dark:bg-[#121916] border-t border-[#EEF1EC] dark:border-[#23302B] space-y-2">
              <p className="text-xs font-medium text-[#6C7A72] dark:text-[#8CA095]">
                عادات مخفية ({archivedHabits.length}) — اضغط لاستعادتها:
              </p>
              <div className="flex flex-wrap gap-2">
                {archivedHabits.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => void onRestoreHabit(h)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] px-3 py-1 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6] hover:text-[#0F6B52] dark:hover:text-[#2EB88A]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <HabitIconBadge habit={h} size="xs" />
                    <span className="truncate max-w-[200px]">{h.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Spiritual Tracker + Daily Journal Note + Quick Eye-Rest Counter */}
        <section className="lg:col-span-5 space-y-6">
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

          <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                تدوين وملاحظة اليوم {selectedDay} ({formatArabicShortDate(selectedDateIso)})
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
              rows={4}
              placeholder="اكتب خلاصة يومك، مستوى صفاء ذهنك، حالة عينيك، أو أي ملف أغلقته اليوم..."
              className="w-full rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-4 py-3 text-sm text-[#16201B] dark:text-[#EDF2EE] placeholder:text-[#7E8C84] focus:outline-none focus:border-[#0F6B52] resize-none leading-relaxed"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#0F6B52] dark:text-[#2EB88A] min-h-[1rem]">
                {savedNotice ? 'تم حفظ الملاحظة' : ''}
              </span>
              <button
                type="button"
                onClick={() => void handleSaveJournal()}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0C5742] transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>حفظ الملاحظة</span>
              </button>
            </div>
          </div>

          {/* Quick Eye Rest Sessions Logger */}
          <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#16201B] dark:text-[#EDF2EE]">
                <Clock className="w-4 h-4 text-[#0F6B52] dark:text-[#2EB88A]" />
                <h3 className="text-sm font-bold font-display">جلسات 45/15 المكتملة اليوم</h3>
              </div>
              <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                الهدف اليومي 4 إلى 5 جلسات لحماية العين والظهر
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
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4E7E2] dark:border-[#25312C] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center text-base font-bold font-mono tabular-nums">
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
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0F6B52] text-white hover:bg-[#0C5742]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* 90-Day Commitment Heatmap & Streak */}
      <CommitmentHeatmap
        dailyLogs={dailyLogs}
        habits={habits}
        kpis={kpis}
        excusedDays={excusedDays}
        selectedDay={selectedDay}
        startDate={profile.startDate}
        calendarDay={dateStatus.phaseStatus === 'active' ? dateStatus.calendarDay : null}
        onSelectDay={onSelectDay}
      />

      {/* Live 12 KPIs Board */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              لوحة مؤشرات الأداء الحية
            </h2>
            <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
              مربوطة تلقائياً ببيانات التحدي اليومي والملفات والميزانية
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenCertificate}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/70 bg-gradient-to-l from-[#FDF6E1] to-[#F9ECC3] dark:from-[#261F0E] dark:to-[#1E190C] px-3.5 text-xs font-bold text-[#8A6414] dark:text-[#F5DC8B] hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Award className="w-4 h-4 shrink-0" />
              <span>شهادة إكمال التحدي</span>
            </button>
            <button
              type="button"
              onClick={onOpenAnalytics}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#C3E3D6] dark:border-[#224A3C] bg-[#F5FBF8] dark:bg-[#13251F] px-3.5 text-xs font-semibold text-[#0F6B52] dark:text-[#6EE7B7] hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Award className="w-4 h-4 shrink-0" />
              <span>التحليلات وبطاقة الإنجاز</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {kpiCards.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-4 space-y-2"
            >
              <p className="text-[13px] font-medium text-[#4E5D55] dark:text-[#9EB0A6] leading-snug">
                {item.label}
              </p>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span
                  className={`text-2xl font-bold font-mono tabular-nums ${
                    item.warn
                      ? 'text-[#B45309] dark:text-[#FBBF24]'
                      : item.positive
                        ? 'text-[#0F6B52] dark:text-[#2EB88A]'
                        : 'text-[#16201B] dark:text-[#EDF2EE]'
                  }`}
                >
                  {item.value}
                </span>
                <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">{item.unit}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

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
