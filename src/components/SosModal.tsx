import React, { useEffect, useState } from 'react';
import { Check, Pause, Play, RotateCcw, ShieldAlert, Wallet, X } from 'lucide-react';
import { MicroEntryKind, SCHEMA_LIMITS } from '../types/challenge';

interface SosModalProps {
  open: boolean;
  selectedDay: number;
  onClose: () => void;
  onConfirmNoSmartphoneToday: () => Promise<void>;
  onSaveAvoidedPurchase: (title: string, amountMad: number, kind: MicroEntryKind) => Promise<void>;
}

function getBreathStage(elapsedSec: number): { label: string; hint: string } {
  // 14-second calm cycle: 4s inhale, 4s hold, 6s exhale
  const cycle = elapsedSec % 14;
  if (cycle < 4) return { label: 'شهيق هادئ', hint: 'استنشق ببطء من الأنف (4 ثوانٍ)' };
  if (cycle < 8) return { label: 'ثبات وسكون', hint: 'احبس النفس بلطف وأرخِ كتفيك (4 ثوانٍ)' };
  return { label: 'زفير عميق', hint: 'أخرج الهواء ببطء وأغمض عينيك (6 ثوانٍ)' };
}

export const SosModal: React.FC<SosModalProps> = ({
  open,
  selectedDay,
  onClose,
  onConfirmNoSmartphoneToday,
  onSaveAvoidedPurchase,
}) => {
  const [mode, setMode] = useState<'phone' | 'spending'>('phone');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [breathingActive, setBreathingActive] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [itemTitle, setItemTitle] = useState('');
  const [itemAmount, setItemAmount] = useState('');

  useEffect(() => {
    if (!open) {
      setBreathingActive(false);
      setSecondsLeft(60);
      setFeedback(null);
    }
  }, [open]);

  useEffect(() => {
    if (!breathingActive || secondsLeft <= 0) return;
    const t = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setBreathingActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [breathingActive, secondsLeft]);

  if (!open) return null;

  const elapsed = 60 - secondsLeft;
  const breath = getBreathStage(elapsed);

  const handlePhoneVictory = async () => {
    await onConfirmNoSmartphoneToday();
    setFeedback(`أحسنت! تم تثبيت التزامك بمقاطعة الهاتف لليوم ${selectedDay}.`);
  };

  const handleSaveImpulse = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(itemAmount);
    if (!itemTitle.trim() || !Number.isFinite(num) || num <= 0) return;
    await onSaveAvoidedPurchase(itemTitle, num, 'saved');
    setFeedback(`ممتاز! أُضيف +${num} د.م إلى إجمالي المبالغ الموفّرة.`);
    setItemTitle('');
    setItemAmount('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 space-y-5 max-h-[92vh] overflow-y-auto"
      >
        <div className="sm:hidden w-10 h-1.5 bg-[#D4DCD6] dark:bg-[#31403A] rounded-full mx-auto -mt-2" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
            <h2 className="text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              طوارئ ضد الإغراء (SOS)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#EEF1EC] dark:bg-[#0E1412]">
          <button
            type="button"
            onClick={() => {
              setMode('phone');
              setFeedback(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              mode === 'phone'
                ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
                : 'text-[#4E5D55] dark:text-[#9EB0A6]'
            }`}
          >
            إغراء الهاتف والسوشيال
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('spending');
              setFeedback(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              mode === 'spending'
                ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
                : 'text-[#4E5D55] dark:text-[#9EB0A6]'
            }`}
          >
            إغراء الشراء العفوي
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className="rounded-2xl bg-[#E6F3EE] dark:bg-[#153027] border border-[#C3E3D6] dark:border-[#224A3C] px-4 py-3 text-sm text-[#0F6B52] dark:text-[#6EE7B7] font-medium"
          >
            {feedback}
          </div>
        )}

        {mode === 'phone' ? (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                تذكير من تشخيصك الشخصي (منذ 2010)
              </p>
              <p className="text-sm text-[#16201B] dark:text-[#EDF2EE] leading-relaxed">
                الرغبة العابرة في تصفح الهاتف تزول خلال 60 ثانية. لا تفرّط في صفاء ذهنك، وراحة عينيك، و4 ساعات عمل عميق لأجل تمرير لا ينتهي.
              </p>
            </div>

            {/* 60-second Calm Breathing Guide */}
            <div className="rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] p-5 text-center space-y-3">
              <p className="text-xs font-medium text-[#6C7A72] dark:text-[#8CA095]">
                تمرين تهدئة الأعصاب لمدة 60 ثانية
              </p>
              <p
                dir="ltr"
                className="text-4xl font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#2EB88A]"
              >
                00:{String(secondsLeft).padStart(2, '0')}
              </p>
              <p className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                {secondsLeft === 0
                  ? 'انقضت الدقيقة — موجة الرغبة تراجعت'
                  : breathingActive
                    ? breath.label
                    : 'اضغط للبدء وإبعاد الهاتف عن يدك'}
              </p>
              <p className="text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                {secondsLeft === 0
                  ? 'أغلق الهاتف الآن وعُد إلى كتابك أو ملفك النشط أو امشِ قليلاً.'
                  : breathingActive
                    ? breath.hint
                    : 'شهيق 4 ثوانٍ · ثبات 4 ثوانٍ · زفير 6 ثوانٍ'}
              </p>

              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (secondsLeft === 0) setSecondsLeft(60);
                    setBreathingActive((v) => !v);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-5 text-sm font-semibold text-white hover:bg-[#0C5742]"
                >
                  {breathingActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{breathingActive ? 'إيقاف' : 'ابدأ دقيقة الهدوء'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBreathingActive(false);
                    setSecondsLeft(60);
                  }}
                  aria-label="إعادة الضبط"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4E7E2] dark:border-[#25312C]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handlePhoneVictory()}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#16201B] dark:bg-[#2EB88A] text-white dark:text-[#0B1713] text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <Check className="w-4 h-4" />
              <span>انتصرت على الإغراء — ثبّت مقاطعة الهاتف اليوم</span>
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSaveImpulse(e)} className="space-y-4">
            <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#0F6B52] dark:text-[#2EB88A]">
                قاعدة الانضباط المالي
              </p>
              <p className="text-sm text-[#16201B] dark:text-[#EDF2EE] leading-relaxed">
                اسأل نفسك قبل الدفع: هل هذا الشراء ضروري فعلاً أم مجرد عادة عفوية؟ إذا تراجعت عنه الآن، حوّل قيمته فوراً إلى رصيد وفوراتك.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                  ماذا كنت ستشتري؟
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.MICRO_TITLE_MAX_LENGTH}
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="مثال: قهوة خارجية أو وجبة سريعة"
                  className="w-full min-h-[46px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm focus:outline-none focus:border-[#0F6B52]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                  المبلغ الذي ستوفّره (د.م)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.5"
                  max={SCHEMA_LIMITS.MICRO_MAX_AMOUNT}
                  value={itemAmount}
                  onChange={(e) => setItemAmount(e.target.value)}
                  placeholder="25"
                  className="w-full min-h-[46px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#0F6B52]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742]"
            >
              <Wallet className="w-4 h-4" />
              <span>تراجعت — أضف المبلغ إلى الوفورات</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
