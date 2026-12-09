import React from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  MoonStar,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { CommitmentAssessment, MonitorLevel } from '../lib/commitmentMonitor';
import { HabitIconBadge } from './HabitIcon';

interface CommitmentMonitorCardProps {
  assessment: CommitmentAssessment;
  deepWorkHours: number;
  deepWorkTargetHours: number;
  currentStreak: number;
  postIshaTime: string;
  remindersEnabled: boolean;
  isPostIshaWindow: boolean;
  onOpenAccountability: () => void;
  onOpenReminderSettings: () => void;
}

const LEVEL_STYLES: Record<
  MonitorLevel,
  {
    border: string;
    iconBg: string;
    accentText: string;
    barFill: string;
    softBg: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  excellent: {
    border: 'border-[#BFE2D3] dark:border-[#204B3B]',
    iconBg: 'bg-[#E6F3EE] dark:bg-[#153428] text-[#0F6B52] dark:text-[#34D399]',
    accentText: 'text-[#0F6B52] dark:text-[#34D399]',
    barFill: 'bg-[#0F6B52] dark:bg-[#2EB88A]',
    softBg: 'bg-[#F2F9F5] dark:bg-[#12261F]',
    Icon: ShieldCheck,
  },
  good: {
    border: 'border-[#C8E4D8] dark:border-[#224A3C]',
    iconBg: 'bg-[#E9F5F0] dark:bg-[#163228] text-[#0F6B52] dark:text-[#34D399]',
    accentText: 'text-[#0F6B52] dark:text-[#34D399]',
    barFill: 'bg-[#178063] dark:bg-[#2EB88A]',
    softBg: 'bg-[#F4FAF7] dark:bg-[#13251F]',
    Icon: CheckCircle2,
  },
  fair: {
    border: 'border-[#EAD8B1] dark:border-[#4A3B1C]',
    iconBg: 'bg-[#FDF5E4] dark:bg-[#2A2110] text-[#B45309] dark:text-[#FBBF24]',
    accentText: 'text-[#B45309] dark:text-[#FBBF24]',
    barFill: 'bg-[#D97706] dark:bg-[#F59E0B]',
    softBg: 'bg-[#FCF8EE] dark:bg-[#211A0E]',
    Icon: AlertTriangle,
  },
  warning: {
    border: 'border-[#F0C8B8] dark:border-[#542D1E]',
    iconBg: 'bg-[#FCEEE8] dark:bg-[#2C1A12] text-[#C2410C] dark:text-[#FB923C]',
    accentText: 'text-[#C2410C] dark:text-[#FB923C]',
    barFill: 'bg-[#EA580C] dark:bg-[#FB923C]',
    softBg: 'bg-[#FDF4F0] dark:bg-[#241610]',
    Icon: ShieldAlert,
  },
  critical: {
    border: 'border-[#F0C2BC] dark:border-[#592622]',
    iconBg: 'bg-[#FDECE9] dark:bg-[#2D1614] text-[#B91C1C] dark:text-[#F87171]',
    accentText: 'text-[#B91C1C] dark:text-[#F87171]',
    barFill: 'bg-[#DC2626] dark:bg-[#F87171]',
    softBg: 'bg-[#FEF3F2] dark:bg-[#261412]',
    Icon: ShieldAlert,
  },
};

