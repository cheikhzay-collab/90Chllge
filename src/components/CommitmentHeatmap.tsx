import React from 'react';
import { Flame } from 'lucide-react';
import { isHabitCompletedInLog } from '../hooks/useChallengeStore';
import { ExcusedDaysMap, getExcuseReasonLabel } from '../lib/streakShield';
import {
  addDaysToIso,
  ChallengeKPIs,
  DailyLog,
  formatArabicShortDate,
  HabitItem,
} from '../types/challenge';

interface CommitmentHeatmapProps {
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  kpis: ChallengeKPIs;
  excusedDays: ExcusedDaysMap;
  selectedDay: number;
  startDate: string;
  calendarDay: number | null;
  onSelectDay: (day: number) => void;
}

const MONTHS = [
  { label: 'الشهر الأول (1–30)', start: 1 },
  { label: 'الشهر الثاني (31–60)', start: 31 },
  { label: 'الشهر الثالث (61–90)', start: 61 },
] as const;

export const CommitmentHeatmap: React.FC<CommitmentHeatmapProps> = ({
  dailyLogs,
  habits,
  kpis,
  excusedDays,
  selectedDay,
  startDate,
  calendarDay,
  onSelectDay,
}) => {
  const totalHabits = Math.max(1, habits.length);

  const getCellClasses = (
    ratio: number,
    isExcused: boolean,
    isSelected: boolean,
    isToday: boolean
  ): string => {
    const ring = isSelected
      ? 'ring-2 ring-[#16201B] dark:ring-[#EDF2EE] ring-offset-1 ring-offset-white dark:ring-offset-[#161E1B]'
      : isToday
        ? 'ring-2 ring-[#0F6B52] dark:ring-[#2EB88A] ring-offset-1 ring-offset-white dark:ring-offset-[#161E1B]'
        : '';
    if (isExcused && ratio < 0.5) {
      return `bg-[#FDE68A] dark:bg-[#523A12] text-[#92400E] dark:text-[#FCD34D] ${ring}`;
    }
    if (ratio <= 0) {
      return `bg-[#EEF1EC] dark:bg-[#222E29] text-[#6C7A72] dark:text-[#8CA095] ${ring}`;
    }
    if (ratio < 0.5) {
      return `bg-[#CBE6DB] dark:bg-[#194032] text-[#0F6B52] dark:text-[#A7F3D0] ${ring}`;
    }
    if (ratio < 0.8) {
      return `bg-[#5BB396] dark:bg-[#1E7A5D] text-white ${ring}`;
    }
    return `bg-[#0F6B52] dark:bg-[#2EB88A] text-white dark:text-[#0B1713] ${ring}`;
  };

  return (
    <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
            خريطة التزام الـ 90 يوماً
          </h2>
          <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
            اضغط على أي يوم للانتقال مباشرة إلى سجله وتاريخه
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Flame className="w-4 h-4 text-[#0F6B52] dark:text-[#2EB88A]" />
            <span>السلسلة الحالية:</span>
            <strong className="font-mono text-sm text-[#16201B] dark:text-[#EDF2EE]">
              {kpis.currentStreak}
            </strong>
            <span>يوم</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            أطول سلسلة:{' '}
            <strong className="font-mono text-sm text-[#16201B] dark:text-[#EDF2EE]">
              {kpis.longestStreak}
            </strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {MONTHS.map((m) => (
          <div key={m.start} className="space-y-2.5">
            <p className="text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">{m.label}</p>
            <div className="grid grid-cols-10 gap-1.5">
              {Array.from({ length: 30 }, (_, idx) => {
                const dayNum = m.start + idx;
                const key = `day_${dayNum}`;
                const dayIso = addDaysToIso(startDate, dayNum - 1);
                const log = dailyLogs[key];
                const excuse = excusedDays[key];
                const done = log ? habits.filter((h) => isHabitCompletedInLog(h, log)).length : 0;
                const ratio = done / totalHabits;
                const pct = Math.round(ratio * 100);
                const isSelected = dayNum === selectedDay;
                const isToday = calendarDay === dayNum;

                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => onSelectDay(dayNum)}
                    title={`اليوم ${dayNum} (${formatArabicShortDate(dayIso)})${isToday ? ' · اليوم' : ''}${excuse ? ` · درع السلسلة (${getExcuseReasonLabel(excuse.reasonKey)})` : ''} — التزام ${pct}%`}
                    aria-label={`اليوم ${dayNum} بتاريخ ${dayIso}، نسبة الالتزام ${pct}%`}
                    className={`aspect-square min-h-[28px] rounded-lg flex items-center justify-center text-[11px] font-mono tabular-nums font-semibold transition-transform active:scale-95 ${getCellClasses(
                      ratio,
                      Boolean(excuse),
                      isSelected,
                      isToday
                    )}`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Text & Swatch Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EEF1EC] dark:border-[#23302B] text-xs text-[#6C7A72] dark:text-[#8CA095]">
        <span>المعيار: تحقيق 50% فأكثر يحفظ السلسلة · الأصفر يرمز ليوم محمي بدرع السلسلة</span>
        <div className="flex items-center gap-2">
          <span>أقل</span>
          <span className="w-3.5 h-3.5 rounded bg-[#EEF1EC] dark:bg-[#222E29]" aria-hidden="true" />
          <span className="w-3.5 h-3.5 rounded bg-[#FDE68A] dark:bg-[#523A12]" title="درع السلسلة" aria-hidden="true" />
          <span className="w-3.5 h-3.5 rounded bg-[#CBE6DB] dark:bg-[#194032]" aria-hidden="true" />
          <span className="w-3.5 h-3.5 rounded bg-[#5BB396] dark:bg-[#1E7A5D]" aria-hidden="true" />
          <span className="w-3.5 h-3.5 rounded bg-[#0F6B52] dark:bg-[#2EB88A]" aria-hidden="true" />
          <span>التزام كامل</span>
        </div>
      </div>
    </section>
  );
};

