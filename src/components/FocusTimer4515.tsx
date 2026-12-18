import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CloudRain,
  Eye,
  Headphones,
  ListTodo,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import type { FocusedTaskRef } from './FilesView';
import { EYE_REST_CHECKLIST } from '../data/challengeBlueprint';
import {
  AMBIENT_SOUND_OPTIONS,
  ambientAudio,
  AmbientSoundId,
  playTransitionChime,
} from '../lib/ambientAudio';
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

const AMBIENT_PREF_KEY = 'challenge_90_ambient_v1';

interface FocusTimer4515Props {
  selectedDay: number;
  startDate: string;
  currentLog: DailyLog;
  onLogFocusBlock: (addHours: number, addEyeRestSession: boolean) => Promise<void>;
  focusedTask?: FocusedTaskRef | null;
  availableTasks?: FocusedTaskRef[];
  onSelectFocusedTask?: (task: FocusedTaskRef | null) => void;
  onCompleteFocusedTask?: (task: FocusedTaskRef) => void;
}

export const FocusTimer4515: React.FC<FocusTimer4515Props> = ({
  selectedDay,
  startDate,
  currentLog,
  onLogFocusBlock,
  focusedTask = null,
  availableTasks = [],
  onSelectFocusedTask,
  onCompleteFocusedTask,
}) => {
  const selectedDateFull = formatArabicFullDate(addDaysToIso(startDate, selectedDay - 1));
  const [mode, setMode] = useState<TimerMode>('focus45');
  const [remainingSec, setRemainingSec] = useState(MODE_CONFIG.focus45.durationSec);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [ambientSound, setAmbientSound] = useState<AmbientSoundId>(() => {
    try {
      const raw = localStorage.getItem(AMBIENT_PREF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { sound?: AmbientSoundId };
        if (
          parsed.sound === 'none' ||
          parsed.sound === 'rain' ||
          parsed.sound === 'brown' ||
          parsed.sound === 'wind' ||
          parsed.sound === 'waves'
        ) {
          return parsed.sound;
        }
      }
    } catch {
      // ignore
    }
    return 'none';
  });
  const [ambientVolume, setAmbientVolume] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(AMBIENT_PREF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { volume?: number };
        if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
          return Math.max(0.05, Math.min(1, parsed.volume));
        }
      }
    } catch {
      // ignore
    }
    return 0.4;
  });
  const [ambientPlaying, setAmbientPlaying] = useState(false);
  const [syncAudioWithTimer, setSyncAudioWithTimer] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const endTimestampRef = useRef<number | null>(null);

  const totalSec = MODE_CONFIG[mode].durationSec;

  // Save ambient sound choice locally
  useEffect(() => {
    try {
      localStorage.setItem(
        AMBIENT_PREF_KEY,
        JSON.stringify({ sound: ambientSound, volume: ambientVolume })
      );
    } catch {
      // ignore
    }
  }, [ambientSound, ambientVolume]);

  // Stop ambient audio cleanly on unmount
  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  // Sync ambient audio playback state when volume or timer state changes
  useEffect(() => {
    ambientAudio.setVolume(ambientVolume);
  }, [ambientVolume]);

  useEffect(() => {
    if (!syncAudioWithTimer) return;
    if (isRunning && ambientSound !== 'none' && mode !== 'rest15') {
      ambientAudio.start(ambientSound, ambientVolume);
      setAmbientPlaying(true);
    } else if (!isRunning || mode === 'rest15') {
      ambientAudio.stop();
      setAmbientPlaying(false);
    }
  }, [isRunning, mode, ambientSound, syncAudioWithTimer, ambientVolume]);

  const handleSelectAmbient = (nextSound: AmbientSoundId) => {
    setAmbientSound(nextSound);
    if (nextSound === 'none') {
      ambientAudio.stop();
      setAmbientPlaying(false);
      return;
    }
    // Start preview immediately so user hears the relaxing soundscape on tap
    ambientAudio.start(nextSound, ambientVolume);
    setAmbientPlaying(true);
  };

  const handleToggleAmbientPreview = () => {
    if (ambientPlaying) {
      ambientAudio.stop();
      setAmbientPlaying(false);
    } else if (ambientSound !== 'none') {
      ambientAudio.start(ambientSound, ambientVolume);
      setAmbientPlaying(true);
    } else {
      setAmbientSound('rain');
      ambientAudio.start('rain', ambientVolume);
      setAmbientPlaying(true);
    }
  };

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
    ambientAudio.stop();
    setAmbientPlaying(false);

    if (soundEnabled) {
      playTransitionChime(mode === 'focus45' ? 'focusDone' : mode === 'rest15' ? 'restDone' : 'quick');
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(mode === 'focus45' ? [220, 110, 220] : [180, 90, 180]);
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

  const renderAmbientIcon = (id: AmbientSoundId) => {
    if (id === 'rain') return <CloudRain className="w-4 h-4 shrink-0" />;
    if (id === 'wind') return <Wind className="w-4 h-4 shrink-0" />;
    if (id === 'waves') return <Waves className="w-4 h-4 shrink-0" />;
    if (id === 'brown') return <Headphones className="w-4 h-4 shrink-0" />;
    return <VolumeX className="w-4 h-4 shrink-0" />;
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
          <span>{soundEnabled ? 'نغمة الانتهاء مفعّلة' : 'صامت'}</span>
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

      {/* Linked Smart Task Strip */}
      {focusedTask ? (
        <div className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#C3E3D6] dark:border-[#224A3C] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ListTodo className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
                التركيز الحالي · {focusedTask.cadence === 'daily' ? 'مهمة يومية' : 'مهمة أسبوعية'}
              </p>
              <p className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE] truncate">
                {focusedTask.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onCompleteFocusedTask && (
              <button
                type="button"
                onClick={() => {
                  onCompleteFocusedTask(focusedTask);
                  setStatusBanner(`تم إنجاز المهمة «${focusedTask.title}» بنجاح!`);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-[#0F6B52] text-white text-xs font-semibold hover:bg-[#0C5742] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>تم الإنجاز</span>
              </button>
            )}
            {onSelectFocusedTask && (
              <button
                type="button"
                onClick={() => onSelectFocusedTask(null)}
                aria-label="إلغاء ربط المهمة"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#6C7A72] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ) : availableTasks.length > 0 && onSelectFocusedTask ? (
        <div className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] px-4 py-2.5 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6] shrink-0">
            <ListTodo className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399]" />
            <span>ربط الجلسة بمهمة</span>
          </span>
          <select
            aria-label="اختر مهمة للتركيز عليها"
            value=""
            onChange={(e) => {
              const found = availableTasks.find((t) => t.id === e.target.value);
              if (found) onSelectFocusedTask(found);
            }}
            className="flex-1 max-w-[260px] min-h-[38px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]"
          >
            <option value="">اختر من لائحة المهام ({availableTasks.length})...</option>
            {availableTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} ({t.cadence === 'daily' ? 'يومية' : 'أسبوعية'})
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {statusBanner && (
        <div
          role="status"
          className="rounded-2xl bg-[#E6F3EE] dark:bg-[#153027] border border-[#C3E3D6] dark:border-[#224A3C] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#0F6B52] dark:text-[#6EE7B7] font-medium"
        >
          <span>{statusBanner}</span>
          {focusedTask && onCompleteFocusedTask && (
            <button
              type="button"
              onClick={() => {
                onCompleteFocusedTask(focusedTask);
                setStatusBanner(`تم إنجاز المهمة «${focusedTask.title}» بنجاح!`);
              }}
              className="min-h-[36px] px-3 rounded-xl bg-[#0F6B52] text-white text-xs font-semibold hover:bg-[#0C5742] whitespace-nowrap shrink-0"
            >
              تحديد «{focusedTask.title}» كمنجزة
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Countdown Ring + Ambient Focus Audio */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 sm:p-8 flex flex-col items-center text-center space-y-6">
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

          {/* Offline Ambient Focus Soundscapes */}
          <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E6F3EE] dark:bg-[#163228] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                    أصوات التركيز الهادئة (بدون إنترنت)
                  </h2>
                  <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                    صوت خلفي ناعم يعزل الضوضاء أثناء العمل العميق
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleAmbientPreview}
                className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  ambientPlaying
                    ? 'bg-[#0F6B52] text-white'
                    : 'border border-[#D4DCD6] dark:border-[#2C3A34] text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]'
                }`}
              >
                {ambientPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{ambientPlaying ? 'إيقاف الصوت' : 'تشغيل الخلفية'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {AMBIENT_SOUND_OPTIONS.map((opt) => {
                const active = ambientSound === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectAmbient(opt.id)}
                    title={opt.description}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#E6F3EE] dark:bg-[#163228] border-[#0F6B52] dark:border-[#2EB88A] text-[#0F6B52] dark:text-[#6EE7B7]'
                        : 'bg-[#F6F7F5] dark:bg-[#0E1412] border-[#E4E7E2] dark:border-[#25312C] text-[#4E5D55] dark:text-[#9EB0A6]'
                    }`}
                  >
                    {renderAmbientIcon(opt.id)}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {ambientSound !== 'none' && (
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#EEF1EC] dark:border-[#23302B]">
                <label className="flex-1 min-w-[180px] flex items-center gap-3 text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                  <Volume2 className="w-4 h-4 shrink-0 text-[#0F6B52] dark:text-[#34D399]" />
                  <span className="shrink-0">مستوى الصوت</span>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={Math.round(ambientVolume * 100)}
                    onChange={(e) => setAmbientVolume(Number(e.target.value) / 100)}
                    className="flex-1 accent-[#0F6B52] cursor-pointer"
                  />
                  <span className="font-mono tabular-nums w-8 text-left">
                    {Math.round(ambientVolume * 100)}%
                  </span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-[#4E5D55] dark:text-[#9EB0A6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncAudioWithTimer}
                    onChange={(e) => setSyncAudioWithTimer(e.target.checked)}
                    className="h-4 w-4 accent-[#0F6B52]"
                  />
                  <span>ربط التشغيل التلقائي بالمؤقت</span>
                </label>
              </div>
            )}
          </section>
        </div>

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