export const CommitmentMonitorCard: React.FC<CommitmentMonitorCardProps> = ({
  assessment,
  deepWorkHours,
  deepWorkTargetHours,
  currentStreak,
  postIshaTime,
  remindersEnabled,
  isPostIshaWindow,
  onOpenAccountability,
  onOpenReminderSettings,
}) => {
  const style = LEVEL_STYLES[assessment.level];
  const StatusIcon = style.Icon;
  const showEveningUrgentStrip =
    isPostIshaWindow && assessment.todayHabitsDone < assessment.todayHabitsTotal;

  return (
    <section
      aria-label="المراقب الرقمي للالتزام"
      className={`rounded-3xl bg-white dark:bg-[#161E1B] border ${style.border} p-5 sm:p-6 space-y-4`}
    >
      {/* Top Row: Monitor Identity + Live Verdict + Score Readout */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${style.iconBg}`}
          >
            <StatusIcon className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6C7A72] dark:text-[#8CA095]">
              <span className="font-semibold">المراقب الرقمي للالتزام</span>
              <span aria-hidden="true">·</span>
              <span className={`font-bold ${style.accentText}`}>{assessment.verdictBadge}</span>
              {assessment.trend === 'up' && (
                <span className="inline-flex items-center gap-0.5 text-[#0F6B52] dark:text-[#34D399] font-medium">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>تحسّن عن الأمس</span>
                </span>
              )}
              {assessment.trend === 'down' && (
                <span className="inline-flex items-center gap-0.5 text-[#C2410C] dark:text-[#FB923C] font-medium">
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>أقل من الأمس</span>
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE] leading-snug">
              {assessment.verdictTitle}
            </h2>
          </div>
        </div>

        {/* Crisp Tabular Score Pair */}
        <div className="flex items-center sm:flex-col sm:items-end justify-between gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#EEF1EC] dark:border-[#23302B]">
          <div className="flex items-baseline gap-1.5">
            <span className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${style.accentText}`}>
              {assessment.todayCompositeScore}%
            </span>
            <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">التزام اليوم</span>
          </div>
          <span className="text-xs text-[#4E5D55] dark:text-[#9EB0A6] tabular-nums">
            معدل البرنامج العام:{' '}
            <strong className="font-mono text-[#16201B] dark:text-[#EDF2EE]">
              {assessment.programCommitmentPct}%
            </strong>
          </span>
        </div>
      </div>

      {/* Calibrated 4-Zone Commitment Meter */}
      <div className="space-y-1.5">
        <div className="relative h-2.5 w-full rounded-full bg-[#EEF1EC] dark:bg-[#23302B] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${style.barFill}`}
            style={{ width: `${Math.max(4, assessment.todayCompositeScore)}%` }}
          />
          {/* Subtle calibration ticks at 50%, 75%, 90% */}
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 right-[50%] w-px bg-white/70 dark:bg-[#0E1412]/70"
          />
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 right-[75%] w-px bg-white/70 dark:bg-[#0E1412]/70"
          />
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 right-[90%] w-px bg-white/70 dark:bg-[#0E1412]/70"
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
          <span>تراجع (أقل من 50%)</span>
          <span>متوسط (50–74%)</span>
          <span>جيد (75–89%)</span>
          <span>ممتاز (90%+)</span>
        </div>
      </div>

      {/* Personalized Diagnosis & Next Step */}
      <div className={`rounded-2xl ${style.softBg} p-4 space-y-2.5`}>
        <p className="text-sm text-[#16201B] dark:text-[#EDF2EE] leading-relaxed">
          {assessment.coachMessage}
        </p>
        <p className={`text-xs font-semibold leading-relaxed ${style.accentText}`}>
          {assessment.actionTip}
        </p>

        {/* Remaining Habits Quick Preview (up to 3) */}
        {assessment.remainingHabits.length > 0 && assessment.remainingHabits.length <= 5 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
            <span className="font-medium">المتبقي اليوم:</span>
            {assessment.remainingHabits.slice(0, 3).map((h) => (
              <span
                key={h.id}
                className="inline-flex items-center gap-1.5 text-[#16201B] dark:text-[#EDF2EE] font-medium"
              >
                <HabitIconBadge habit={h} size="xs" />
                <span className="truncate max-w-[160px]">{h.title}</span>
              </span>
            ))}
            {assessment.remainingHabits.length > 3 && (
              <span className="font-mono tabular-nums">
                +{assessment.remainingHabits.length - 3}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Post-Isha Evening Accountability Prompt */}
      {showEveningUrgentStrip && (
        <div className="rounded-2xl bg-[#16201B] dark:bg-[#0C1210] text-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MoonStar className="w-5 h-5 text-[#6EE7B7] shrink-0" />
            <p className="text-xs sm:text-sm font-medium leading-relaxed">
              حان وقت المحاسبة المسائية بعد صلاة العشاء — راجع العادات التي التزمت بها اليوم واملأها الآن.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAccountability}
            className="min-h-[40px] px-4 rounded-xl bg-[#0F6B52] hover:bg-[#138264] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
          >
            بدء المحاسبة الآن
          </button>
        </div>
      )}

      {/* Compact Breakdown Metrics & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#EEF1EC] dark:border-[#23302B]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4E5D55] dark:text-[#9EB0A6] tabular-nums">
          <span>
            العادات:{' '}
            <strong className="font-mono text-[#16201B] dark:text-[#EDF2EE]">
              {assessment.todayHabitsDone}/{assessment.todayHabitsTotal}
            </strong>
          </span>
          <span>
            العمل العميق:{' '}
            <strong className="font-mono text-[#16201B] dark:text-[#EDF2EE]">
              {deepWorkHours}/{deepWorkTargetHours} س
            </strong>
          </span>
          <span>
            السلسلة:{' '}
            <strong className="font-mono text-[#16201B] dark:text-[#EDF2EE]">
              {currentStreak} يوم
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenAccountability}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F6B52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0C5742] transition-colors whitespace-nowrap shrink-0"
          >
            <MoonStar className="w-3.5 h-3.5 shrink-0" />
            <span>محاسبة المساء</span>
          </button>

          <button
            type="button"
            onClick={onOpenReminderSettings}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] px-3 py-1.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] transition-colors whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
            <span>
              {remindersEnabled
                ? `تنبيه العشاء ${postIshaTime}`
                : 'تفعيل تنبيه بعد العشاء'}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
