import React, { useEffect, useRef, useState } from 'react';
import { Award, Download, Share2, X } from 'lucide-react';
import {
  ChallengeKPIs,
  formatArabicFullDate,
  formatIsoDate,
  UserChallengeProfile,
} from '../types/challenge';

type MilestoneKey = 'live' | 'day7' | 'day30' | 'day60' | 'day90';

const MILESTONES: { key: MilestoneKey; label: string; badge: string; headline: string }[] = [
  {
    key: 'live',
    label: 'تقدمي الآن',
    badge: 'تقرير الإنجاز الحي',
    headline: 'مسار التركيز والتحول — 90 يوماً',
  },
  {
    key: 'day7',
    label: '7 أيام',
    badge: 'محطة الأسبوع الأول',
    headline: 'أتممتُ 7 أيام من الانضباط والوعي',
  },
  {
    key: 'day30',
    label: '30 يوماً',
    badge: 'إتمام الشهر الأول',
    headline: 'أتممتُ 30 يوماً من التطهير الرقمي',
  },
  {
    key: 'day60',
    label: '60 يوماً',
    badge: 'إتمام الشهر الثاني',
    headline: '60 يوماً من البناء والعمل العميق',
  },
  {
    key: 'day90',
    label: '90 يوماً',
    badge: 'وسام إتمام التحدي',
    headline: 'أتممتُ تحدي الـ 90 يوماً بنجاح',
  },
];

interface AchievementCardModalProps {
  open: boolean;
  profile: UserChallengeProfile;
  kpis: ChallengeKPIs;
  strongestHabitTitle: string | null;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const AchievementCardModal: React.FC<AchievementCardModalProps> = ({
  open,
  profile,
  kpis,
  strongestHabitTitle,
  onClose,
}) => {
  const [milestone, setMilestone] = useState<MilestoneKey>(() => {
    if (kpis.elapsedDays >= 90) return 'day90';
    if (kpis.elapsedDays >= 60) return 'day60';
    if (kpis.elapsedDays >= 30) return 'day30';
    if (kpis.elapsedDays >= 7) return 'day7';
    return 'live';
  });
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedMilestone = MILESTONES.find((m) => m.key === milestone) ?? MILESTONES[0];

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    // Deep editorial forest canvas gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#0B2B22');
    bgGrad.addColorStop(0.55, '#0F4435');
    bgGrad.addColorStop(1, '#0A211B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric architectural rings (subtle, refined)
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W - 140, 180, 240, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(130, H - 170, 290, 0, Math.PI * 2);
    ctx.stroke();

    // Outer inner frame
    drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 44);
    ctx.strokeStyle = 'rgba(214, 234, 225, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    // Top kicker
    ctx.fillStyle = '#6EE7B7';
    ctx.font = '600 28px "Tajawal", "Cairo", sans-serif';
    ctx.fillText(selectedMilestone.badge, W / 2, 146);

    // Main Headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 54px "Cairo", "Tajawal", sans-serif';
    ctx.fillText(selectedMilestone.headline, W / 2, 232);

    // Date subtitle
    ctx.fillStyle = 'rgba(237, 242, 238, 0.72)';
    ctx.font = '500 26px "Tajawal", sans-serif';
    ctx.fillText(
      `بداية التحدي: ${profile.startDate}  ·  ${formatArabicFullDate(formatIsoDate(new Date()))}`,
      W / 2,
      292
    );

    // Central Commitment Ring
    const cx = W / 2;
    const cy = 510;
    const r = 138;
    const pct = Math.min(100, Math.max(0, Math.round(kpis.commitmentRate)));

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 20;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (pct / 100) * Math.PI * 2);
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 72px "IBM Plex Mono", monospace';
    ctx.fillText(`${pct}%`, cx, cy + 16);

    ctx.fillStyle = '#A7F3D0';
    ctx.font = '600 26px "Tajawal", sans-serif';
    ctx.fillText('معدل الالتزام العام', cx, cy + 62);

