import { isHabitCompletedInLog, isLogActive } from '../hooks/useChallengeStore';
import { addDaysToIso, DailyLog, HabitItem, parseIsoDate } from '../types/challenge';

export interface HabitStatRow {
  habit: HabitItem;
  completedDays: number;
  totalActiveDays: number;
  ratePct: number;
}

export interface WeekdayStat {
  dayIndex: number; // 0 = Sunday .. 6 = Saturday
  label: string;
  shortLabel: string;
  avgPct: number;
  sampleCount: number;
}

export interface ChallengeAnalytics {
  totalActiveDays: number;
  habitStats: HabitStatRow[];
  strongestHabit: HabitStatRow | null;
  weakestHabit: HabitStatRow | null;
  weekdayStats: WeekdayStat[];
  bestWeekday: WeekdayStat | null;
  weakestWeekday: WeekdayStat | null;
  recent7AvgPct: number;
  previous7AvgPct: number;
}

const ARABIC_WEEKDAYS: { index: number; label: string; shortLabel: string }[] = [
  { index: 6, label: 'السبت', shortLabel: 'سبت' },
  { index: 0, label: 'الأحد', shortLabel: 'أحد' },
  { index: 1, label: 'الإثنين', shortLabel: 'إثن' },
  { index: 2, label: 'الثلاثاء', shortLabel: 'ثلا' },
  { index: 3, label: 'الأربعاء', shortLabel: 'أرب' },
  { index: 4, label: 'الخميس', shortLabel: 'خمي' },
  { index: 5, label: 'الجمعة', shortLabel: 'جمع' },
];

export function computeChallengeAnalytics(params: {
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  startDate: string;
}): ChallengeAnalytics {
  const { dailyLogs, habits, startDate } = params;
  const activeLogs = Object.values(dailyLogs)
    .filter(isLogActive)
    .sort((a, b) => a.dayNumber - b.dayNumber);

  const totalActiveDays = activeLogs.length;
  const habitCount = Math.max(1, habits.length);

  // Per-habit performance
  const habitStats: HabitStatRow[] = habits
    .map((habit) => {
      const completedDays = activeLogs.filter((log) => isHabitCompletedInLog(habit, log)).length;
      const ratePct =
        totalActiveDays > 0 ? Math.round((completedDays / totalActiveDays) * 100) : 0;
      return {
        habit,
        completedDays,
        totalActiveDays,
        ratePct,
      };
    })
    .sort((a, b) => b.ratePct - a.ratePct);

  const strongestHabit = totalActiveDays > 0 && habitStats.length > 0 ? habitStats[0] : null;
  const weakestHabit =
    totalActiveDays > 0 && habitStats.length > 1 ? habitStats[habitStats.length - 1] : null;

  // Per-weekday performance
  const buckets = new Map<number, { sumPct: number; count: number }>();
  for (const w of ARABIC_WEEKDAYS) {
    buckets.set(w.index, { sumPct: 0, count: 0 });
  }

  for (const log of activeLogs) {
    const iso = addDaysToIso(startDate, log.dayNumber - 1);
    const dayOfWeek = parseIsoDate(iso).getDay();
    const done = habits.filter((h) => isHabitCompletedInLog(h, log)).length;
    const pct = Math.round((done / habitCount) * 100);
    const bucket = buckets.get(dayOfWeek);
    if (bucket) {
      bucket.sumPct += pct;
      bucket.count += 1;
    }
  }

  const weekdayStats: WeekdayStat[] = ARABIC_WEEKDAYS.map((w) => {
    const b = buckets.get(w.index) ?? { sumPct: 0, count: 0 };
    return {
      dayIndex: w.index,
      label: w.label,
      shortLabel: w.shortLabel,
      avgPct: b.count > 0 ? Math.round(b.sumPct / b.count) : 0,
      sampleCount: b.count,
    };
  });

  const populatedWeekdays = weekdayStats.filter((w) => w.sampleCount > 0);
  const sortedWeekdays = [...populatedWeekdays].sort((a, b) => b.avgPct - a.avgPct);
  const bestWeekday = sortedWeekdays.length > 0 ? sortedWeekdays[0] : null;
  const weakestWeekday =
    sortedWeekdays.length > 1 ? sortedWeekdays[sortedWeekdays.length - 1] : null;

  // Recent 7 active logs vs previous 7
  const pctOfLog = (log: DailyLog) => {
    const done = habits.filter((h) => isHabitCompletedInLog(h, log)).length;
    return (done / habitCount) * 100;
  };

  const recent7 = activeLogs.slice(-7);
  const prev7 = activeLogs.slice(-14, -7);
  const recent7AvgPct =
    recent7.length > 0
      ? Math.round(recent7.reduce((acc, l) => acc + pctOfLog(l), 0) / recent7.length)
      : 0;
  const previous7AvgPct =
    prev7.length > 0
      ? Math.round(prev7.reduce((acc, l) => acc + pctOfLog(l), 0) / prev7.length)
      : 0;

  return {
    totalActiveDays,
    habitStats,
    strongestHabit,
    weakestHabit,
    weekdayStats,
    bestWeekday,
    weakestWeekday,
    recent7AvgPct,
    previous7AvgPct,
  };
}
