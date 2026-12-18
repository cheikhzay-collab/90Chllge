export type TaskCadence = 'daily' | 'weekly';

export type TaskDelayStatus = 'done' | 'safe' | 'warning' | 'urgent' | 'overdue';

export interface SmartTaskMeta {
  cadence: TaskCadence;
  createdAtMs: number;
  lastCompletedAtMs: number | null;
  previousCompletedAtMs: number | null;
  completedCount: number;
}

export interface TaskUrgencyEvaluation {
  status: TaskDelayStatus;
  isDoneForCurrentCycle: boolean;
  /** Progress bar fill percentage (0 - 100) */
  barPct: number;
  /** Higher score floats higher in smart priority sorting */
  priorityScore: number;
  /** Short semantic status text in Arabic (never rely on color alone) */
  statusLabel: string;
  /** Exact remaining time or overdue duration in Arabic */
  timeLabel: string;
  /** Overdue days (daily) or weeks (weekly), 0 if not overdue */
  overdueUnits: number;
  /** CSS classes for the delay progress bar fill */
  barFillClass: string;
  /** CSS classes for the status text */
  statusTextClass: string;
  /** Subtle surface/border tint for the task card */
  cardSurfaceClass: string;
}

const STORAGE_KEY = 'challenge_90_smart_tasks_meta_v1';
export const SMART_TASKS_UPDATED_EVENT = 'challenge90:smart-tasks-updated';
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export function startOfLocalDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Arabic calendar week starts on Saturday (day 6 in JS Date.getDay()).
 */
export function startOfLocalArabicWeek(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  const daysSinceSaturday = (d.getDay() + 1) % 7;
  d.setDate(d.getDate() - daysSinceSaturday);
  return d.getTime();
}

function diffLocalDays(laterDayStartMs: number, earlierDayStartMs: number): number {
  return Math.round((laterDayStartMs - earlierDayStartMs) / DAY_MS);
}

function formatRemainingHoursMinutes(remainingMs: number): string {
  const totalMinutes = Math.max(1, Math.floor(remainingMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    if (days === 1) return 'تبقّى يوم واحد';
    if (days === 2) return 'تبقّى يومان';
    return `تبقّى ${days} أيام`;
  }
  if (hours === 0) {
    return `تبقّى ${mins} د`;
  }
  if (mins === 0) {
    return `تبقّى ${hours} س`;
  }
  return `تبقّى ${hours} س ${mins} د`;
}

function formatOverdueDaysArabic(days: number): string {
  if (days <= 1) return 'متأخرة بيوم واحد';
  if (days === 2) return 'متأخرة بيومين';
  if (days <= 10) return `متأخرة بـ ${days} أيام`;
  return `متأخرة بـ ${days} يوماً`;
}

function formatOverdueWeeksArabic(weeks: number): string {
  if (weeks <= 1) return 'متأخرة بأسبوع';
  if (weeks === 2) return 'متأخرة بأسبوعين';
  if (weeks <= 10) return `متأخرة بـ ${weeks} أسابيع`;
  return `متأخرة بـ ${weeks} أسبوعاً`;
}

export function sanitizeSmartTasksMetaMap(raw: unknown): Record<string, SmartTaskMeta> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Record<string, SmartTaskMeta> = {};
  for (const [id, item] of Object.entries(raw as Record<string, Partial<SmartTaskMeta>>)) {
    if (!id || !item || typeof item !== 'object') continue;
    clean[id] = {
      cadence: item.cadence === 'weekly' ? 'weekly' : 'daily',
      createdAtMs:
        typeof item.createdAtMs === 'number' && Number.isFinite(item.createdAtMs)
          ? item.createdAtMs
          : startOfLocalDay(Date.now()),
      lastCompletedAtMs:
        typeof item.lastCompletedAtMs === 'number' && Number.isFinite(item.lastCompletedAtMs)
          ? item.lastCompletedAtMs
          : null,
      previousCompletedAtMs:
        typeof item.previousCompletedAtMs === 'number' &&
        Number.isFinite(item.previousCompletedAtMs)
          ? item.previousCompletedAtMs
          : null,
      completedCount:
        typeof item.completedCount === 'number' && Number.isFinite(item.completedCount)
          ? Math.max(0, Math.floor(item.completedCount))
          : 0,
    };
  }
  return clean;
}

