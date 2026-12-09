import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eye, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { EYE_REST_CHECKLIST } from '../data/challengeBlueprint';
import { addDaysToIso, DailyLog, formatArabicFullDate } from '../types/challenge';

type TimerMode = 'focus45' | 'rest15' | 'start5';

const MODE_CONFIG: Record<
  TimerMode,
  { label: string; durationSec: number; subtitle: string; actionLabel: string }
> = {
  focus45: {
    label: 'عمل عميق (45 د)',
    durationSec: 45 * 60,
    subtitle: 'الهاتف بعيد عنك تماماً — ركّز على ملف واحد فقط حتى ينتهي المؤقت.',
    actionLabel: 'تسجيل جلسة عمل عميق (+0.75 س)',
  },
  rest15: {
    label: 'راحة العين (15 د)',
    durationSec: 15 * 60,
    subtitle: 'قف فوراً، ابتعد عن الشاشة، انظر لمدى بعيد وحرّك رقبتك وظهرك.',
    actionLabel: 'تأكيد إتمام راحة العين 45/15',
  },
  start5: {
    label: 'كسر التسويف (5 د)',
    durationSec: 5 * 60,
    subtitle: 'قاعدة الـ 5 دقائق: ابدأ العمل على الملف العالق لمدة 5 دقائق فقط لتكسر حاجز البدء.',
    actionLabel: 'تم كسر حاجز البدء',
  },
};

interface FocusTimer4515Props {
  selectedDay: number;
  startDate: string;
  currentLog: DailyLog;
  onLogFocusBlock: (addHours: number, addEyeRestSession: boolean) => Promise<void>;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.6);
    });
  } catch {
    // Audio playback blocked by browser autoplay policy
  }
}

