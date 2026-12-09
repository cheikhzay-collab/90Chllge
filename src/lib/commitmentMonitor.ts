import { isHabitCompletedInLog } from '../hooks/useChallengeStore';
import {
  ChallengeKPIs,
  DailyLog,
  HabitItem,
  UserChallengeProfile,
} from '../types/challenge';

export type MonitorLevel = 'excellent' | 'good' | 'fair' | 'warning' | 'critical';

export interface CommitmentAssessment {
  level: MonitorLevel;
  todayHabitsDone: number;
  todayHabitsTotal: number;
  todayHabitsPct: number;
  todayCompositeScore: number; // 0..100 weighted across habits, deep work, prayers & eye-rest
  programCommitmentPct: number; // 0..100 overall challenge rate
  deepWorkRatioPct: number;
  trend: 'up' | 'steady' | 'down';
  verdictTitle: string;
  verdictBadge: string;
  coachMessage: string;
  actionTip: string;
  remainingHabits: HabitItem[];
}

export function evaluateCommitmentMonitor(params: {
  selectedDay: number;
  currentLog: DailyLog;
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  profile: UserChallengeProfile;
  kpis: ChallengeKPIs;
  isViewingToday: boolean;
  currentHour?: number;
}): CommitmentAssessment {
  const {
    selectedDay,
    currentLog,
    dailyLogs,
    habits,
    profile,
    kpis,
    isViewingToday,
    currentHour = new Date().getHours(),
  } = params;

  const totalHabits = habits.length;
  const remainingHabits = habits.filter((h) => !isHabitCompletedInLog(h, currentLog));
  const todayHabitsDone = totalHabits - remainingHabits.length;
  const todayHabitsPct =
    totalHabits > 0 ? Math.round((todayHabitsDone / totalHabits) * 100) : 0;

  const deepWorkTarget = Math.max(1, profile.dailyDeepWorkTargetHours || 4);
  const deepWorkRatio = Math.min(1, currentLog.deepWorkHours / deepWorkTarget);
  const deepWorkRatioPct = Math.round(deepWorkRatio * 100);

  const prayersRatio = Math.min(
    1,
    (Array.isArray(currentLog.completedPrayers) ? currentLog.completedPrayers.length : 0) / 7
  );
  const eyeSessionsRatio = Math.min(1, (currentLog.eyeRestSessions || 0) / 4);
  const depthRatio = prayersRatio * 0.5 + eyeSessionsRatio * 0.5;

  // Composite score: 75% daily habits + 15% deep work target + 10% spiritual & 45/15 depth.
  // If all daily habits are 100% checked, guarantee at least 90% so user feels rewarded immediately.
  const rawComposite = Math.round(
    (todayHabitsPct / 100) * 75 + deepWorkRatio * 15 + depthRatio * 10
  );
  const todayCompositeScore =
    totalHabits > 0 && todayHabitsDone === totalHabits
      ? Math.max(90, rawComposite)
      : Math.min(100, Math.max(0, rawComposite));

  // Program-wide commitment rate (falls back smoothly to today's habits % on Day 1)
  const programCommitmentPct =
    kpis.elapsedDays > 0 ? Math.round(kpis.commitmentRate) : todayHabitsPct;

  // Trend compared to previous day
  let trend: 'up' | 'steady' | 'down' = 'steady';
  if (selectedDay > 1 && totalHabits > 0) {
    const prevLog = dailyLogs[`day_${selectedDay - 1}`];
    if (prevLog) {
      const prevDone = habits.filter((h) => isHabitCompletedInLog(h, prevLog)).length;
      const prevPct = Math.round((prevDone / totalHabits) * 100);
      if (todayHabitsPct >= prevPct + 10) trend = 'up';
      else if (todayHabitsPct <= prevPct - 15 && (!isViewingToday || currentHour >= 16)) {
        trend = 'down';
      }
    }
  }

  // Determine calibrated verdict tier
  let level: MonitorLevel;
  let verdictTitle: string;
  let verdictBadge: string;
  let coachMessage: string;
  let actionTip: string;

  const nextHabit = remainingHabits[0];

  if (todayCompositeScore >= 90) {
    level = 'excellent';
    verdictTitle = 'التزامك ممتاز — أداء استثنائي';
    verdictBadge = 'أنت ممتاز';
    coachMessage =
      'انضباطك اليوم مثالي ويصنع فارقاً حقيقياً في صفاء ذهنك وصحة عينيك. استمر على هذا الإيقاع القوي.';
    actionTip =
      remainingHabits.length > 0 && nextHabit
        ? `تبقّت خطوة واحدة صغيرة لإغلاق اليوم بالكامل: ${nextHabit.title}.`
        : currentLog.deepWorkHours < deepWorkTarget
          ? `أكملت العادات بالكامل! يمكنك تعزيز رصيد العمل العميق (${currentLog.deepWorkHours}/${deepWorkTarget} س).`
          : 'اكتمل التزامك بالكامل — سجّل خلاصة يومك واختم ليلتك براحة بال.';
  } else if (todayCompositeScore >= 75) {
    level = 'good';
    verdictTitle = 'أنت جيد جداً — على المسار الصحيح';
    verdictBadge = 'أنت جيد';
    coachMessage = `أنجزت ${todayHabitsDone} من ${totalHabits} عادات اليوم بنسبة التزام واضحة. دفعة أخيرة وتصل للعلامة الكاملة.`;
    actionTip = nextHabit
      ? `العادة التالية لإتمام يومك: ${nextHabit.title}.`
      : 'ثبّت إنجازك بجلسة عمل عميق 45/15 أو بتدوين ملاحظة المساء.';
  } else if (todayCompositeScore >= 50) {
    level = 'fair';
    verdictTitle = 'التزام متوسط — يحتاج دفعة الآن';
    verdictBadge = 'واصل الالتزام';
    coachMessage = `قطعت نصف الطريق (${todayHabitsDone}/${totalHabits} عادات)، لكن لا تترك اليوم ينتهي بنصف إنجاز. استدرك ما تبقّى قبل العشاء.`;
    actionTip = nextHabit
      ? `ابدأ فوراً بـ: ${nextHabit.title} لرفع نسبتك فوق 75%.`
      : 'أضف جلسة تركيز 45/15 لترفع معدل انضباطك اليومي.';
  } else if (todayCompositeScore >= 20) {
    level = 'warning';
    verdictTitle = 'تنبيه للالتزام — تراجع يحتاج تداركاً';
    verdictBadge = 'تنبيه التزام';
    coachMessage = `المراقب الرقمي يرصد انخفاضاً في التزامك (${todayHabitsDone} من ${totalHabits} عادات فقط). لا تسمح لعادة الهاتف والتسويف بالعودة.`;
    actionTip = nextHabit
      ? `أنقذ يومك الآن بقاعدة الـ 5 دقائق وابدأ بـ: ${nextHabit.title}.`
      : 'سجّل ما التزمت به اليوم في المحاسبة المسائية.';
  } else {
    level = 'critical';
    if (isViewingToday && currentHour < 12) {
      verdictTitle = 'بداية اليوم — افتح يومك بالانضباط';
      verdictBadge = 'ابدأ الآن';
      coachMessage =
        'يوم جديد وفرصة نظيفة! التزم بأول عادتين هذا الصباح (الماء والفطور قبل القهوة، وإبعاد الهاتف) لتضمن يوماً ناجحاً.';
      actionTip = nextHabit
        ? `خطوتك الأولى الآن: ${nextHabit.title}.`
        : 'حدّد أول عادة تبدأ بها صباحك الآن.';
    } else if (isViewingToday && currentHour >= 20) {
      verdictTitle = 'إنذار المحاسبة المسائية — لم تُسجّل التزامك بعد';
      verdictBadge = 'محاسبة عاجلة';
      coachMessage =
        'دخل وقت المساء بعد العشاء ولم تملأ عادات اليوم بعد! افتح المحاسبة الآن وحدّد كل عادة التزمت بها بصدق.';
      actionTip = 'اضغط «محاسبة المساء» لتسجيل العادات التي التزمت بها قبل النوم.';
    } else {
      verdictTitle = 'تنبيه مبكر — نسبة الالتزام منخفضة جداً';
      verdictBadge = 'انتبه للالتزام';
      coachMessage =
        'لم تُسجّل التزامك في هذا اليوم بعد. التهاون ليوم واحد يفتح باب الانتكاسة — استدرك فوراً بعادة واحدة على الأقل.';
      actionTip = nextHabit
        ? `ابدأ فوراً بـ: ${nextHabit.title} لكسر حاجز الجمود.`
        : 'افتح المحاسبة وحدّد ما أنجزته.';
    }
  }

  return {
    level,
    todayHabitsDone,
    todayHabitsTotal: totalHabits,
    todayHabitsPct,
    todayCompositeScore,
    programCommitmentPct,
    deepWorkRatioPct,
    trend,
    verdictTitle,
    verdictBadge,
    coachMessage,
    actionTip,
    remainingHabits,
  };
}

/**
 * Sends a local browser / PWA notification using the active Service Worker when
 * available (required on Android Chrome PWAs), with fallback to `new Notification`.
 */
export async function sendAppNotification(
  title: string,
  body: string,
  tag?: string
): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: tag ?? 'challenge-90-monitor',
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fall through to window Notification
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
