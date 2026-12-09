import React, { useEffect, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Pencil, Plus, ShieldAlert } from 'lucide-react';
import {
  DIAGNOSTIC_PILLARS,
  IRON_RULES,
  ROADMAP_PHASES,
} from '../data/challengeBlueprint';
import { ExcusedDaysMap } from '../lib/streakShield';
import {
  ChallengeKPIs,
  DailyLog,
  HabitItem,
  UserChallengeProfile,
  WeeklyReview,
} from '../types/challenge';
import { AnalyticsInsightsSection } from './AnalyticsInsightsSection';
import { HabitEditorModal } from './HabitEditorModal';
import { HabitIconBadge } from './HabitIcon';
import { WeeklyReviewSection } from './WeeklyReviewSection';

export type PlanSubTab = 'analytics' | 'roadmap' | 'weekly' | 'diagnostic' | 'rules';

interface PlanViewProps {
  profile: UserChallengeProfile;
  habits: HabitItem[];
  selectedDay: number;
  dailyLogs: Record<string, DailyLog>;
  weeklyReviews: Record<string, WeeklyReview>;
  kpis: ChallengeKPIs;
  excusedDays: ExcusedDaysMap;
  preferredSubTab?: PlanSubTab;
  onUpdateStartDate: (newStartDate: string) => Promise<void>;
  onAddHabit: (title: string, application: string, icon?: string) => Promise<void>;
  onUpdateHabit: (
    habit: HabitItem,
    title: string,
    application: string,
    icon?: string
  ) => Promise<void>;
  onDeleteOrArchiveHabit: (habit: HabitItem) => Promise<void>;
  onSaveWeeklyReview: (
    weekNumber: number,
    data: { biggestWin: string; mainObstacle: string; nextWeekAdjustment: string }
  ) => Promise<void>;
  onOpenCertificate: () => void;
}

