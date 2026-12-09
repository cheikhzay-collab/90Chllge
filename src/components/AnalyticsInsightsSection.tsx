import React, { useMemo, useState } from 'react';
import { Award, BarChart3, CalendarDays, Shield, TrendingDown, TrendingUp } from 'lucide-react';
import { computeChallengeAnalytics } from '../lib/analytics';
import { ExcusedDaysMap } from '../lib/streakShield';
import {
  ChallengeKPIs,
  DailyLog,
  HabitItem,
  UserChallengeProfile,
} from '../types/challenge';
import { AchievementCardModal } from './AchievementCardModal';
import { HabitIconBadge } from './HabitIcon';

interface AnalyticsInsightsSectionProps {
  profile: UserChallengeProfile;
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  kpis: ChallengeKPIs;
  excusedDays: ExcusedDaysMap;
  onOpenCertificate: () => void;
}

export const AnalyticsInsightsSection: React.FC<AnalyticsInsightsSectionProps> = ({
  profile,
  dailyLogs,
  habits,
  kpis,
  excusedDays,
  onOpenCertificate,
}) => {
  const [cardModalOpen, setCardModalOpen] = useState(false);

  const analytics = useMemo(
    () =>
      computeChallengeAnalytics({
        dailyLogs,
        habits,
        startDate: profile.startDate,
      }),
    [dailyLogs, habits, profile.startDate]
  );

  const excusedCount = Object.keys(excusedDays).length;
  const momentumDiff = analytics.recent7AvgPct - analytics.previous7AvgPct;

  return (
    <div className="space-y-6">
      {/* Header + Achievement Card Trigger */}
      <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#0F6B52] dark:text-[#34D399]" />
            <h2 className="text-base sm:text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              تحليل نقاط القوة والتعثر
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6]">
            إحصائيات حقيقية مبنية على {analytics.totalActiveDays} يوم مسجّل · دروع مستخدمة: {excusedCount}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCertificate}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-2xl border border-[#D4AF37]/80 bg-gradient-to-l from-[#FDF6E1] to-[#F7E5AE] dark:from-[#261F0E] dark:to-[#1C160A] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#8A6414] dark:text-[#F5DC8B] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
          >
            <Award className="w-4 h-4 shrink-0" />
            <span>شهادة إكمال التحدي (A4)</span>
          </button>

          <button
            type="button"
            onClick={() => setCardModalOpen(true)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-2xl bg-[#0F6B52] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#0C5742] transition-colors whitespace-nowrap shrink-0"
          >
            <Award className="w-4 h-4 shrink-0" />
            <span>بطاقة الإنجاز للمشاركة</span>
          </button>
        </div>
      </div>

      {analytics.totalActiveDays === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
            ابدأ بتسجيل يومك الأول لتظهر التحليلات التفصيلية
          </p>
          <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
            بمجرد تعليم عاداتك في صفحة «اليوم»، سيحلل التطبيق أقوى عاداتك وأكثر أيام الأسبوع التزاماً تلقائياً.
          </p>
        </div>
      ) : (
        <>
          {/* Top Insights Row: Strongest Habit, Needs Focus Habit, 7-Day Momentum */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Strongest Habit */}
            <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#C3E3D6] dark:border-[#224A3C] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0F6B52] dark:text-[#34D399]">
                <span>أقوى عادة لديك</span>
                <TrendingUp className="w-4 h-4" />
              </div>
              {analytics.strongestHabit ? (
                <div className="flex items-center gap-3">
                  <HabitIconBadge habit={analytics.strongestHabit.habit} checked size="lg" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE] truncate">
                      {analytics.strongestHabit.habit.title}
                    </p>
                    <p className="text-xs text-[#4E5D55] dark:text-[#9EB0A6] font-mono tabular-nums mt-0.5">
                      {analytics.strongestHabit.ratePct}% ({analytics.strongestHabit.completedDays}/
                      {analytics.strongestHabit.totalActiveDays} يوم)
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#6C7A72]">لا توجد بيانات كافية بعد.</p>
              )}
            </div>

            {/* Needs Focus Habit */}
            <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#EAD8B1] dark:border-[#4A3B1C] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                <span>أكثر عادة تحتاج تركيزاً</span>
                <TrendingDown className="w-4 h-4" />
              </div>
              {analytics.weakestHabit ? (
                <div className="flex items-center gap-3">
                  <HabitIconBadge habit={analytics.weakestHabit.habit} size="lg" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE] truncate">
                      {analytics.weakestHabit.habit.title}
                    </p>
                    <p className="text-xs text-[#4E5D55] dark:text-[#9EB0A6] font-mono tabular-nums mt-0.5">
                      {analytics.weakestHabit.ratePct}% ({analytics.weakestHabit.completedDays}/
                      {analytics.weakestHabit.totalActiveDays} يوم)
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#6C7A72]">أكمل أياماً إضافية للمقارنة.</p>
              )}
            </div>

            {/* 7-Day Momentum & Best Weekday */}
            <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                <span>إيقاع آخر 7 أيام</span>
                <Shield className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399]" />
              </div>
              <div className="space-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                    {analytics.recent7AvgPct}%
                  </span>
                  {analytics.previous7AvgPct > 0 && (
                    <span
                      className={`text-xs font-semibold font-mono tabular-nums ${
                        momentumDiff >= 0
                          ? 'text-[#0F6B52] dark:text-[#34D399]'
                          : 'text-[#C2410C] dark:text-[#FB923C]'
                      }`}
                    >
                      {momentumDiff >= 0 ? `+${momentumDiff}%` : `${momentumDiff}%`} عن الأسبوع السابق
                    </span>
                  )}
                </div>
                {analytics.bestWeekday && (
                  <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                    أفضل يوم التزاماً: <strong className="text-[#16201B] dark:text-[#EDF2EE]">{analytics.bestWeekday.label}</strong> ({analytics.bestWeekday.avgPct}%)
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 2-Column Split: Per-Habit Ranking + Weekday Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Habit Adherence Breakdown */}
            <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                  نسبة الالتزام لكل عادة
                </h3>
                <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  مرتّبة من الأقوى للأضعف
                </span>
              </div>

              <div className="space-y-3.5">
                {analytics.habitStats.map((row) => {
                  const barColor =
                    row.ratePct >= 75
                      ? 'bg-[#0F6B52] dark:bg-[#2EB88A]'
                      : row.ratePct >= 50
                        ? 'bg-[#D97706] dark:bg-[#F59E0B]'
                        : 'bg-[#DC2626] dark:bg-[#F87171]';
                  return (
                    <div key={row.habit.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <HabitIconBadge habit={row.habit} size="xs" />
                          <span className="font-semibold text-[#16201B] dark:text-[#EDF2EE] truncate">
                            {row.habit.title}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-xs text-[#4E5D55] dark:text-[#9EB0A6] shrink-0">
                          <strong className="text-[#16201B] dark:text-[#EDF2EE]">
                            {row.ratePct}%
                          </strong>{' '}
                          ({row.completedDays}/{row.totalActiveDays})
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#EEF1EC] dark:bg-[#23302B] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                          style={{ width: `${Math.max(4, row.ratePct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Weekday Consistency Chart */}
            <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399]" />
                  <h3 className="text-sm sm:text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                    أداء أيام الأسبوع
                  </h3>
                </div>
                {analytics.weakestWeekday && (
                  <span className="text-[11px] text-[#B45309] dark:text-[#FBBF24]">
                    أضعف يوم: {analytics.weakestWeekday.label}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
                {analytics.weekdayStats.map((w) => {
                  const hasSamples = w.sampleCount > 0;
                  const barHeight = hasSamples ? Math.max(12, w.avgPct) : 6;
                  const isBest = analytics.bestWeekday?.dayIndex === w.dayIndex;
                  return (
                    <div
                      key={w.dayIndex}
                      className="flex flex-col items-center justify-end gap-1.5 h-full"
                      title={`${w.label}: ${w.avgPct}% (${w.sampleCount} يوم)`}
                    >
                      <span className="text-[10px] font-mono tabular-nums text-[#6C7A72] dark:text-[#8CA095]">
                        {hasSamples ? `${w.avgPct}%` : '—'}
                      </span>
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          className={`w-full max-w-[30px] rounded-t-xl transition-all duration-300 ${
                            !hasSamples
                              ? 'bg-[#EEF1EC] dark:bg-[#23302B]'
                              : isBest
                                ? 'bg-[#0F6B52] dark:bg-[#2EB88A]'
                                : w.avgPct >= 65
                                  ? 'bg-[#5BB396] dark:bg-[#1E7A5D]'
                                  : 'bg-[#D97706]/80 dark:bg-[#F59E0B]/80'
                          }`}
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                        {w.shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] leading-relaxed border-t border-[#EEF1EC] dark:border-[#23302B] pt-3">
                معرفة اليوم الذي يقل فيه التزامك تساعدك على تفعيل خطة حماية مسبقة (تقليل المشتتات أو تجهيز جدول أخف فيه).
              </p>
            </section>
          </div>
        </>
      )}

      <AchievementCardModal
        open={cardModalOpen}
        profile={profile}
        kpis={kpis}
        strongestHabitTitle={analytics.strongestHabit?.habit.title ?? null}
        onClose={() => setCardModalOpen(false)}
      />
    </div>
  );
};