export const FocusTimer4515: React.FC<FocusTimer4515Props> = ({
  selectedDay,
  startDate,
  currentLog,
  onLogFocusBlock,
}) => {
  const selectedDateFull = formatArabicFullDate(addDaysToIso(startDate, selectedDay - 1));
  const [mode, setMode] = useState<TimerMode>('focus45');
  const [remainingSec, setRemainingSec] = useState(MODE_CONFIG.focus45.durationSec);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const endTimestampRef = useRef<number | null>(null);

  const totalSec = MODE_CONFIG[mode].durationSec;

  const switchMode = (nextMode: TimerMode) => {
    setIsRunning(false);
    endTimestampRef.current = null;
    setMode(nextMode);
    setRemainingSec(MODE_CONFIG[nextMode].durationSec);
    setStatusBanner(null);
  };

  const handleTimerComplete = useCallback(async () => {
    setIsRunning(false);
    endTimestampRef.current = null;
    if (soundEnabled) playGentleChime();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([200, 100, 200]);
      } catch {
        // Ignore unsupported vibration
      }
    }

    if (mode === 'focus45') {
      await onLogFocusBlock(0.75, false);
      const msg = 'انتهت 45 دقيقة تركيز! قف الآن وأرح عينيك لمدة 15 دقيقة.';
      setStatusBanner('انتهت 45 دقيقة تركيز! تم تسجيل +0.75 ساعة. حان وقت الوقوف وراحة العين 15 دقيقة.');
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('تحدي 90 يوماً — وقت راحة العين 45/15', { body: msg, icon: '/pwa-192x192.png' });
        } catch {
          // ignore
        }
      }
      setMode('rest15');
      setRemainingSec(MODE_CONFIG.rest15.durationSec);
    } else if (mode === 'rest15') {
      await onLogFocusBlock(0, true);
      const msg = 'انتهت راحة الـ 15 دقيقة! يمكنك العودة لجلسة عمل عميق جديدة.';
      setStatusBanner('أحسنت! تم تسجيل جلسة راحة العين 45/15 في سجل اليوم.');
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('تحدي 90 يوماً — انتهت الراحة', { body: msg, icon: '/pwa-192x192.png' });
        } catch {
          // ignore
        }
      }
      setMode('focus45');
      setRemainingSec(MODE_CONFIG.focus45.durationSec);
    } else {
      setStatusBanner('ممتاز! لقد كسرت حاجز البدء — يمكنك الآن الاستمرار في جلسة 45 دقيقة.');
    }
  }, [mode, soundEnabled, onLogFocusBlock]);

  useEffect(() => {
    if (!isRunning) return;
    if (!endTimestampRef.current) {
      endTimestampRef.current = Date.now() + remainingSec * 1000;
    }

    const interval = window.setInterval(() => {
      if (!endTimestampRef.current) return;
      const left = Math.max(0, Math.round((endTimestampRef.current - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0) {
        window.clearInterval(interval);
        void handleTimerComplete();
      }
    }, 500);

    return () => window.clearInterval(interval);
  }, [isRunning, remainingSec, handleTimerComplete]);

  const toggleRun = () => {
    if (isRunning) {
      setIsRunning(false);
      endTimestampRef.current = null;
    } else {
      endTimestampRef.current = Date.now() + remainingSec * 1000;
      setIsRunning(true);
      setStatusBanner(null);
    }
  };

  const resetTimer = () => {
    setIsRunning(false);
    endTimestampRef.current = null;
    setRemainingSec(MODE_CONFIG[mode].durationSec);
    setStatusBanner(null);
  };

  const handleManualLog = async () => {
    if (mode === 'focus45') {
      await onLogFocusBlock(0.75, false);
      setStatusBanner('تمت إضافة 45 دقيقة (0.75 س) إلى رصيد العمل العميق لليوم.');
    } else if (mode === 'rest15') {
      await onLogFocusBlock(0, true);
      setStatusBanner('تم تسجيل جلسة راحة عين ووقوف 45/15 في سجل اليوم.');
    } else {
      setStatusBanner('رائع! انتقل الآن إلى جلسة 45 دقيقة لإغلاق ملفك الحالي.');
    }
  };

  const minutes = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const seconds = String(remainingSec % 60).padStart(2, '0');
  const progress = 1 - remainingSec / totalSec;
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progress * circumference;

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
            مؤقت قاعدة 45/15 للتركيز وصحة العين
          </h1>
          <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6] mt-0.5">
            اليوم {selectedDay} ({selectedDateFull}) · العمل العميق اليوم: {currentLog.deepWorkHours} س · جلسات الراحة: {currentLog.eyeRestSessions}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E4E7E2] dark:border-[#25312C] bg-white dark:bg-[#161E1B] px-3.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <span>{soundEnabled ? 'التنبيه الصوتي مفعل' : 'صامت'}</span>
        </button>
      </div>

      {/* Mode Segmented Selector */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#EEF1EC] dark:bg-[#161E1B]">
        {(['focus45', 'rest15', 'start5'] as TimerMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => switchMode(m)}
            className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
              mode === m
                ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
                : 'text-[#4E5D55] dark:text-[#9EB0A6] hover:text-[#16201B] dark:hover:text-[#EDF2EE]'
            }`}
          >
            {MODE_CONFIG[m].label}
          </button>
        ))}
      </div>

      {statusBanner && (
        <div
          role="status"
          className="rounded-2xl bg-[#E6F3EE] dark:bg-[#153027] border border-[#C3E3D6] dark:border-[#224A3C] px-4 py-3 text-sm text-[#0F6B52] dark:text-[#6EE7B7] font-medium"
        >
          {statusBanner}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Countdown Ring */}
        <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 sm:p-8 flex flex-col items-center text-center space-y-6">
          <div className="relative w-60 h-60 sm:w-64 sm:h-64 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240" aria-hidden="true">
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                className="text-[#EEF1EC] dark:text-[#23302B]"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className={
                  mode === 'rest15'
                    ? 'text-[#0F6B52] dark:text-[#34D399] transition-all duration-300'
                    : 'text-[#16201B] dark:text-[#EDF2EE] transition-all duration-300'
                }
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center space-y-1">
              <span className="text-xs font-medium text-[#6C7A72] dark:text-[#8CA095]">
                {MODE_CONFIG[mode].label}
              </span>
              <span
                dir="ltr"
                className="text-5xl sm:text-6xl font-bold font-mono tabular-nums tracking-tight text-[#16201B] dark:text-[#EDF2EE]"
              >
                {minutes}:{seconds}
              </span>
            </div>
          </div>

          <p className="text-sm text-[#4E5D55] dark:text-[#9EB0A6] max-w-md leading-relaxed">
            {MODE_CONFIG[mode].subtitle}
          </p>

          <div className="w-full max-w-sm flex items-center gap-3">
            <button
              type="button"
              onClick={toggleRun}
              className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F6B52] text-white text-base font-semibold hover:bg-[#0C5742] active:scale-[0.98] transition-all"
            >
              {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{isRunning ? 'إيقاف مؤقت' : 'ابدأ المؤقت'}</span>
            </button>
            <button
              type="button"
              onClick={resetTimer}
              aria-label="إعادة ضبط المؤقت"
              className="min-h-[52px] min-w-[52px] flex items-center justify-center rounded-2xl border border-[#E4E7E2] dark:border-[#25312C] bg-[#F6F7F5] dark:bg-[#0E1412] text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleManualLog()}
            className="min-h-[44px] text-sm font-medium text-[#0F6B52] dark:text-[#2EB88A] hover:underline px-3"
          >
            {MODE_CONFIG[mode].actionLabel}
          </button>
        </section>

        {/* 15-Minute Eye & Posture Rest Routine */}
        <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1EC] dark:border-[#23302B] flex items-center gap-2.5">
            <Eye className="w-5 h-5 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
            <div>
              <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                بروتوكول الـ 15 دقيقة لراحة العين والظهر
              </h2>
              <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                نفّذ هذه الخطوات فور انتهاء 45 دقيقة أمام الحاسوب
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#EEF1EC] dark:divide-[#23302B]">
            {EYE_REST_CHECKLIST.map((step, idx) => {
              const done = checkedSteps.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleStep(idx)}
                  className="w-full min-h-[56px] px-5 py-3.5 text-right flex items-start gap-3.5 hover:bg-[#F6F7F5] dark:hover:bg-[#1B2521] transition-colors"
                >
                  <span
                    className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-[#0F6B52] text-white'
                        : 'border-2 border-[#C8D2CC] dark:border-[#394A43]'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </span>
                  <span
                    className={`text-sm leading-relaxed ${
                      done
                        ? 'text-[#6C7A72] dark:text-[#8CA095] line-through'
                        : 'text-[#16201B] dark:text-[#EDF2EE]'
                    }`}
                  >
                    {step}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
