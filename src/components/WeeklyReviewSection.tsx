import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Save } from 'lucide-react';
import { isHabitCompletedInLog, isLogActive } from '../hooks/useChallengeStore';
import {
  addDaysToIso,
  DailyLog,
  formatArabicShortDate,
  HabitItem,
  SCHEMA_LIMITS,
  WeeklyReview,
} from '../types/challenge';

interface WeeklyReviewSectionProps {
  selectedDay: number;
  startDate: string;
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  weeklyReviews: Record<string, WeeklyReview>;
  onSaveReview: (
    weekNumber: number,
    data: { biggestWin: string; mainObstacle: string; nextWeekAdjustment: string }
  ) => Promise<void>;
}

export const WeeklyReviewSection: React.FC<WeeklyReviewSectionProps> = ({
  selectedDay,
  startDate,
  dailyLogs,
  habits,
  weeklyReviews,
  onSaveReview,
}) => {
  const defaultWeek = Math.min(13, Math.max(1, Math.ceil(selectedDay / 7)));
  const [weekNumber, setWeekNumber] = useState<number>(defaultWeek);

  const reviewKey = `week_${weekNumber}`;
  const savedReview = weeklyReviews[reviewKey];

  const [biggestWin, setBiggestWin] = useState(savedReview?.biggestWin ?? '');
  const [mainObstacle, setMainObstacle] = useState(savedReview?.mainObstacle ?? '');
  const [nextWeekAdjustment, setNextWeekAdjustment] = useState(
    savedReview?.nextWeekAdjustment ?? ''
  );
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setBiggestWin(savedReview?.biggestWin ?? '');
    setMainObstacle(savedReview?.mainObstacle ?? '');
    setNextWeekAdjustment(savedReview?.nextWeekAdjustment ?? '');
    setSavedNotice(false);
  }, [weekNumber, savedReview]);

  const weekStats = useMemo(() => {
    const startDay = (weekNumber - 1) * 7 + 1;
    const endDay = Math.min(90, weekNumber * 7);
    const activeHabitCount = Math.max(1, habits.length);

    let activeDays = 0;
    let totalDeepWork = 0;
    let totalHizbs = 0;
    let totalChecks = 0;
    let bestDay = 0;
    let bestDayChecks = -1;

    for (let d = startDay; d <= endDay; d++) {
      const log = dailyLogs[`day_${d}`];
      if (!log || !isLogActive(log)) continue;
      activeDays++;
      totalDeepWork += log.deepWorkHours;
      totalHizbs += log.quranHizbCount ?? 0;
      const done = habits.filter((h) => isHabitCompletedInLog(h, log)).length;
      totalChecks += done;
      if (done > bestDayChecks) {
        bestDayChecks = done;
        bestDay = d;
      }
    }

    const commitmentPct =
      activeDays > 0
        ? Math.round((totalChecks / (activeDays * activeHabitCount)) * 100)
        : 0;

    return {
      startDay,
      endDay,
      activeDays,
      totalDeepWork: Math.round(totalDeepWork * 10) / 10,
      totalHizbs,
      commitmentPct,
      bestDay,
    };
  }, [weekNumber, dailyLogs, habits]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveReview(weekNumber, {
      biggestWin,
      mainObstacle,
      nextWeekAdjustment,
    });
    setSavedNotice(true);
  };

  return (
    <div className="space-y-6">
      {/* Week Selector */}
      <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              المراجعة الأسبوعية — الأسبوع {weekNumber} من 13
            </h2>
            <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
              الأيام {weekStats.startDay} إلى {weekStats.endDay} من التحدي ·{' '}
              <span className="font-mono">
                {formatArabicShortDate(addDaysToIso(startDate, weekStats.startDay - 1))} –{' '}
                {formatArabicShortDate(addDaysToIso(startDate, weekStats.endDay - 1))}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={weekNumber <= 1}
              onClick={() => setWeekNumber((w) => Math.max(1, w - 1))}
              aria-label="الأسبوع السابق"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4E7E2] dark:border-[#25312C] disabled:opacity-35"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="min-w-[84px] text-center text-sm font-bold font-mono tabular-nums">
              أسبوع {weekNumber}
            </span>
            <button
              type="button"
              disabled={weekNumber >= 13}
              onClick={() => setWeekNumber((w) => Math.min(13, w + 1))}
              aria-label="الأسبوع التالي"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4E7E2] dark:border-[#25312C] disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Auto-Computed Weekly Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#EEF1EC] dark:border-[#23302B]">
          <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-3.5 space-y-1">
            <span className="block text-xs text-[#6C7A72] dark:text-[#8CA095]">معدل التزام الأسبوع</span>
            <span className="block text-xl font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#2EB88A]">
              {weekStats.commitmentPct}%
            </span>
          </div>
          <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-3.5 space-y-1">
            <span className="block text-xs text-[#6C7A72] dark:text-[#8CA095]">ساعات العمل العميق</span>
            <span className="block text-xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
              {weekStats.totalDeepWork} س
            </span>
          </div>
          <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-3.5 space-y-1">
            <span className="block text-xs text-[#6C7A72] dark:text-[#8CA095]">أحزاب القرآن</span>
            <span className="block text-xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
              {weekStats.totalHizbs} حزباً
            </span>
          </div>
          <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-3.5 space-y-1">
            <span className="block text-xs text-[#6C7A72] dark:text-[#8CA095]">الأيام المسجّلة</span>
            <span className="block text-xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
              {weekStats.activeDays} / {weekStats.endDay - weekStats.startDay + 1}
            </span>
          </div>
        </div>
      </div>

      {/* 3 Guided Weekly Reflection Prompts */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 space-y-4"
      >
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE]">
            1. ما أبرز إنجاز أو تحسّن لاحظته هذا الأسبوع؟
          </label>
          <textarea
            rows={3}
            maxLength={SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH}
            value={biggestWin}
            onChange={(e) => {
              setBiggestWin(e.target.value);
              setSavedNotice(false);
            }}
            placeholder="مثال: تحسن واضح في راحة العين، إغلاق ملفين عالقين، التزام تام بالفطور قبل القهوة..."
            className="w-full rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-4 py-3 text-sm focus:outline-none focus:border-[#0F6B52] resize-none leading-relaxed"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE]">
            2. ما أكبر عائق أو لحظة ضعف واجهتك؟
          </label>
          <textarea
            rows={3}
            maxLength={SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH}
            value={mainObstacle}
            onChange={(e) => {
              setMainObstacle(e.target.value);
              setSavedNotice(false);
            }}
            placeholder="مثال: الجلوس المطوّل مساءً أو إغراء الهاتف بعد العشاء..."
            className="w-full rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-4 py-3 text-sm focus:outline-none focus:border-[#0F6B52] resize-none leading-relaxed"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE]">
            3. ما التعديل العملي الواحد الذي ستطبقه الأسبوع القادم؟
          </label>
          <textarea
            rows={3}
            maxLength={SCHEMA_LIMITS.WEEKLY_REVIEW_MAX_LENGTH}
            value={nextWeekAdjustment}
            onChange={(e) => {
              setNextWeekAdjustment(e.target.value);
              setSavedNotice(false);
            }}
            placeholder="مثال: ترك الهاتف في غرفة أخرى منذ الساعة 9 مساءً وتثبيت المشي بعد العصر..."
            className="w-full rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-4 py-3 text-sm focus:outline-none focus:border-[#0F6B52] resize-none leading-relaxed"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs font-medium text-[#0F6B52] dark:text-[#2EB88A] min-h-[1rem]">
            {savedNotice ? `تم حفظ مراجعة الأسبوع ${weekNumber}` : ''}
          </span>
          <button
            type="submit"
            className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-5 text-sm font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>حفظ المراجعة الأسبوعية</span>
          </button>
        </div>
      </form>
    </div>
  );
};