export function loadSmartTasksMeta(): Record<string, SmartTaskMeta> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return sanitizeSmartTasksMetaMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveSmartTasksMeta(map: Record<string, SmartTaskMeta>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SMART_TASKS_UPDATED_EVENT));
  }
}

export function createDefaultTaskMeta(
  cadence: TaskCadence,
  alreadyCompleted = false,
  nowMs = Date.now()
): SmartTaskMeta {
  return {
    cadence,
    createdAtMs: startOfLocalDay(nowMs),
    lastCompletedAtMs: alreadyCompleted ? nowMs : null,
    previousCompletedAtMs: null,
    completedCount: alreadyCompleted ? 1 : 0,
  };
}

export function markSmartTaskCompleted(
  taskId: string,
  fallbackCadence: TaskCadence = 'daily'
): void {
  const now = Date.now();
  const map = loadSmartTasksMeta();
  const current = map[taskId] ?? createDefaultTaskMeta(fallbackCadence, false, now);
  const urgency = evaluateTaskUrgency(current, now);
  if (urgency.isDoneForCurrentCycle) return;
  map[taskId] = {
    ...current,
    previousCompletedAtMs: current.lastCompletedAtMs,
    lastCompletedAtMs: now,
    completedCount: current.completedCount + 1,
  };
  saveSmartTasksMeta(map);
}

export interface OverdueTasksSummary {
  overdueCount: number;
  urgentCount: number;
  pendingCount: number;
  firstOverdueTitle: string | null;
}

export function computeOverdueTasksSummary(
  files: { id: string; title: string; category: string; status: string }[],
  metaMap: Record<string, SmartTaskMeta>,
  nowMs = Date.now()
): OverdueTasksSummary {
  let overdueCount = 0;
  let urgentCount = 0;
  let pendingCount = 0;
  let topOverdueScore = -1;
  let firstOverdueTitle: string | null = null;

  for (const file of files) {
    const inferred: TaskCadence =
      file.category && file.category.includes('أسبوع') ? 'weekly' : 'daily';
    const meta =
      metaMap[file.id] ?? createDefaultTaskMeta(inferred, file.status === 'completed', nowMs);
    const urgency = evaluateTaskUrgency(meta, nowMs);
    if (!urgency.isDoneForCurrentCycle) {
      pendingCount += 1;
      if (urgency.status === 'overdue') {
        overdueCount += 1;
        if (urgency.priorityScore > topOverdueScore) {
          topOverdueScore = urgency.priorityScore;
          firstOverdueTitle = file.title;
        }
      } else if (urgency.status === 'urgent') {
        urgentCount += 1;
      }
    }
  }

  return { overdueCount, urgentCount, pendingCount, firstOverdueTitle };
}

