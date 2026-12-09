import React, { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B52] text-white font-medium transition-colors hover:bg-[#0C5742] active:scale-[0.98] whitespace-nowrap shrink-0 ${
          compact ? 'px-3 text-xs' : 'px-4 py-2 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] text-[#16201B] dark:text-[#EDF2EE] font-medium hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-3 text-xs' : 'px-4 py-2 text-sm'
          }`}
        >
          <Share className="w-4 h-4 shrink-0" />
          <span>تثبيت على iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                  تثبيت التطبيق على هاتفك
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="إغلاق"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#222F2A]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-3 text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed list-decimal list-inside">
                <li>
                  اضغط على زر <strong className="text-[#16201B] dark:text-[#EDF2EE]">المشاركة (Share)</strong> في شريط متصفح Safari بالأسفل.
                </li>
                <li>
                  مرّر للأسفل واختر <strong className="text-[#16201B] dark:text-[#EDF2EE]">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                </li>
                <li>
                  اضغط <strong className="text-[#16201B] dark:text-[#EDF2EE]">إضافة</strong> ليظهر التطبيق كأيقونة مستقلة بدون شريط المتصفح.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742] transition-colors"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:right-auto sm:w-auto z-50 flex items-center gap-2.5 rounded-xl bg-[#B45309] text-white px-4 py-2.5 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>وضع عدم الاتصال — التغييرات محفوظة وتُزامن عند عودة الإنترنت</span>
    </div>
  );
};
