import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Lock,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CERTIFICATE_THEMES,
  CertificateTheme,
  evaluateCertificateEligibility,
  renderCertificateToPngDataUrl,
} from '../lib/certificateUtils';
import {
  ChallengeDateStatus,
  ChallengeKPIs,
  DailyLog,
  formatArabicFullDate,
  formatIsoDate,
  HabitItem,
  UserChallengeProfile,
} from '../types/challenge';

const CERT_HOLDER_STORAGE_KEY = 'challenge_90_certificate_holder_v1';

interface CertificateHolderPrefs {
  recipientName: string;
  personalSubtitle: string;
  theme: CertificateTheme;
}

function parseValidTheme(value: unknown): CertificateTheme {
  if (value === 'obsidian-gold' || value === 'sapphire-gold' || value === 'alabaster-gold') {
    return value;
  }
  return 'obsidian-gold';
}

function loadHolderPrefs(): CertificateHolderPrefs {
  try {
    const raw = localStorage.getItem(CERT_HOLDER_STORAGE_KEY);
    if (!raw) {
      return {
        recipientName: '',
        personalSubtitle: '',
        theme: 'obsidian-gold',
      };
    }
    const parsed = JSON.parse(raw) as Partial<CertificateHolderPrefs>;
    return {
      recipientName: typeof parsed.recipientName === 'string' ? parsed.recipientName : '',
      personalSubtitle:
        typeof parsed.personalSubtitle === 'string' ? parsed.personalSubtitle : '',
      theme: parseValidTheme(parsed.theme),
    };
  } catch {
    return {
      recipientName: '',
      personalSubtitle: '',
      theme: 'obsidian-gold',
    };
  }
}

interface CompletionCertificateModalProps {
  open: boolean;
  profile: UserChallengeProfile;
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  kpis: ChallengeKPIs;
  dateStatus: ChallengeDateStatus;
  onClose: () => void;
}

const THEME_ORDER: CertificateTheme[] = ['obsidian-gold', 'sapphire-gold', 'alabaster-gold'];