export function evaluateTaskUrgency(
  meta: SmartTaskMeta,
  nowMs: number
): TaskUrgencyEvaluation {
  if (meta.cadence === 'daily') {
    const todayStart = startOfLocalDay(nowMs);
    const tomorrowStart = todayStart + DAY_MS;

    // 1. Already completed today
    if (meta.lastCompletedAtMs !== null && meta.lastCompletedAtMs >= todayStart) {
      return {
        status: 'done',
        isDoneForCurrentCycle: true,
        barPct: 100,
        priorityScore: 0,
        statusLabel: 'منجزة اليوم',
        timeLabel: 'تتجدد غداً',
        overdueUnits: 0,
        barFillClass: 'bg-[#0F6B52] dark:bg-[#2EB88A]',
        statusTextClass: 'text-[#0F6B52] dark:text-[#2EB88A]',
        cardSurfaceClass:
          'bg-[#FAFBFA] dark:bg-[#131A17] border-[#E4E7E2] dark:border-[#23302B]',
      };
    }

    // 2. Check if overdue from previous day(s)
    const dueDayStart =
      meta.lastCompletedAtMs !== null
        ? startOfLocalDay(meta.lastCompletedAtMs) + DAY_MS
        : startOfLocalDay(meta.createdAtMs);
    const overdueDays = diffLocalDays(todayStart, dueDayStart);

    if (overdueDays >= 1) {
      return {
        status: 'overdue',
        isDoneForCurrentCycle: false,
        barPct: 100,
        priorityScore: 1000 + overdueDays * 25,
        statusLabel: formatOverdueDaysArabic(overdueDays),
        timeLabel: 'تجاوزت الموعد',
        overdueUnits: overdueDays,
        barFillClass: 'bg-gradient-to-l from-[#B91C1C] to-[#EF4444]',
        statusTextClass: 'text-[#C81E1E] dark:text-[#F87171]',
        cardSurfaceClass:
          'bg-[#FFF9F9] dark:bg-[#211516] border-[#F3C6C6] dark:border-[#52272A]',
      };
    }

    // 3. Due today — smart waking-day curve (06:00 -> 24:00)
    const activeDayStart = todayStart + 6 * 60 * 60 * 1000;
    const rawRatio =
      nowMs <= activeDayStart
        ? 0.08
        : (nowMs - activeDayStart) / Math.max(1, tomorrowStart - activeDayStart);
    const ratio = Math.min(0.99, Math.max(0.08, rawRatio));
    const barPct = Math.round(ratio * 100);
    const remainingMs = Math.max(0, tomorrowStart - nowMs);
    const timeLabel = formatRemainingHoursMinutes(remainingMs);

    if (ratio >= 0.78) {
      return {
        status: 'urgent',
        isDoneForCurrentCycle: false,
        barPct,
        priorityScore: 700 + barPct,
        statusLabel: 'عاجلة قبل نهاية اليوم',
        timeLabel,
        overdueUnits: 0,
        barFillClass: 'bg-gradient-to-l from-[#C2410C] to-[#F97316]',
        statusTextClass: 'text-[#C2410C] dark:text-[#FB923C]',
        cardSurfaceClass:
          'bg-white dark:bg-[#161E1B] border-[#F4CFAF] dark:border-[#4D301D]',
      };
    }

    if (ratio >= 0.48) {
      return {
        status: 'warning',
        isDoneForCurrentCycle: false,
        barPct,
        priorityScore: 450 + barPct,
        statusLabel: 'اقترب الموعد',
        timeLabel,
        overdueUnits: 0,
        barFillClass: 'bg-gradient-to-l from-[#B45309] to-[#F59E0B]',
        statusTextClass: 'text-[#B45309] dark:text-[#FBBF24]',
        cardSurfaceClass:
          'bg-white dark:bg-[#161E1B] border-[#E4E7E2] dark:border-[#25312C]',
      };
    }

    return {
      status: 'safe',
      isDoneForCurrentCycle: false,
      barPct,
      priorityScore: 200 + barPct,
      statusLabel: 'في الوقت',
      timeLabel,
      overdueUnits: 0,
      barFillClass: 'bg-gradient-to-l from-[#0F6B52] to-[#10B981]',
      statusTextClass: 'text-[#0F6B52] dark:text-[#34D399]',
      cardSurfaceClass:
        'bg-white dark:bg-[#161E1B] border-[#E4E7E2] dark:border-[#25312C]',
    };
  }

  // Weekly cadence ('weekly')
  const weekStart = startOfLocalArabicWeek(nowMs);
  const nextWeekStart = weekStart + WEEK_MS;

  // 1. Already completed this week
  if (meta.lastCompletedAtMs !== null && meta.lastCompletedAtMs >= weekStart) {
    return {
      status: 'done',
      isDoneForCurrentCycle: true,
      barPct: 100,
      priorityScore: 0,
      statusLabel: 'منجزة هذا الأسبوع',
      timeLabel: 'تتجدد السبت القادم',
      overdueUnits: 0,
      barFillClass: 'bg-[#0F6B52] dark:bg-[#2EB88A]',
      statusTextClass: 'text-[#0F6B52] dark:text-[#2EB88A]',
      cardSurfaceClass:
        'bg-[#FAFBFA] dark:bg-[#131A17] border-[#E4E7E2] dark:border-[#23302B]',
    };
  }

  // 2. Check if overdue from previous week(s)
  const dueWeekStart =
    meta.lastCompletedAtMs !== null
      ? startOfLocalArabicWeek(meta.lastCompletedAtMs) + WEEK_MS
      : startOfLocalArabicWeek(meta.createdAtMs);
  const overdueWeeks = Math.round((weekStart - dueWeekStart) / WEEK_MS);

  if (overdueWeeks >= 1) {
    return {
      status: 'overdue',
      isDoneForCurrentCycle: false,
      barPct: 100,
      priorityScore: 950 + overdueWeeks * 35,
      statusLabel: formatOverdueWeeksArabic(overdueWeeks),
      timeLabel: 'تجاوزت أسبوعها',
      overdueUnits: overdueWeeks,
      barFillClass: 'bg-gradient-to-l from-[#B91C1C] to-[#EF4444]',
      statusTextClass: 'text-[#C81E1E] dark:text-[#F87171]',
      cardSurfaceClass:
        'bg-[#FFF9F9] dark:bg-[#211516] border-[#F3C6C6] dark:border-[#52272A]',
    };
  }

  // 3. Due this week (Saturday 00:00 -> next Saturday 00:00)
  const rawRatio = (nowMs - weekStart) / WEEK_MS;
  const ratio = Math.min(0.99, Math.max(0.08, rawRatio));
  const barPct = Math.round(ratio * 100);
  const remainingMs = Math.max(0, nextWeekStart - nowMs);
  const timeLabel = formatRemainingHoursMinutes(remainingMs);

  if (ratio >= 0.78) {
    return {
      status: 'urgent',
      isDoneForCurrentCycle: false,
      barPct,
      priorityScore: 650 + barPct,
      statusLabel: 'آخر مهلة بالأسبوع',
      timeLabel,
      overdueUnits: 0,
      barFillClass: 'bg-gradient-to-l from-[#C2410C] to-[#F97316]',
      statusTextClass: 'text-[#C2410C] dark:text-[#FB923C]',
      cardSurfaceClass:
        'bg-white dark:bg-[#161E1B] border-[#F4CFAF] dark:border-[#4D301D]',
    };
  }

  if (ratio >= 0.5) {
    return {
      status: 'warning',
      isDoneForCurrentCycle: false,
      barPct,
      priorityScore: 420 + barPct,
      statusLabel: 'منتصف الأسبوع',
      timeLabel,
      overdueUnits: 0,
      barFillClass: 'bg-gradient-to-l from-[#B45309] to-[#F59E0B]',
      statusTextClass: 'text-[#B45309] dark:text-[#FBBF24]',
      cardSurfaceClass:
        'bg-white dark:bg-[#161E1B] border-[#E4E7E2] dark:border-[#25312C]',
    };
  }

  return {
    status: 'safe',
    isDoneForCurrentCycle: false,
    barPct,
    priorityScore: 180 + barPct,
    statusLabel: 'في الوقت',
    timeLabel,
    overdueUnits: 0,
    barFillClass: 'bg-gradient-to-l from-[#0F6B52] to-[#10B981]',
    statusTextClass: 'text-[#0F6B52] dark:text-[#34D399]',
    cardSurfaceClass:
      'bg-white dark:bg-[#161E1B] border-[#E4E7E2] dark:border-[#25312C]',
  };
}
