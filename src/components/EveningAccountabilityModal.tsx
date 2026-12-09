import React, { useMemo } from 'react';
import { Check, MoonStar, ShieldCheck, X } from 'lucide-react';
import { isHabitCompletedInLog } from '../hooks/useChallengeStore';
import { HabitIconBadge } from './HabitIcon';
import { evaluateCommitmentMonitor } from '../lib/commitmentMonitor';
import {
  addDaysToIso,
  ChallengeKPIs,
  DailyLog,
  formatArabicFullDate,
  HabitItem,
  UserChallengeProfile,
} from '../types/challenge';

interface EveningAccountabilityModalProps {
  open: boolean;
  selectedDay: number;
  profile: UserChallengeProfile;
  currentLog: DailyLog;
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  kpis: ChallengeKPIs;
  onClose: () => void;
  onToggleHabit: (dayNumber: number, habit: HabitItem) => Promise<void>;
  onFinishCheckIn: () => void;
}

export const EveningAccountabilityModal: React.FC<EveningAccountabilityModalProps> = ({
  open,
  selectedDay,
  profile,
  currentLog,
  dailyLogs,
  habits,
  kpis,
  onClose,
  onToggleHabit,
  onFinishCheckIn,
}) => {
  const assessment = useMemo(
    () =>
      evaluateCommitmentMonitor({
        selectedDay,
        currentLog,
        dailyLogs,
        habits,
        profile,
        kpis,
        isViewingToday: true,
        currentHour: 21,
      }),
    [selectedDay, currentLog, dailyLogs, habits, profile, kpis]
  );

  if (!open) return null;

  const dateFull = formatArabicFullDate(addDaysToIso(profile.startDate, selectedDay - 1));

  const toneClasses =
    assessment.level === 'excellent' || assessment.level === 'good'
      ? 'bg-[#E6F3EE] dark:bg-[#143026] border-[#C3E3D6] dark:border-[#214D3D] text-[#0F6B52] dark:text-[#6EE7B7]'
      : assessment.level === 'fair'
        ? 'bg-[#FDF6E7] dark:bg-[#292010] border-[#EAD3A0] dark:border-[#4D3B18] text-[#B45309] dark:text-[#FBBF24]'
        : 'bg-[#FDF0ED] dark:bg-[#2B1714] border-[#F2C3B9] dark:border-[#572A22] text-[#B91C1C] dark:text-[#FCA5A5]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 space-y-5"
      >
        <div className="sm:hidden w-10 h-1.5 bg-[#D4DCD6] dark:bg-[#31403A] rounded-full mx-auto -mt-1" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#E6F3EE] dark:bg-[#163128] text-[#0F6B52] dark:text-[#2EB88A] flex items-center justify-center shrink-0">
              <MoonStar className="w-5 h-5" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <h2 className="text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                المحاسبة المسائية بعد العشاء
              </h2>
              <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                اليوم {selectedDay} · {dateFull}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Digital Monitor Verdict */}
        <div className={`rounded-2xl border p-4 space-y-2 ${toneClasses}`}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold font-display">{assessment.verdictTitle}</span>
            <span className="text-lg font-bold font-mono tabular-nums shrink-0">
              {assessment.todayCompositeScore}%
            </span>
          </div>
          <p className="text-xs leading-relaxed opacity-90">
            التزمت اليوم بـ{' '}
            <strong className="font-mono">
              {assessment.todayHabitsDone}/{assessment.todayHabitsTotal}
            </strong>{' '}
            عادات — حدّد بصدق كل عادة أنجزتها اليوم ليحسب المراقب الرقمي مستواك بدقة.
          </p>
        </div>

        {/* Fast Habit Accountability List */}
        <div className="space-y-2">
          {habits.map((habit) => {
            const checked = isHabitCompletedInLog(habit, currentLog);
            return (
              <button
                key={habit.id}
                type="button"
                aria-pressed={checked}
                onClick={() => void onToggleHabit(selectedDay, habit)}
                className={`w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border text-right flex items-center gap-3 transition-colors ${
                  checked
                    ? 'bg-[#EFF8F3] dark:bg-[#13261F] border-[#BFE2D3] dark:border-[#214B3C]'
                    : 'bg-[#F8F9F7] dark:bg-[#0F1613] border-[#E4E7E2] dark:border-[#25312C] hover:bg-[#F0F3EF] dark:hover:bg-[#18221E]'
                }`}
              >
                <HabitIconBadge habit={habit} checked={checked} size="sm" />

                <span
                  className={`flex-1 min-w-0 text-sm font-semibold leading-snug ${
                    checked
                      ? 'text-[#0F6B52] dark:text-[#6EE7B7]'
                      : 'text-[#16201B] dark:text-[#EDF2EE]'
                  }`}
                >
                  {habit.title}
                </span>

                <span
                  className={`shrink-0 px-2.5 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1 ${
                    checked
                      ? 'bg-[#0F6B52] text-white'
                      : 'bg-white dark:bg-[#161E1B] border border-[#D4DCD6] dark:border-[#2C3A34] text-[#6C7A72] dark:text-[#8CA095]'
                  }`}
                >
                  {checked && <Check className="w-3.5 h-3.5 stroke-[2.75]" />}
                  <span>{checked ? 'التزمت' : 'لم ألتزم'}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer Confirm */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EEF1EC] dark:border-[#23302B]">
          <span className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
            المعدل العام للبرنامج: <strong className="font-mono">{assessment.programCommitmentPct}%</strong>
          </span>
          <button
            type="button"
            onClick={onFinishCheckIn}
            className="min-h-[46px] inline-flex items-center gap-2 rounded-2xl bg-[#0F6B52] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0C5742] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>اعتماد محاسبة اليوم</span>
          </button>
        </div>
      </div>
    </div>
  );
};
