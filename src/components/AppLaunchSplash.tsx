import React, { useEffect, useState } from 'react';

interface AppLaunchSplashProps {
  onDone?: () => void;
}

const SPLASH_VISIBLE_MS = 1250;
const SPLASH_FADE_MS = 380;

export const AppLaunchSplash: React.FC<AppLaunchSplashProps> = ({ onDone }) => {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'gone'>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'gone';
    }
    return 'visible';
  });

  useEffect(() => {
    if (phase === 'gone') {
      onDone?.();
      return;
    }
    if (phase === 'visible') {
      const t = window.setTimeout(() => setPhase('fading'), SPLASH_VISIBLE_MS);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      setPhase('gone');
      onDone?.();
    }, SPLASH_FADE_MS);
    return () => window.clearTimeout(t);
  }, [phase, onDone]);

  if (phase === 'gone') return null;

  return (
    <div
      dir="rtl"
      role="presentation"
      onClick={() => setPhase('fading')}
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden select-none transition-opacity duration-[380ms] ease-out ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background: 'linear-gradient(145deg, #05100C 0%, #0B271E 50%, #040C09 100%)',
      }}
    >
      {/* Subtle Ambient Emerald-Gold Radial Luminescence */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(229,193,88,0.16) 0%, rgba(20,86,65,0.22) 34%, transparent 68%)',
        }}
      />

      {/* Centered Emblem + Animated Champagne-Gold Halo */}
      <div className="relative flex flex-col items-center space-y-6 px-6 text-center">
        <div className="relative flex items-center justify-center w-36 h-36 sm:w-40 sm:h-40">
          {/* Outer Rotating Precision Gold Orbit Ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 180 180"
            className="absolute inset-0 w-full h-full animate-splash-orbit"
          >
            <defs>
              <linearGradient id="splash-orbit-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF5CC" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#D4AF37" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
              </linearGradient>
            </defs>
            <circle
              cx="90"
              cy="90"
              r="84"
              fill="none"
              stroke="url(#splash-orbit-grad)"
              strokeWidth="1.5"
              strokeDasharray="190 340"
              strokeLinecap="round"
            />
          </svg>

          {/* Soft Breathing Golden Halo Behind Icon */}
          <div
            aria-hidden="true"
            className="absolute inset-4 rounded-[34px] animate-splash-glow"
            style={{
              background:
                'radial-gradient(circle, rgba(232,197,94,0.34) 0%, rgba(232,197,94,0) 72%)',
            }}
          />

          {/* Sculpted Luxury App Icon */}
          <img
            src="/pwa-512x512.png"
            alt="أيقونة تحدي 90 يوماً"
            width={120}
            height={120}
            className="relative z-10 w-28 h-28 sm:w-32 sm:h-32 rounded-[28px] shadow-[0_18px_50px_rgba(0,0,0,0.55)] animate-splash-emblem"
          />
        </div>

        {/* Brand Title + Discipline Subtitle */}
        <div className="space-y-2 animate-splash-text">
          <h1
            className="font-display font-extrabold text-2xl sm:text-3xl bg-clip-text text-transparent"
            style={{
              backgroundImage: 'linear-gradient(120deg, #FFF5CC 0%, #E6C15A 52%, #C49428 100%)',
            }}
          >
            تحدي 90 يوماً
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#C8D7CE]/80">
            التركيز العميق · الانضباط · التحول
          </p>
        </div>

        {/* Fine Metallic Gold Sweep Line */}
        <div className="w-36 h-[2px] rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full animate-splash-bar"
            style={{
              background: 'linear-gradient(90deg, #B68621 0%, #FFF3C4 50%, #D4AF37 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
};