export const PlanView: React.FC<PlanViewProps> = ({
  profile,
  habits,
  selectedDay,
  dailyLogs,
  weeklyReviews,
  kpis,
  excusedDays,
  preferredSubTab,
  onUpdateStartDate,
  onAddHabit,
  onUpdateHabit,
  onDeleteOrArchiveHabit,
  onSaveWeeklyReview,
  onOpenCertificate,
}) => {
  const [subTab, setSubTab] = useState<PlanSubTab>(preferredSubTab ?? 'analytics');
  const [expandedPillarId, setExpandedPillarId] = useState<string>(DIAGNOSTIC_PILLARS[0].id);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [expandedHabits, setExpandedHabits] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (preferredSubTab) {
      setSubTab(preferredSubTab);
    }
  }, [preferredSubTab]);

  const toggleExpandHabit = (habitId: string) => {
    setExpandedHabits((prev) => ({ ...prev, [habitId]: !prev[habitId] }));
  };

  const handleSaveHabit = async (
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
            منظومة التحول الشاملة (90 يوماً)
          </h1>
          <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6]">
            التركيز العميق · استعادة صحة العين والجسد · إغلاق الملفات العالقة · الانضباط المالي
          </p>
        </div>

        {/* Challenge Start Date Setting */}
        <label className="inline-flex items-center gap-2.5 rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 py-2 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
          <Calendar className="w-4 h-4 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
          <span>تاريخ بداية التحدي:</span>
          <input
            type="date"
            value={profile.startDate}
            onChange={(e) => void onUpdateStartDate(e.target.value)}
            className="bg-transparent font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] focus:outline-none"
          />
        </label>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1.5 rounded-2xl bg-[#EEF1EC] dark:bg-[#161E1B]">
        <button
          type="button"
          onClick={() => setSubTab('analytics')}
          className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
            subTab === 'analytics'
              ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          التحليلات والإنجاز
        </button>
        <button
          type="button"
          onClick={() => setSubTab('roadmap')}
          className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
            subTab === 'roadmap'
              ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          خارطة الـ 3 أشهر
        </button>
        <button
          type="button"
          onClick={() => setSubTab('weekly')}
          className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
            subTab === 'weekly'
              ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          المراجعة الأسبوعية
        </button>
        <button
          type="button"
          onClick={() => setSubTab('diagnostic')}
          className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
            subTab === 'diagnostic'
              ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          التشخيص والحلول
        </button>
        <button
          type="button"
          onClick={() => setSubTab('rules')}
          className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
            subTab === 'rules'
              ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          العادات والقواعد
        </button>
      </div>

      {/* 0. Habit Analytics & Achievement Card */}
      {subTab === 'analytics' && (
        <AnalyticsInsightsSection
          profile={profile}
          dailyLogs={dailyLogs}
          habits={habits}
          kpis={kpis}
          excusedDays={excusedDays}
          onOpenCertificate={onOpenCertificate}
        />
      )}

      {/* 1.5 Weekly Review */}
      {subTab === 'weekly' && (
        <WeeklyReviewSection
          selectedDay={selectedDay}
          startDate={profile.startDate}
          dailyLogs={dailyLogs}
          habits={habits}
          weeklyReviews={weeklyReviews}
          onSaveReview={onSaveWeeklyReview}
        />
      )}

      {/* 1. 3-Month Phased Roadmap */}
      {subTab === 'roadmap' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
          {ROADMAP_PHASES.map((phase) => (
            <article
              key={phase.month}
              className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#0F6B52] dark:text-[#2EB88A]">
                  {phase.title} · {phase.dayRange}
                </p>
                <h2 className="text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE] leading-snug">
                  {phase.motto}
                </h2>
                <div className="space-y-1.5 pt-2 border-t border-[#EEF1EC] dark:border-[#23302B]">
                  <h3 className="text-xs font-semibold text-[#6C7A72] dark:text-[#8CA095]">
                    التركيز العملي والخطوات التنفيذية
                  </h3>
                  <p className="text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
                    {phase.executionFocus}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-1.5">
                <h3 className="text-xs font-semibold text-[#0F6B52] dark:text-[#2EB88A]">
                  المخرجات والنتيجة المتوقعة
                </h3>
                <p className="text-sm font-medium text-[#16201B] dark:text-[#EDF2EE] leading-relaxed">
                  {phase.expectedOutcome}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* 2. Diagnostic & Radical Solutions */}
      {subTab === 'diagnostic' && (
        <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] divide-y divide-[#EEF1EC] dark:divide-[#23302B] overflow-hidden">
          {DIAGNOSTIC_PILLARS.map((pillar, idx) => {
            const isOpen = expandedPillarId === pillar.id;
            return (
              <div key={pillar.id}>
                <button
                  type="button"
                  onClick={() => setExpandedPillarId(isOpen ? '' : pillar.id)}
                  aria-expanded={isOpen}
                  className="w-full min-h-[60px] px-5 py-4 text-right flex items-center justify-between gap-4 hover:bg-[#F6F7F5] dark:hover:bg-[#1B2521] transition-colors"
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="text-xs font-mono tabular-nums text-[#6C7A72] dark:text-[#8CA095]">
                      0{idx + 1}. المحور التشخيصي
                    </span>
                    <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                      {pillar.domain}
                    </h2>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-[#6C7A72] shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[#6C7A72] shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#FAFBF9] dark:bg-[#121916]">
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                        المشكلة والتشخيص الدقيق (منذ 2010)
                      </h3>
                      <p className="text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
                        {pillar.problem}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-[#0F6B52] dark:text-[#2EB88A]">
                        الحل الجذري المجرّب في التحدي
                      </h3>
                      <p className="text-sm text-[#16201B] dark:text-[#EDF2EE] leading-relaxed">
                        {pillar.solution}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                        مؤشر النجاح ومستهدف الـ 90 يوماً
                      </h3>
                      <p className="text-sm font-medium text-[#16201B] dark:text-[#EDF2EE] leading-relaxed">
                        {pillar.target90Days}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Editable Daily Habits & 4 Iron Rules */}
      {subTab === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* The 4 Iron Rules */}
          <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEF1EC] dark:border-[#23302B] flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
              <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                القواعد الحديدية الأربع
              </h2>
            </div>
            <div className="divide-y divide-[#EEF1EC] dark:divide-[#23302B]">
              {IRON_RULES.map((rule) => (
                <div key={rule.number} className="px-5 py-4 space-y-1">
                  <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
                    {rule.number}. {rule.title}
                  </p>
                  <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
                    {rule.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* User's Active Daily Habits (Editable + Expandable) */}
          <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEF1EC] dark:border-[#23302B] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                  العادات اليومية للتحدي ({habits.length})
                </h2>
                <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] mt-0.5">
                  اضغط على أي عادة لعرض تفاصيل التطبيق أو تعديلها
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingHabit(null);
                  setHabitModalOpen(true);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F6B52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0C5742] whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>إضافة عادة</span>
              </button>
            </div>
            <div className="p-2.5 sm:p-3 space-y-1.5">
              {habits.map((habit, index) => {
                const isExpanded = Boolean(expandedHabits[habit.id]);
                return (
                  <div
                    key={habit.id}
                    className={`rounded-2xl transition-colors duration-200 ${
                      isExpanded
                        ? 'bg-[#F5F8F6] dark:bg-[#19231F] ring-1 ring-[#D9E4DD] dark:ring-[#293831]'
                        : 'bg-transparent hover:bg-[#F6F8F6] dark:hover:bg-[#1A2420]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleExpandHabit(habit.id)}
                      aria-expanded={isExpanded}
                      className="w-full min-h-[60px] px-3 py-2.5 text-right flex items-center gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B52]/50"
                    >
                      <HabitIconBadge habit={habit} size="lg" />
                      <span className="flex-1 min-w-0 font-display font-semibold text-[15px] sm:text-[16px] leading-[1.55] text-[#121E18] dark:text-[#F1F6F3]">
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

                    {isExpanded && (
                      <div className="animate-habit-reveal px-4 sm:pr-[4.25rem] sm:pl-4 pb-3.5 pt-0.5">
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
                              العادة {index + 1} من {habits.length}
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
          </section>
        </div>
      )}

      <HabitEditorModal
        open={habitModalOpen}
        editingHabit={editingHabit}
        onClose={() => setHabitModalOpen(false)}
        onSave={handleSaveHabit}
        onDeleteOrArchive={onDeleteOrArchiveHabit}
      />
    </div>
  );
};
