import { DailyLog, HabitItem } from '../types/challenge';

export type ExcuseReasonKey = 'illness' | 'travel' | 'family' | 'emergency';

export interface ExcusedDayRecord {
  dayNumber: number;
  reasonKey: ExcuseReasonKey;
  note: string;
  createdAt: string;
}

export type ExcusedDaysMap = Record<string, ExcusedDayRecord>;

export const MAX_SHIELDS_PER_MONTH = 2;

export const EXCUSE_REASONS: { key: ExcuseReasonKey; label: string }[] = [
  { key: 'illness', label: 'مرض أو إرهاق شديد' },
  { key: 'travel', label: 'سفر أو تنقّل طويل' },
  { key: 'family', label: 'ظرف عائلي طارئ' },
  { key: 'emergency', label: 'ظرف قاهر خارج عن الإرادة' },
];

export function getMonthForDay(dayNumber: number): 1 | 2 | 3 {
  if (dayNumber <= 30) return 1;
  if (dayNumber <= 60) return 2;
  return 3;
}

export function getMonthlyShieldUsage(
  excusedDays: ExcusedDaysMap,
  month: 1 | 2 | 3
): { used: number; remaining: number; max: number } {
  const start = (month - 1) * 30 + 1;
  const end = month * 30;
  let used = 0;
  for (let d = start; d <= end; d++) {
    if (excusedDays[`day_${d}`]) used++;
  }
  return {
    used,
    remaining: Math.max(0, MAX_SHIELDS_PER_MONTH - used),
    max: MAX_SHIELDS_PER_MONTH,
  };
}

export function getExcuseReasonLabel(key: ExcuseReasonKey): string {
  return EXCUSE_REASONS.find((r) => r.key === key)?.label ?? 'يوم عذر مبرر';
}

export interface RecoveryPlan {
  needed: boolean;
  trigger: 'missed_yesterday' | 'excused_yesterday' | null;
  headline: string;
  subtitle: string;
  anchorHabits: HabitItem[];
}

const ANCHOR_PRIORITY: string[] = [
  'noSmartphone',
  'breakfastBeforeCoffee',
  'prayersAdhkar',
  'eyeRest4515',
  'walkingExercise',
];

export function buildSmartRecoveryPlan(params: {
  selectedDay: number;
  dailyLogs: Record<string, DailyLog>;
  excusedDays: ExcusedDaysMap;
  habits: HabitItem[];
  isHabitCompleted: (habit: HabitItem, log: DailyLog) => boolean;
  currentLog: DailyLog;
}): RecoveryPlan {
  const { selectedDay, dailyLogs, excusedDays, habits, isHabitCompleted, currentLog } = params;
  if (selectedDay <= 1 || habits.length === 0) {
    return {
      needed: false,
      trigger: null,
      headline: '',
      subtitle: '',
      anchorHabits: [],
    };
  }

  const prevKey = `day_${selectedDay - 1}`;
  const prevLog = dailyLogs[prevKey];
  const prevExcused = Boolean(excusedDays[prevKey]);
  const threshold = Math.max(1, Math.ceil(habits.length * 0.5));
  const prevDone = prevLog ? habits.filter((h) => isHabitCompleted(h, prevLog)).length : 0;

  // Check if user already recovered today (>= 50% done today)
  const todayDone = habits.filter((h) => isHabitCompleted(h, currentLog)).length;
  const todayExcused = Boolean(excusedDays[`day_${selectedDay}`]);

  if (todayExcused || todayDone >= threshold) {
    return {
      needed: false,
      trigger: null,
      headline: '',
      subtitle: '',
      anchorHabits: [],
    };
  }

  // Only show recovery plan if user has at least 1 active day earlier (so Day 2 of a brand new challenge doesn't nag)
  const hasAnyPriorActivity = Object.values(dailyLogs).some((l) => l.dayNumber < selectedDay && l.dayNumber >= 1);
  if (!hasAnyPriorActivity && !prevExcused) {
    return {
      needed: false,
      trigger: null,
      headline: '',
      subtitle: '',
      anchorHabits: [],
    };
  }

  let trigger: 'missed_yesterday' | 'excused_yesterday' | null = null;
  if (prevExcused) {
    trigger = 'excused_yesterday';
  } else if (prevDone < threshold) {
    trigger = 'missed_yesterday';
  }

  if (!trigger) {
    return {
      needed: false,
      trigger: null,
      headline: '',
      subtitle: '',
      anchorHabits: [],
    };
  }

  // Pick 3 highest-leverage anchor habits for a low-friction bounce-back
  const sorted = [...habits].sort((a, b) => {
    const ia = a.builtInKey ? ANCHOR_PRIORITY.indexOf(a.builtInKey) : 99;
    const ib = b.builtInKey ? ANCHOR_PRIORITY.indexOf(b.builtInKey) : 99;
    const ra = ia === -1 ? 50 : ia;
    const rb = ib === -1 ? 50 : ib;
    return ra - rb;
  });

  const anchorHabits = sorted.slice(0, 3);

  return {
    needed: true,
    trigger,
    headline:
      trigger === 'excused_yesterday'
        ? 'عودة هادئة بعد يوم العذر — خطة التعافي السريع'
        : 'لا تدع التعثر يمتد ليومين — خطة العودة السريعة',
    subtitle:
      trigger === 'excused_yesterday'
        ? 'درع السلسلة حمى تقدمك بالأمس. ابدأ اليوم بهذه العادات الثلاث الأساسية فقط لاستعادة الإيقاع بثبات.'
        : 'قاعدة الـ 90 يوماً الذهبية: التعثر يوم وارد، لكن لا تفوّت يومين متتاليين. أنجز هذه العادات الثلاث لتعود للمسار فوراً.',
    anchorHabits,
  };
}
