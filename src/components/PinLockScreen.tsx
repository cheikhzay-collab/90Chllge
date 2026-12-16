import React, { useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { hashPinCode, PinLockConfig, verifyPinCode } from '../lib/privacyLock';

interface PinLockScreenProps {
  config: PinLockConfig;
  onUnlock: () => void;
  onUpdateConfig: (next: PinLockConfig) => void;
}

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', 'back'],
] as const;

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  config,
  onUnlock,
  onUpdateConfig,
}) => {
  const [digits, setDigits] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const cooldownSec = Math.max(0, Math.ceil((config.lockedUntilMs - nowMs) / 1000));
  const isCoolingDown = cooldownSec > 0;

  useEffect(() => {
    if (!isCoolingDown) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [isCoolingDown]);

  const handleDigit = async (val: string) => {
    if (isCoolingDown) return;
    if (val === 'back') {
      setDigits((prev) => prev.slice(0, -1));
      setErrorText(null);
      return;
    }
    if (!val || digits.length >= 4) return;

    const next = digits + val;
    setDigits(next);
    setErrorText(null);

    if (next.length === 4) {
      const ok = await verifyPinCode(next, config.pinHash);
      if (ok) {
        onUpdateConfig({
          ...config,
          failedAttempts: 0,
          lockedUntilMs: 0,
        });
        setDigits('');
        onUnlock();
      } else {
        const attempts = config.failedAttempts + 1;
        const lockedUntilMs = attempts >= 5 ? Date.now() + 30_000 : 0;
        onUpdateConfig({
          ...config,
          failedAttempts: attempts >= 5 ? 0 : attempts,
          lockedUntilMs,
        });
        setDigits('');
        setErrorText(
          lockedUntilMs > 0
            ? 'محاولات خاطئة متكررة — انتظر 30 ثانية ثم أعد المحاولة.'
            : 'الرمز السري غير صحيح، حاول مرة أخرى.'
        );
      }
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        void handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        void handleDigit('back');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#F6F7F5] dark:bg-[#0E1412] px-6 py-8"
    >
      <div className="w-full max-w-xs space-y-7 text-center">
        <div className="flex flex-col items-center space-y-3">
          <div className="relative">
            <img
              src="/pwa-192x192.png"
              alt="تحدي 90 يوماً"
              width={68}
              height={68}
              className="w-[68px] h-[68px] rounded-[18px] shadow-md"
            />
            <span className="absolute -bottom-1.5 -left-1.5 w-7 h-7 rounded-xl bg-gradient-to-br from-[#F7E39D] to-[#B88920] text-[#091812] flex items-center justify-center shadow-sm ring-2 ring-[#F6F7F5] dark:ring-[#0E1412]">
              <Lock className="w-3.5 h-3.5 stroke-[2.4]" />
            </span>
          </div>
          <div className="space-y-1 pt-1">
            <h1 className="text-xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              تحدي 90 يوماً محمي
            </h1>
            <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
              أدخل الرمز السري المكوّن من 4 أرقام لفتح يومياتك
            </p>
          </div>
        </div>

        {/* 4 PIN Indicators */}
        <div dir="ltr" className="flex items-center justify-center gap-4">
          {[0, 1, 2, 3].map((i) => {
            const filled = i < digits.length;
            return (
              <span
                key={i}
                className={`w-4 h-4 rounded-full transition-all duration-150 ${
                  filled
                    ? 'bg-[#0F6B52] dark:bg-[#2EB88A] scale-110'
                    : 'bg-[#DCE3DE] dark:bg-[#27352F]'
                }`}
              />
            );
          })}
        </div>

        <p className="min-h-[20px] text-xs font-medium text-[#B91C1C] dark:text-[#F87171] tabular-nums">
          {isCoolingDown
            ? `يرجى الانتظار ${cooldownSec} ثانية قبل المحاولة مجدداً`
            : errorText ?? ''}
        </p>

        {/* Numeric Keypad */}
        <div dir="ltr" className="grid grid-cols-3 gap-3">
          {KEYPAD_ROWS.flat().map((key, idx) => {
            if (!key) return <div key={idx} />;
            if (key === 'back') {
              return (
                <button
                  key={key}
                  type="button"
                  disabled={isCoolingDown}
                  onClick={() => void handleDigit('back')}
                  aria-label="حذف رقم"
                  className="min-h-[60px] rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] flex items-center justify-center text-[#4E5D55] dark:text-[#9EB0A6] active:scale-95 transition-transform disabled:opacity-40"
                >
                  <Delete className="w-5 h-5" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                disabled={isCoolingDown}
                onClick={() => void handleDigit(key)}
                className="min-h-[60px] rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] text-2xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] active:scale-95 transition-transform disabled:opacity-40"
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PinSetupModalProps {
  open: boolean;
  mode: 'setup' | 'disable';
  config: PinLockConfig;
  onClose: () => void;
  onSaveConfig: (next: PinLockConfig) => void;
}

export const PinSetupModal: React.FC<PinSetupModalProps> = ({
  open,
  mode,
  config,
  onClose,
  onSaveConfig,
}) => {
  const [step, setStep] = useState<'verifyOld' | 'enterNew' | 'confirmNew'>(
    mode === 'disable' ? 'verifyOld' : config.enabled ? 'verifyOld' : 'enterNew'
  );
  const [firstPin, setFirstPin] = useState('');
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(mode === 'disable' ? 'verifyOld' : config.enabled ? 'verifyOld' : 'enterNew');
    setFirstPin('');
    setInput('');
    setError(null);
  }, [open, mode, config.enabled]);

  if (!open) return null;

  const title =
    step === 'verifyOld'
      ? mode === 'disable'
        ? 'أدخل الرمز الحالي لإلغاء القفل'
        : 'أدخل الرمز السري الحالي'
      : step === 'enterNew'
        ? 'اختر رمزاً سرياً جديداً (4 أرقام)'
        : 'أعد إدخال الرمز السري للتأكيد';

  const handlePress = async (val: string) => {
    if (val === 'back') {
      setInput((p) => p.slice(0, -1));
      setError(null);
      return;
    }
    if (!val || input.length >= 4) return;
    const next = input + val;
    setInput(next);
    setError(null);

    if (next.length < 4) return;

    if (step === 'verifyOld') {
      const ok = await verifyPinCode(next, config.pinHash);
      if (!ok) {
        setInput('');
        setError('الرمز الحالي غير صحيح.');
        return;
      }
      if (mode === 'disable') {
        onSaveConfig({
          enabled: false,
          pinHash: '',
          autoLockOnHide: config.autoLockOnHide,
          autoLockMinutes: config.autoLockMinutes,
          failedAttempts: 0,
          lockedUntilMs: 0,
        });
        onClose();
        return;
      }
      setInput('');
      setStep('enterNew');
      return;
    }

    if (step === 'enterNew') {
      setFirstPin(next);
      setInput('');
      setStep('confirmNew');
      return;
    }

    if (step === 'confirmNew') {
      if (next !== firstPin) {
        setInput('');
        setFirstPin('');
        setStep('enterNew');
        setError('الرمزان غير متطابقين — أدخل الرمز من جديد.');
        return;
      }
      const pinHash = await hashPinCode(next);
      onSaveConfig({
        enabled: true,
        pinHash,
        autoLockOnHide: config.autoLockOnHide,
        autoLockMinutes: config.autoLockMinutes,
        failedAttempts: 0,
        lockedUntilMs: 0,
      });
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        dir="rtl"
        className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0F6B52] dark:text-[#34D399]" />
            <h3 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div dir="ltr" className="flex items-center justify-center gap-4 py-1">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`w-3.5 h-3.5 rounded-full transition-all ${
                i < input.length
                  ? 'bg-[#0F6B52] dark:bg-[#2EB88A] scale-110'
                  : 'bg-[#DCE3DE] dark:bg-[#27352F]'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-center text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
            {error}
          </p>
        )}

        <div dir="ltr" className="grid grid-cols-3 gap-2.5">
          {KEYPAD_ROWS.flat().map((key, idx) => {
            if (!key) return <div key={idx} />;
            if (key === 'back') {
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => void handlePress('back')}
                  aria-label="حذف"
                  className="min-h-[54px] rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] flex items-center justify-center text-[#4E5D55] dark:text-[#9EB0A6] active:scale-95"
                >
                  <Delete className="w-5 h-5" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                onClick={() => void handlePress(key)}
                className="min-h-[54px] rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] text-xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] active:scale-95"
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