    // 4-Metric Grid (2x2 clean cards)
    const cards = [
      {
        label: 'الأيام المنقضية',
        value: `${kpis.elapsedDays} / 90`,
        sub: 'يوم مسجّل',
      },
      {
        label: 'أطول سلسلة التزام',
        value: `${kpis.longestStreak}`,
        sub: `الحالية: ${kpis.currentStreak} يوم`,
      },
      {
        label: 'ساعات العمل العميق',
        value: `${kpis.totalDeepWorkHours} س`,
        sub: `${kpis.completedFilesCount} ملف مغلق`,
      },
      {
        label: 'المبالغ الموفّرة',
        value: `${kpis.totalSavedMad} د.م`,
        sub: `مقاطعة الهاتف: ${kpis.noSmartphoneDays} يوم`,
      },
    ];

    const cardW = 436;
    const cardH = 192;
    const startX = 92;
    const startY = 716;
    const gapX = 24;
    const gapY = 24;

    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      drawRoundedRect(ctx, x, y, cardW, cardH, 28);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = 'rgba(237, 242, 238, 0.72)';
      ctx.font = '500 25px "Tajawal", sans-serif';
      ctx.fillText(c.label, x + cardW / 2, y + 54);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 48px "IBM Plex Mono", "Cairo", sans-serif';
      ctx.fillText(c.value, x + cardW / 2, y + 120);

      ctx.fillStyle = '#6EE7B7';
      ctx.font = '500 22px "Tajawal", sans-serif';
      ctx.fillText(c.sub, x + cardW / 2, y + 162);
    });

    // Strongest Habit Highlight Footer Strip
    if (strongestHabitTitle) {
      drawRoundedRect(ctx, 92, 1148, W - 184, 78, 22);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.fill();
      ctx.fillStyle = '#D1FAE5';
      ctx.font = '600 26px "Tajawal", sans-serif';
      ctx.fillText(`أقوى عادة في التحدي: ${strongestHabitTitle.slice(0, 40)}`, W / 2, 1196);
    }

    // Bottom quiet signature
    ctx.fillStyle = 'rgba(237, 242, 238, 0.55)';
    ctx.font = '500 24px "Tajawal", sans-serif';
    ctx.fillText('تحدي 90 يوماً — التركيز العميق والتحول الشخصي', W / 2, 1272);
  }, [open, milestone, selectedMilestone, profile, kpis, strongestHabitTitle]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `challenge-90-achievement-${milestone}-${formatIsoDate(new Date())}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setShareFeedback('تم حفظ بطاقة الإنجاز بصيغة PNG على جهازك.');
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setShareFeedback(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && typeof navigator !== 'undefined' && navigator.share) {
        const file = new File([blob], 'challenge-90-achievement.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: selectedMilestone.headline,
            text: `معدل التزامي في تحدي 90 يوماً: ${Math.round(kpis.commitmentRate)}% وسلسلتي ${kpis.currentStreak} يوم.`,
            files: [file],
          });
          return;
        }
      }
      handleDownloadPng();
    } catch {
      // User cancelled share dialog
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        dir="rtl"
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 sm:p-6 space-y-4 max-h-[94vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-[#D4DCD6] dark:bg-[#31403A] rounded-full mx-auto -mt-1" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[#0F6B52] dark:text-[#34D399]" />
            <h2 className="text-base sm:text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              بطاقة الإنجاز للمشاركة والحفظ
            </h2>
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

        {/* Milestone Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-[#EEF1EC] dark:bg-[#0E1412]">
          {MILESTONES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setMilestone(m.key);
                setShareFeedback(null);
              }}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                milestone === m.key
                  ? 'bg-white dark:bg-[#24312C] text-[#0F6B52] dark:text-[#34D399] shadow-xs'
                  : 'text-[#4E5D55] dark:text-[#9EB0A6]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Live Canvas Preview */}
        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            className="w-full max-w-[320px] aspect-[4/5] rounded-2xl shadow-md border border-[#E4E7E2] dark:border-[#25312C]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B52] px-4 text-xs sm:text-sm font-semibold text-white hover:bg-[#0C5742]"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>حفظ كصورة (PNG)</span>
          </button>
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] bg-white dark:bg-[#161E1B] px-4 text-xs sm:text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>مشاركة البطاقة</span>
          </button>
        </div>

        {shareFeedback && (
          <p className="text-center text-xs font-medium text-[#0F6B52] dark:text-[#6EE7B7]">
            {shareFeedback}
          </p>
        )}
      </div>
    </div>
  );
};
