import React, { useEffect, useState } from 'react';
import { Shield, ShieldOff, X } from 'lucide-react';
import {
  EXCUSE_REASONS,
  ExcusedDayRecord,
  ExcuseReasonKey,
  getMonthForDay,
} from '../lib/streakShield';

interface StreakShieldModalProps {
  open: boolean;
  dayNumber: number;
  dateLabel: string;
  existingRecord: ExcusedDayRecord | null;
  remainingInMonth: number;
  maxInMonth: number;
  onClose: () => void;
  onActivate: (dayNumber: number, reasonKey: ExcuseReasonKey, note: string) => void;
  onRemove: (dayNumber: number) => void;
}

export const StreakShieldModal: React.FC<StreakShieldModalProps> = ({
  open,
  dayNumber,
  dateLabel,
  existingRecord,
  remainingInMonth,
  maxInMonth,
  onClose,
  onActivate,
  onRemove,
}) => {
  const [reasonKey, setReasonKey] = useState<ExcuseReasonKey>(
    existingRecord?.reasonKey ?? 'illness'
  );
  const [note, setNote] = useState(existingRecord?.note ?? '');

  useEffect(() => {
    if (!open) return;
    setReasonKey(existingRecord?.reasonKey ?? 'illness');
    setNote(existingRecord?.note ?? '');
  }, [open, existingRecord]);

  if (!open) return null;

  const monthNum = getMonthForDay(dayNumber);
  const canActivate = Boolean(existingRecord) || remainingInMonth > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        dir="rtl"
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-[#D4DCD6] dark:bg-[#31403A] rounded-full mx-auto -mt-2" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FDF5E4] dark:bg-[#2A2110] text-[#B45309] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-base sm:text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                درع السلسلة — اليوم {dayNumber}
              </h2>
              <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                {dateLabel} · الشهر {monthNum} (متبقي {remainingInMonth} من {maxInMonth} درع)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
          يحمي «درع السلسلة» استمرار سلسلتك عند مرورك بيوم طارئ حقيقي (مرض أو سفر) دون أن تفقد حماسك، مع تفعيل خطة عودة هادئة في اليوم التالي.
        </p>

        {!canActivate ? (
          <div className="rounded-2xl bg-[#FDF4F0] dark:bg-[#241610] border border-[#F0C8B8] dark:border-[#542D1E] p-4 text-xs sm:text-sm text-[#C2410C] dark:text-[#FB923C] leading-relaxed">
            لقد استنفدت رصيد دروع السلسلة لهذا الشهر ({maxInMonth}/{maxInMonth}). لا بأس — ابدأ غداً بخطة التعافي السريع وواصل التحدي.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                سبب العذر المبرر
              </span>
              <div className="grid grid-cols-2 gap-2">
                {EXCUSE_REASONS.map((opt) => {
                  const selected = reasonKey === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setReasonKey(opt.key)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-right transition-colors border ${
                        selected
                          ? 'bg-[#FDF5E4] dark:bg-[#2A2110] border-[#D97706] dark:border-[#F59E0B] text-[#92400E] dark:text-[#FBBF24]'
                          : 'bg-[#F6F7F5] dark:bg-[#0E1412] border-[#E4E7E2] dark:border-[#25312C] text-[#4E5D55] dark:text-[#9EB0A6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="block text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                ملاحظة مختصرة (اختياري)
              </span>
              <input
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثال: رحلة عمل طويلة — سأستأنف الفجر غداً"
                className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onActivate(dayNumber, reasonKey, note);
                  onClose();
                }}
                className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#B45309] dark:bg-[#D97706] px-4 text-sm font-semibold text-white hover:opacity-95"
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>{existingRecord ? 'تحديث العذر' : 'تفعيل درع السلسلة لهذا اليوم'}</span>
              </button>

              {existingRecord && (
                <button
                  type="button"
                  onClick={() => {
                    onRemove(dayNumber);
                    onClose();
                  }}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
                >
                  <ShieldOff className="w-4 h-4 shrink-0" />
                  <span>إزالة الدرع</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