export const CompletionCertificateModal: React.FC<CompletionCertificateModalProps> = ({
  open,
  profile,
  dailyLogs,
  habits,
  kpis,
  dateStatus,
  onClose,
}) => {
  const [prefs, setPrefs] = useState<CertificateHolderPrefs>(() => loadHolderPrefs());
  const [feedback, setFeedback] = useState<string | null>(null);

  const eligibility = useMemo(
    () =>
      evaluateCertificateEligibility({
        profile,
        dailyLogs,
        habits,
        kpis,
        dateStatus,
      }),
    [profile, dailyLogs, habits, kpis, dateStatus]
  );

  const updatePrefs = (patch: Partial<CertificateHolderPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(CERT_HOLDER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (!open) return null;

  const palette = CERTIFICATE_THEMES[prefs.theme];
  const isLight = palette.isLight;
  const issueDateArabic = formatArabicFullDate(formatIsoDate(new Date()));
  const canPrintNow = eligibility.isUnlocked && prefs.recipientName.trim().length >= 2;

  const handlePrint = () => {
    if (!eligibility.isUnlocked) return;
    if (prefs.recipientName.trim().length < 2) {
      setFeedback('يرجى كتابة اسمك الكامل أولاً ليظهر على الشهادة قبل الطباعة.');
      return;
    }
    setFeedback(null);
    window.print();
  };

  const handleDownloadHighRes = () => {
    if (!eligibility.isUnlocked) return;
    if (prefs.recipientName.trim().length < 2) {
      setFeedback('يرجى كتابة اسمك الكامل أولاً قبل حفظ نسخة الطباعة.');
      return;
    }
    const dataUrl = renderCertificateToPngDataUrl({
      recipientName: prefs.recipientName,
      personalSubtitle: prefs.personalSubtitle,
      theme: prefs.theme,
      profile,
      kpis,
      eligibility,
    });
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `shahaada-90-days-${eligibility.serialCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setFeedback('تم تحميل الشهادة بدقة طباعة A4 فائقة (PNG) على جهازك.');
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        dir="rtl"
        className="w-full max-w-5xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#141C19] border border-[#E4E7E2] dark:border-[#26342E] p-4 sm:p-6 space-y-5 max-h-[95vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FFF0BC] via-[#DFB748] to-[#9E7219] text-[#0D1018] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                شهادة إكمال تحدي الـ 90 يوماً
              </h2>
              <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                {eligibility.isUnlocked
                  ? 'مفتوحة الآن — اكتب اسمك الكامل واطبع شهادتك الفخرية بجودة A4'
                  : 'معاينة حصرية للشهادة — يُفتح إدخال الاسم والطباعة تلقائياً عند إتمام اليوم 90'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3 Luxury Palette Selector */}
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF1EC] dark:bg-[#0D1311]">
              {THEME_ORDER.map((themeId) => {
                const item = CERTIFICATE_THEMES[themeId];
                const active = prefs.theme === themeId;
                const activeClass =
                  themeId === 'obsidian-gold'
                    ? 'bg-[#121622] text-[#F5DC87] shadow-xs'
                    : themeId === 'sapphire-gold'
                      ? 'bg-[#0F2246] text-[#F5DC87] shadow-xs'
                      : 'bg-[#FAF6EC] text-[#8A6314] shadow-xs';
                return (
                  <button
                    key={themeId}
                    type="button"
                    onClick={() => updatePrefs({ theme: themeId })}
                    className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                      active ? activeClass : 'text-[#4E5D55] dark:text-[#9EB0A6]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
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
        </div>

        {/* ============================================================ */}
        {/* THE LUXURY MODERN GOLD CERTIFICATE STAGE (Printable A4)      */}
        {/* ============================================================ */}
        <div className="w-full overflow-x-auto pb-1">
          <div
            id="printable-certificate-stage"
            dir="rtl"
            className="relative w-full min-w-[660px] aspect-[297/210] rounded-2xl overflow-hidden select-none shadow-2xl"
            style={{
              background: `linear-gradient(135deg, ${palette.bgStops[0]} 0%, ${palette.bgStops[1]} 50%, ${palette.bgStops[2]} 100%)`,
              color: palette.nameColor,
            }}
          >
            {/* Warm Champagne Radial Spotlight */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(ellipse 68% 54% at 50% 40%, ${palette.glowColor}, ${palette.secondaryGlow} 52%, transparent 76%)`,
              }}
            />

            {/* Subtle Modern Architectural Concentric Silk-Wave Guilloché (Corners Only) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1188 840"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <g fill="none" stroke={palette.patternStroke} strokeWidth="0.9">
                {[120, 146, 172, 198, 224, 250, 276, 302, 328, 354].map((r) => (
                  <React.Fragment key={r}>
                    <circle cx="0" cy="0" r={r} />
                    <circle cx="1188" cy="840" r={r} />
                  </React.Fragment>
                ))}
              </g>
            </svg>

            {/* Double Architectural Metallic Gold Frame */}
            <div
              className="absolute inset-[2.8%] pointer-events-none"
              style={{
                border: '2px solid transparent',
                borderImage:
                  'linear-gradient(135deg, #FFF2C0 0%, #DFB948 30%, #A97B1C 62%, #F4DA84 100%) 1',
              }}
            />
            <div
              className="absolute inset-[4.2%] pointer-events-none"
              style={{
                border: `1px solid ${palette.panelBorder}`,
              }}
            />

            {/* 4 Precision Architectural Gold Corner Bevels */}
            {[
              'top-[4.2%] right-[4.2%]',
              'top-[4.2%] left-[4.2%] -scale-x-100',
              'bottom-[4.2%] right-[4.2%] -scale-y-100',
              'bottom-[4.2%] left-[4.2%] -scale-x-100 -scale-y-100',
            ].map((pos, idx) => (
              <svg
                key={idx}
                aria-hidden="true"
                viewBox="0 0 64 64"
                className={`absolute ${pos} w-[5.8%] max-w-[46px] aspect-square pointer-events-none`}
              >
                <path d="M62 2 H2 V62" fill="none" stroke={palette.cornerGold} strokeWidth="3.2" />
                <path
                  d="M46 14 H14 V46"
                  fill="none"
                  stroke={palette.cornerGold}
                  strokeWidth="1.4"
                  opacity="0.82"
                />
                <line
                  x1="14"
                  y1="26"
                  x2="26"
                  y2="14"
                  stroke={palette.cornerGold}
                  strokeWidth="1.4"
                  opacity="0.82"
                />
              </svg>
            ))}

            {/* Inner Ceremonial Content Layout */}
            <div className="relative z-10 h-full w-full px-[8%] py-[5.8%] flex flex-col justify-between text-center">
              {/* Top Section: Sculpted Laurel Wreath & Royal Crown Crest (No Star!) */}
              <div className="flex flex-col items-center space-y-[1.2%]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 140 96"
                  className="w-[10.8%] min-w-[78px] max-w-[116px] h-auto drop-shadow-sm"
                >
                  <defs>
                    <linearGradient id="laurel-crown-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFF4C8" />
                      <stop offset="40%" stopColor="#E4BE52" />
                      <stop offset="75%" stopColor="#B48520" />
                      <stop offset="100%" stopColor="#F6DE8A" />
                    </linearGradient>
                  </defs>

                  {/* Minimal Sculpted Crown */}
                  <path
                    d="M52 28 L47 12 L61 21 L70 7 L79 21 L93 12 L88 28 Z"
                    fill="url(#laurel-crown-gold)"
                  />
                  <rect x="52" y="31" width="36" height="3.2" rx="1.6" fill="url(#laurel-crown-gold)" />

                  {/* Left Laurel Branch */}
                  <path
                    d="M53 84 C32 76 24 56 32 36"
                    fill="none"
                    stroke="url(#laurel-crown-gold)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <g fill="url(#laurel-crown-gold)">
                    <ellipse cx="28" cy="43" rx="6.5" ry="2.6" transform="rotate(-38 28 43)" />
                    <ellipse cx="26" cy="55" rx="7" ry="2.7" transform="rotate(-14 26 55)" />
                    <ellipse cx="30" cy="67" rx="6.8" ry="2.7" transform="rotate(14 30 67)" />
                    <ellipse cx="39" cy="77" rx="6.2" ry="2.5" transform="rotate(34 39 77)" />
                    <ellipse cx="37" cy="47" rx="5.2" ry="2.1" transform="rotate(24 37 47)" opacity="0.88" />
                    <ellipse cx="36" cy="59" rx="5.5" ry="2.2" transform="rotate(42 36 59)" opacity="0.88" />
                  </g>

                  {/* Right Laurel Branch (Mirrored) */}
                  <path
                    d="M87 84 C108 76 116 56 108 36"
                    fill="none"
                    stroke="url(#laurel-crown-gold)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                  <g fill="url(#laurel-crown-gold)">
                    <ellipse cx="112" cy="43" rx="6.5" ry="2.6" transform="rotate(38 112 43)" />
                    <ellipse cx="114" cy="55" rx="7" ry="2.7" transform="rotate(14 114 55)" />
                    <ellipse cx="110" cy="67" rx="6.8" ry="2.7" transform="rotate(-14 110 67)" />
                    <ellipse cx="101" cy="77" rx="6.2" ry="2.5" transform="rotate(-34 101 77)" />
                    <ellipse cx="103" cy="47" rx="5.2" ry="2.1" transform="rotate(-24 103 47)" opacity="0.88" />
                    <ellipse cx="104" cy="59" rx="5.5" ry="2.2" transform="rotate(-42 104 59)" opacity="0.88" />
                  </g>

                  {/* Prestige '90' Monogram */}
                  <text
                    x="70"
                    y="67"
                    textAnchor="middle"
                    fill="url(#laurel-crown-gold)"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="700"
                    fontSize="26"
                  >
                    90
                  </text>

                  {/* Subtle Base Tie */}
                  <path
                    d="M55 85 Q70 92 85 85"
                    fill="none"
                    stroke="url(#laurel-crown-gold)"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>

                <p
                  className="font-display font-medium text-[clamp(10px,1.2vw,13.5px)]"
                  style={{ color: palette.kickerColor }}
                >
                  وثيقة إنجاز وتميّز شخصي · منظومة التحول الشاملة (90 يوماً)
                </p>

                <h1
                  className="font-display font-extrabold text-[clamp(26px,4.1vw,48px)] leading-[1.18] bg-clip-text text-transparent"
                  style={{
                    backgroundImage: `linear-gradient(120deg, ${palette.titleStops[0]} 0%, ${palette.titleStops[1]} 48%, ${palette.titleStops[2]} 100%)`,
                  }}
                >
                  شهادة إكمال التحدي
                </h1>

                <p
                  className="font-sans font-normal text-[clamp(11px,1.35vw,15px)]"
                  style={{ color: palette.subtitleColor }}
                >
                  تُمنح هذه الشهادة التقديرية فخراً واعتزازاً إلى
                </p>
              </div>

              {/* Center Section: Calligraphic Recipient Name + Tapered Gold Rule + Citation */}
              <div className="flex flex-col items-center space-y-[1.5%] my-auto">
                <div className="w-full max-w-[78%] flex flex-col items-center">
                  {eligibility.isUnlocked ? (
                    <p
                      className="font-ceremonial font-bold text-[clamp(28px,4.6vw,54px)] leading-[1.25] truncate max-w-full px-3"
                      style={{ color: palette.nameColor }}
                    >
                      {prefs.recipientName.trim() || 'اكتب اسمك الكامل أدناه'}
                    </p>
                  ) : (
                    <div className="flex items-center justify-center gap-2.5 py-1">
                      <Lock
                        className="w-5 h-5 shrink-0"
                        style={{ color: palette.kickerColor }}
                      />
                      <p
                        className="font-ceremonial font-bold text-[clamp(22px,3.2vw,38px)] leading-[1.25]"
                        style={{ color: palette.kickerColor }}
                      >
                        يُنقَش اسمك هنا فور إتمام اليوم 90
                      </p>
                    </div>
                  )}

                  {/* Tapered Metallic Gold Hairline Divider */}
                  <div
                    aria-hidden="true"
                    className="w-[72%] h-[2px] mt-1.5"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, #D4AF37 24%, #FFF3C4 50%, #D4AF37 76%, transparent 100%)',
                    }}
                  />

                  {eligibility.isUnlocked && prefs.personalSubtitle.trim() && (
                    <p
                      className="mt-1.5 font-display font-semibold text-[clamp(11px,1.35vw,15px)]"
                      style={{ color: palette.kickerColor }}
                    >
                      {prefs.personalSubtitle.trim()}
                    </p>
                  )}
                </div>

                <p
                  className="max-w-[78%] font-sans font-normal text-[clamp(10.5px,1.3vw,14.5px)] leading-[1.75]"
                  style={{ color: palette.bodyColor }}
                >
                  تقديراً لانضباطه الاستثنائي وإتمامه رحلة التسعين يوماً بنجاح تام في التركيز العميق،
                  التطهير الرقمي، وبناء عادات مستدامة لصحة العين والذهن والانضباط المالي.
                </p>

                {/* 4 Verified Real Achievement Metrics Strip */}
                <div
                  className="w-full max-w-[88%] rounded-xl grid grid-cols-4 py-[1.6%] px-2"
                  style={{
                    backgroundColor: palette.panelBg,
                    border: `1px solid ${palette.panelBorder}`,
                  }}
                >
                  {[
                    { label: 'معدل الالتزام العام', value: `${kpis.commitmentRate.toFixed(1)}%` },
                    { label: 'ساعات العمل العميق', value: `${kpis.totalDeepWorkHours} س` },
                    { label: 'أطول سلسلة التزام', value: `${kpis.longestStreak} يوم` },
                    {
                      label: 'الملفات والوفورات',
                      value: `${kpis.completedFilesCount} ملف · ${kpis.totalSavedMad} د.م`,
                      compact: true,
                    },
                  ].map((metric, idx) => (
                    <div
                      key={metric.label}
                      className="px-2 space-y-0.5"
                      style={{
                        borderRight: idx === 0 ? 'none' : `1px solid ${palette.panelDivider}`,
                      }}
                    >
                      <span
                        className="block text-[clamp(9px,1vw,11.5px)]"
                        style={{ color: palette.mutedColor }}
                      >
                        {metric.label}
                      </span>
                      <span
                        className={`block font-mono font-bold tabular-nums ${
                          metric.compact
                            ? 'text-[clamp(12px,1.65vw,19px)]'
                            : 'text-[clamp(14px,2vw,22px)]'
                        }`}
                        style={{ color: palette.accentGold }}
                      >
                        {metric.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Ceremonial Footer: Dates | Embossed Gold Ribbon Seal | Verification Serial */}
              <div className="grid grid-cols-3 items-center gap-3 pt-[1%]">
                {/* Right Column: Challenge Span */}
                <div className="text-right space-y-0.5">
                  <p
                    className="text-[clamp(8.5px,0.95vw,11px)]"
                    style={{ color: palette.mutedColor }}
                  >
                    فترة التحدي المعتمدة
                  </p>
                  <p
                    dir="ltr"
                    className="text-right font-mono font-semibold tabular-nums text-[clamp(10px,1.2vw,13.5px)]"
                    style={{ color: palette.nameColor }}
                  >
                    {profile.startDate} → {eligibility.endDateIso}
                  </p>
                  <p
                    className="text-[clamp(8.5px,0.95vw,11px)]"
                    style={{ color: palette.kickerColor }}
                  >
                    تاريخ الإصدار: {issueDateArabic}
                  </p>
                </div>

                {/* Center Column: Embossed Metallic Gold Foil Seal with Dual Ribbons */}
                <div className="flex justify-center">
                  <svg
                    aria-label="ختم وسام الإتقان 90 يوماً"
                    viewBox="0 0 130 144"
                    className="w-[46%] min-w-[68px] max-w-[96px] h-auto drop-shadow-md"
                  >
                    <defs>
                      <radialGradient id="gold-medallion-v2" cx="35%" cy="30%" r="70%">
                        <stop offset="0%" stopColor="#FFF6CC" />
                        <stop offset="44%" stopColor="#E2BD52" />
                        <stop offset="84%" stopColor="#A2751B" />
                        <stop offset="100%" stopColor="#72500F" />
                      </radialGradient>
                      <linearGradient id="gold-ribbon-v2" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#DFB948" />
                        <stop offset="100%" stopColor="#8E6415" />
                      </linearGradient>
                    </defs>

                    {/* Dual Gold Silk Ribbon Tails */}
                    <polygon
                      points="42,88 26,138 48,128 60,140 64,94"
                      fill="url(#gold-ribbon-v2)"
                    />
                    <polygon
                      points="88,88 104,138 82,128 70,140 66,94"
                      fill="url(#gold-ribbon-v2)"
                    />

                    {/* Outer Solid Metallic Disc */}
                    <circle cx="65" cy="58" r="52" fill="url(#gold-medallion-v2)" />
                    <circle
                      cx="65"
                      cy="58"
                      r="46"
                      fill="none"
                      stroke="#FFF5CC"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx="65"
                      cy="58"
                      r="39"
                      fill={palette.sealCore}
                      stroke="#F6DF96"
                      strokeWidth="2"
                    />
                    <text
                      x="65"
                      y="56"
                      textAnchor="middle"
                      fill="#FAF0C2"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="700"
                      fontSize="23"
                    >
                      90
                    </text>
                    <text
                      x="65"
                      y="74"
                      textAnchor="middle"
                      fill="#EED27E"
                      fontFamily="Alexandria, sans-serif"
                      fontWeight="600"
                      fontSize="10"
                    >
                      وسام الإتقان
                    </text>
                  </svg>
                </div>

                {/* Left Column: Verification Serial */}
                <div className="text-left space-y-0.5">
                  <p
                    className="text-[clamp(8.5px,0.95vw,11px)]"
                    style={{ color: palette.mutedColor }}
                  >
                    الرقم المرجعي للشهادة
                  </p>
                  <p
                    dir="ltr"
                    className="text-left font-mono font-bold tabular-nums text-[clamp(10px,1.25vw,14px)]"
                    style={{ color: palette.nameColor }}
                  >
                    {eligibility.serialCode}
                  </p>
                  <p
                    className="text-[clamp(8.5px,0.95vw,11px)] font-display font-medium"
                    style={{ color: palette.kickerColor }}
                  >
                    تحدي 90 يوماً — التركيز والتحول
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* LOCKED VS UNLOCKED CONTROLS PANEL                            */}
        {/* ============================================================ */}
        {!eligibility.isUnlocked ? (
          <div className="rounded-2xl border border-[#EAD5A6] dark:border-[#4C3A18] bg-[#FDF8EE] dark:bg-[#221A0D] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FDE68A]/75 dark:bg-[#4A3714] text-[#92400E] dark:text-[#FCD34D] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#92400E] dark:text-[#FCD34D]">
                    إدخال الاسم والطباعة مقفلان حتى إتمام تحدي الـ 90 يوماً
                  </p>
                  <p className="text-xs text-[#785A26] dark:text-[#D6B97D] leading-relaxed">
                    هذه الشهادة مخصصة لمن يُتمّ الرحلة كاملة بثبات — تبقّى لك{' '}
                    <strong className="font-mono">{eligibility.remainingDays}</strong> يوماً لفتح كتابة اسمك وطباعة شهادتك الفخرية.
                  </p>
                </div>
              </div>
              <span className="font-mono tabular-nums text-sm font-bold text-[#92400E] dark:text-[#FCD34D]">
                {eligibility.progressDays} / 90 يوم ({eligibility.progressPct}%)
              </span>
            </div>

            {/* Gold Progress Track */}
            <div className="h-2.5 w-full rounded-full bg-[#EFE0BE] dark:bg-[#3A2C11] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#D4AF37] to-[#B45309] transition-all duration-500"
                style={{ width: `${Math.max(3, eligibility.progressPct)}%` }}
              />
            </div>

            {/* Locked Preview Form Controls (Visibly Disabled) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1 opacity-65">
              <input
                type="text"
                disabled
                value=""
                placeholder="يُفتح حقل الاسم تلقائياً عند إتمام اليوم 90..."
                aria-label="حقل الاسم مقفل حتى إتمام التحدي"
                className="sm:col-span-6 min-h-[46px] rounded-xl bg-white/80 dark:bg-[#161E1B]/80 border border-[#D9C79E] dark:border-[#4A3A1B] px-3.5 text-sm text-[#6C7A72] cursor-not-allowed"
              />
              <button
                type="button"
                disabled
                className="sm:col-span-3 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E741E]/40 text-[#5D4310] dark:text-[#D6B97D] text-xs sm:text-sm font-semibold cursor-not-allowed"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>طباعة A4</span>
              </button>
              <button
                type="button"
                disabled
                className="sm:col-span-3 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D9C79E] dark:border-[#4A3A1B] text-[#785A26] dark:text-[#D6B97D] text-xs sm:text-sm font-semibold cursor-not-allowed"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>حفظ للطباعة</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#C3E3D6] dark:border-[#224A3C] bg-[#F5FBF8] dark:bg-[#111E19] p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E6F3EE] dark:bg-[#163228] text-[#0F6B52] dark:text-[#34D399] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#0F6B52] dark:text-[#6EE7B7] inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>مبارك لك إتمام تحدي الـ 90 يوماً بنجاح!</span>
                </p>
                <p className="text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                  أدخل اسمك الكامل كما تحب أن يُنقش على شهادتك ثم اطبعها مباشرة بمقاس A4 أفقي أو احفظها بدقة طباعة فائقة.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="block text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE]">
                  الاسم الكامل على الشهادة *
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={prefs.recipientName}
                  onChange={(e) => {
                    updatePrefs({ recipientName: e.target.value });
                    setFeedback(null);
                  }}
                  placeholder="مثال: أحمد المنصوري"
                  className="w-full min-h-[46px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#C3E3D6] dark:border-[#224A3C] px-3.5 text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#D4AF37]"
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                  عبارة فخر أو صفة شخصية (اختياري)
                </span>
                <input
                  type="text"
                  maxLength={70}
                  value={prefs.personalSubtitle}
                  onChange={(e) => updatePrefs({ personalSubtitle: e.target.value })}
                  placeholder="مثال: دفعة التركيز العميق والتحول الشخصي"
                  className="w-full min-h-[46px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#D4AF37]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handlePrint}
                disabled={!canPrintNow}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#C89F2E] via-[#D4AF37] to-[#B0831F] px-5 text-sm font-bold text-[#0B0F17] hover:opacity-95 disabled:opacity-45 transition-opacity"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>طباعة الشهادة (A4 أفقي)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadHighRes}
                disabled={!canPrintNow}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B52] px-5 text-sm font-semibold text-white hover:bg-[#0C5742] disabled:opacity-45 transition-opacity"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>تحميل نسخة طباعة فائقة (HD PNG)</span>
              </button>
            </div>

            {feedback && (
              <p className="text-xs font-medium text-[#0F6B52] dark:text-[#6EE7B7]">{feedback}</p>
            )}

            {isLight && (
              <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
                نمط «المرمر الأبيض والذهب» مثالي للطباعة الاحترافية على الورق المقوّى الأبيض بأقل استهلاك للحبر.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
