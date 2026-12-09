import React from 'react';
import { BookOpen, Check, Minus, Plus } from 'lucide-react';
import { DailyLog, PrayerKey, SCHEMA_LIMITS } from '../types/challenge';

interface SpiritualTrackerCardProps {
  selectedDay: number;
  selectedDateLabel?: string;
  currentLog: DailyLog;
  totalQuranHizbs: number;
  onTogglePrayer: (dayNumber: number, prayer: PrayerKey) => Promise<void>;
  onUpdateHizbCount: (dayNumber: number, count: number) => Promise<void>;
}

const PRAYER_ITEMS: { key: PrayerKey; label: string }[] = [
  { key: 'fajr', label: 'الفجر' },
  { key: 'dhuhr', label: 'الظهر' },
  { key: 'asr', label: 'العصر' },
  { key: 'maghrib', label: 'المغرب' },
  { key: 'isha', label: 'العشاء' },
  { key: 'morningAdhkar', label: 'أذكار الصباح' },
  { key: 'eveningAdhkar', label: 'أذكار المساء' },
];

export const SpiritualTrackerCard: React.FC<SpiritualTrackerCardProps> = ({
  selectedDay,
  selectedDateLabel,
  currentLog,
  totalQuranHizbs,
  onTogglePrayer,
  onUpdateHizbCount,
}) => {
  const completedPrayers = Array.isArray(currentLog.completedPrayers)
    ? currentLog.completedPrayers
    : [];
  const todayHizbs = currentLog.quranHizbCount ?? 0;

  // 180 Hizbs = 3 full Khatmas (60 Hizbs per month)
  const khatmaCompletedCount = Math.floor(totalQuranHizbs / 60);
  const currentKhatmaNumber = Math.min(3, khatmaCompletedCount + 1);
  const totalPct = Math.min(100, Math.round((totalQuranHizbs / 180) * 100));

  return (
    <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
          <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE] truncate">
            الصلوات الخمس والختمة — اليوم {selectedDay}
            {selectedDateLabel ? ` (${selectedDateLabel})` : ''}
          </h2>
        </div>
        <span className="text-xs font-mono tabular-nums font-semibold text-[#0F6B52] dark:text-[#2EB88A] shrink-0">
          {completedPrayers.length}/7
        </span>
      </div>

      {/* 5 Prayers in Mosque + Morning/Evening Adhkar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-2">
        {PRAYER_ITEMS.map((item) => {
          const done = completedPrayers.includes(item.key);
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={done}
              onClick={() => void onTogglePrayer(selectedDay, item.key)}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                done
                  ? 'bg-[#0F6B52] text-white'
                  : 'bg-[#F6F7F5] dark:bg-[#0E1412] text-[#16201B] dark:text-[#EDF2EE] border border-[#E4E7E2] dark:border-[#25312C] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]'
              }`}
            >
              <span className="truncate">{item.label}</span>
              {done && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />}
            </button>
          );
        })}
      </div>

      {/* Monthly Quran Khatma (2 Hizbs / Day -> 180 Hizbs = 3 Khatmas) */}
      <div className="pt-4 border-t border-[#EEF1EC] dark:border-[#23302B] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE]">
              ورد الختمة الشهرية (حزبان يومياً)
            </p>
            <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
              الإجمالي: {totalQuranHizbs} من 180 حزباً · الختمة {currentKhatmaNumber} من 3
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void onUpdateHizbCount(selectedDay, Math.max(0, todayHizbs - 1))}
              aria-label="إنقاص حزب"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4E7E2] dark:border-[#25312C] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center text-base font-bold font-mono tabular-nums">
              {todayHizbs}
            </span>
            <button
              type="button"
              onClick={() =>
                void onUpdateHizbCount(
                  selectedDay,
                  Math.min(SCHEMA_LIMITS.MAX_DAILY_HIZBS, todayHizbs + 1)
                )
              }
              aria-label="إضافة حزب"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0F6B52] text-white hover:bg-[#0C5742]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-[#EEF1EC] dark:bg-[#23302B] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#0F6B52] dark:bg-[#2EB88A] transition-all duration-300"
            style={{ width: `${totalPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
