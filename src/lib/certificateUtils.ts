import { isHabitCompletedInLog } from '../hooks/useChallengeStore';
import {
  addDaysToIso,
  ChallengeDateStatus,
  ChallengeKPIs,
  DailyLog,
  formatArabicFullDate,
  formatIsoDate,
  HabitItem,
  UserChallengeProfile,
} from '../types/challenge';

export type CertificateTheme = 'obsidian-gold' | 'sapphire-gold' | 'alabaster-gold';

export interface CertificateThemePalette {
  id: CertificateTheme;
  label: string;
  isLight: boolean;
  bgStops: [string, string, string];
  glowColor: string;
  secondaryGlow: string;
  patternStroke: string;
  titleStops: [string, string, string];
  kickerColor: string;
  subtitleColor: string;
  nameColor: string;
  bodyColor: string;
  mutedColor: string;
  accentGold: string;
  panelBg: string;
  panelBorder: string;
  panelDivider: string;
  sealCore: string;
  cornerGold: string;
}

export const CERTIFICATE_THEMES: Record<CertificateTheme, CertificateThemePalette> = {
  'obsidian-gold': {
    id: 'obsidian-gold',
    label: 'الأوبسيديان والذهب',
    isLight: false,
    bgStops: ['#0A0C12', '#131722', '#07090E'],
    glowColor: 'rgba(229, 193, 88, 0.16)',
    secondaryGlow: 'rgba(212, 175, 55, 0.07)',
    patternStroke: 'rgba(229, 193, 88, 0.065)',
    titleStops: ['#FFF4C8', '#E5C158', '#C49428'],
    kickerColor: '#E8CB74',
    subtitleColor: 'rgba(236, 239, 246, 0.78)',
    nameColor: '#FFFFFF',
    bodyColor: 'rgba(232, 236, 244, 0.88)',
    mutedColor: 'rgba(199, 206, 220, 0.74)',
    accentGold: '#F2D67B',
    panelBg: 'rgba(255, 255, 255, 0.038)',
    panelBorder: 'rgba(229, 193, 88, 0.36)',
    panelDivider: 'rgba(229, 193, 88, 0.24)',
    sealCore: '#0F131D',
    cornerGold: '#E8C55C',
  },
  'sapphire-gold': {
    id: 'sapphire-gold',
    label: 'الأزرق الملكي والذهب',
    isLight: false,
    bgStops: ['#071126', '#102348', '#060E20'],
    glowColor: 'rgba(232, 196, 94, 0.15)',
    secondaryGlow: 'rgba(82, 134, 224, 0.12)',
    patternStroke: 'rgba(232, 196, 94, 0.07)',
    titleStops: ['#FFF5CC', '#E8C55C', '#C29327'],
    kickerColor: '#EBD07D',
    subtitleColor: 'rgba(229, 236, 248, 0.82)',
    nameColor: '#FFFFFF',
    bodyColor: 'rgba(226, 234, 247, 0.9)',
    mutedColor: 'rgba(191, 206, 230, 0.76)',
    accentGold: '#F5DA82',
    panelBg: 'rgba(255, 255, 255, 0.045)',
    panelBorder: 'rgba(232, 196, 94, 0.38)',
    panelDivider: 'rgba(232, 196, 94, 0.24)',
    sealCore: '#0B1A36',
    cornerGold: '#E8C55C',
  },
  'alabaster-gold': {
    id: 'alabaster-gold',
    label: 'المرمر الأبيض والذهب',
    isLight: true,
    bgStops: ['#FFFFFF', '#FAF7F0', '#F2ECDF'],
    glowColor: 'rgba(212, 175, 55, 0.11)',
    secondaryGlow: 'rgba(182, 134, 30, 0.05)',
    patternStroke: 'rgba(172, 129, 34, 0.075)',
    titleStops: ['#7B560E', '#C5972B', '#7B560E'],
    kickerColor: '#956B17',
    subtitleColor: '#434B59',
    nameColor: '#111622',
    bodyColor: '#252D3B',
    mutedColor: '#5A6373',
    accentGold: '#9A6F18',
    panelBg: 'rgba(17, 22, 34, 0.03)',
    panelBorder: 'rgba(182, 134, 30, 0.38)',
    panelDivider: 'rgba(182, 134, 30, 0.24)',
    sealCore: '#121826',
    cornerGold: '#BD8F25',
  },
};

export interface CertificateEligibility {
  isUnlocked: boolean;
  progressDays: number;
  remainingDays: number;
  progressPct: number;
  endDateIso: string;
  serialCode: string;
}

export function evaluateCertificateEligibility(params: {
  profile: UserChallengeProfile;
  dailyLogs: Record<string, DailyLog>;
  habits: HabitItem[];
  kpis: ChallengeKPIs;
  dateStatus: ChallengeDateStatus;
}): CertificateEligibility {
  const { profile, dailyLogs, habits, kpis, dateStatus } = params;
  const endDateIso = addDaysToIso(profile.startDate, 89);

  const day90Log = dailyLogs['day_90'];
  const threshold = Math.max(1, Math.ceil(Math.max(1, habits.length) * 0.5));
  const day90Done = day90Log
    ? habits.filter((h) => isHabitCompletedInLog(h, day90Log)).length
    : 0;
  const isDay90Completed = Boolean(day90Log && day90Done >= threshold);

  // Unlock strictly when the 90-day challenge is genuinely finished
  const isUnlocked =
    kpis.elapsedDays >= 90 ||
    isDay90Completed ||
    (dateStatus.phaseStatus === 'finished' && kpis.elapsedDays >= 1);

  const calendarCompleted =
    dateStatus.phaseStatus === 'finished'
      ? 90
      : dateStatus.phaseStatus === 'active'
        ? Math.max(0, dateStatus.calendarDay - 1)
        : 0;

  const progressDays = isUnlocked
    ? 90
    : Math.min(89, Math.max(kpis.elapsedDays, calendarCompleted));
  const remainingDays = Math.max(0, 90 - progressDays);
  const progressPct = Math.round((progressDays / 90) * 100);

  const seed = `${profile.startDate}-${kpis.elapsedDays}-${Math.round(kpis.commitmentRate)}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  const year = endDateIso.slice(0, 4);
  const serialCode = `CH90-${year}-${suffix}`;

  return {
    isUnlocked,
    progressDays,
    remainingDays,
    progressPct,
    endDateIso,
    serialCode,
  };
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

/**
 * Draws a mathematically mirrored precision gold corner bracket + faceted jewel
 * pointing cleanly into the corner at (x, y) with inward direction (dx, dy).
 */
function drawPrecisionCornerFiligree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  goldGrad: CanvasGradient,
  accentColor: string
) {
  ctx.save();

  // Outer bold architectural L-arm hugging the middle frame
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 5;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(x, y + dy * 102);
  ctx.lineTo(x, y);
  ctx.lineTo(x + dx * 102, y);
  ctx.stroke();

  // Stepped inner precision L-bracket
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + dx * 20, y + dy * 78);
  ctx.lineTo(x + dx * 20, y + dy * 20);
  ctx.lineTo(x + dx * 78, y + dy * 20);
  ctx.stroke();

  // Architectural 45° miter bevel
  ctx.beginPath();
  ctx.moveTo(x + dx * 20, y + dy * 48);
  ctx.lineTo(x + dx * 48, y + dy * 20);
  ctx.stroke();

  // Faceted gold corner jewel square/diamond at exact stepped vertex
  const jx = x + dx * 20;
  const jy = y + dy * 20;
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(jx, jy - 9);
  ctx.lineTo(jx + 9, jy);
  ctx.lineTo(jx, jy + 9);
  ctx.lineTo(jx - 9, jy);
  ctx.closePath();
  ctx.fill();

  // Small terminal accent dots at ends of the corner bracket
  ctx.beginPath();
  ctx.arc(x + dx * 106, y, 3.5, 0, Math.PI * 2);
  ctx.arc(x, y + dy * 106, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a refined brushed-gold midpoint clasp/finial on each of the 4 sides.
 */
function drawSideMidpointFinial(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  horizontal: boolean,
  goldGrad: CanvasGradient,
  bgColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (!horizontal) ctx.rotate(Math.PI / 2);

  // Subtle recessed backing pill so the diamond jewel sits cleanly on the border line
  ctx.fillStyle = bgColor;
  ctx.fillRect(-38, -8, 76, 16);

  // Flanking gold micro-bars
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(-14, 0);
  ctx.moveTo(14, 0);
  ctx.lineTo(34, 0);
  ctx.stroke();

  // Center jewel diamond
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 10);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the sculpted prestige Laurel Wreath & Crown Crest
 */
function drawPrestigeLaurelCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  goldGrad: CanvasGradient
) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 8, 52, Math.PI * 0.68, Math.PI * 1.24);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 8, 52, -Math.PI * 0.24, Math.PI * 0.32);
  ctx.stroke();

  ctx.fillStyle = goldGrad;
  const leafAngles = [-0.18, 0.02, 0.22, 0.42];
  for (const side of [-1, 1]) {
    leafAngles.forEach((ang, idx) => {
      const a = side === 1 ? ang : Math.PI - ang;
      const lx = Math.cos(a) * 53;
      const ly = 8 + Math.sin(a) * 53;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(a + (side === 1 ? -0.65 : 0.65));
      ctx.beginPath();
      ctx.ellipse(0, 0, 12 - idx * 0.8, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  ctx.beginPath();
  ctx.moveTo(-24, -18);
  ctx.lineTo(-29, -40);
  ctx.lineTo(-11, -28);
  ctx.lineTo(0, -47);
  ctx.lineTo(11, -28);
  ctx.lineTo(29, -40);
  ctx.lineTo(24, -18);
  ctx.closePath();
  ctx.fill();

  ctx.fillRect(-24, -12, 48, 5);

  ctx.font = '700 32px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('90', 0, 18);

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-18, 52);
  ctx.quadraticCurveTo(0, 62, 18, 52);
  ctx.stroke();

  ctx.restore();
}

/**
 * Generates an ultra-crisp 2480x1754 (A4 Landscape print quality) PNG image of the luxury certificate.
 * Uses mathematically equidistant 3-layer architectural gold borders and mirrored corner filigree.
 */
export function renderCertificateToPngDataUrl(params: {
  recipientName: string;
  personalSubtitle: string;
  theme: CertificateTheme;
  profile: UserChallengeProfile;
  kpis: ChallengeKPIs;
  eligibility: CertificateEligibility;
}): string {
  const { recipientName, personalSubtitle, theme, profile, kpis, eligibility } = params;
  const palette = CERTIFICATE_THEMES[theme] ?? CERTIFICATE_THEMES['obsidian-gold'];
  const W = 2480;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Luxury Background Canvas
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, palette.bgStops[0]);
  bg.addColorStop(0.5, palette.bgStops[1]);
  bg.addColorStop(1, palette.bgStops[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Warm Champagne Spotlight
  const glow = ctx.createRadialGradient(W / 2, H * 0.4, 80, W / 2, H * 0.4, 1020);
  glow.addColorStop(0, palette.glowColor);
  glow.addColorStop(0.55, palette.secondaryGlow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Subtle Architectural Concentric Guilloché Arcs clipped cleanly inside the inner frame
  const outerM = 62;
  const midM = 82;
  const innerM = 102;

  ctx.save();
  ctx.beginPath();
  ctx.rect(innerM, innerM, W - innerM * 2, H - innerM * 2);
  ctx.clip();
  ctx.strokeStyle = palette.patternStroke;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 10; i++) {
    const r = 180 + i * 48;
    ctx.beginPath();
    ctx.arc(innerM, innerM, r, 0, Math.PI * 0.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(W - innerM, H - innerM, r, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();

  // Metallic Gold Gradient Brush
  const goldGrad = ctx.createLinearGradient(180, 0, W - 180, H);
  goldGrad.addColorStop(0, '#FFF4C4');
  goldGrad.addColorStop(0.26, '#E4C054');
  goldGrad.addColorStop(0.52, '#B68621');
  goldGrad.addColorStop(0.78, '#F4D880');
  goldGrad.addColorStop(1, '#9A6F16');

  // 2. Mathematically Equidistant 3-Layer Architectural Gold Frame
  // Layer A: Outer Master Border
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 6;
  ctx.strokeRect(outerM, outerM, W - outerM * 2, H - outerM * 2);

  // Layer B: Middle Structural Accent Border
  ctx.strokeStyle = palette.panelBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(midM, midM, W - midM * 2, H - midM * 2);

  // Layer C: Inner Engraved Hairline Border with Chamfered Corners
  const ch = 46;
  ctx.strokeStyle = palette.panelDivider;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(innerM + ch, innerM);
  ctx.lineTo(W - innerM - ch, innerM);
  ctx.lineTo(W - innerM, innerM + ch);
  ctx.lineTo(W - innerM, H - innerM - ch);
  ctx.lineTo(W - innerM - ch, H - innerM);
  ctx.lineTo(innerM + ch, H - innerM);
  ctx.lineTo(innerM, H - innerM - ch);
  ctx.lineTo(innerM, innerM + ch);
  ctx.closePath();
  ctx.stroke();

  // 4 Precision Mirrored Corner Filigrees hugging all 4 corners cleanly
  drawPrecisionCornerFiligree(ctx, midM, midM, 1, 1, goldGrad, palette.cornerGold);
  drawPrecisionCornerFiligree(ctx, W - midM, midM, -1, 1, goldGrad, palette.cornerGold);
  drawPrecisionCornerFiligree(ctx, midM, H - midM, 1, -1, goldGrad, palette.cornerGold);
  drawPrecisionCornerFiligree(ctx, W - midM, H - midM, -1, -1, goldGrad, palette.cornerGold);

  // 4 Side-Edge Midpoint Gold Finials (Top, Bottom, Left, Right)
  drawSideMidpointFinial(ctx, W / 2, midM, true, goldGrad, palette.bgStops[1]);
  drawSideMidpointFinial(ctx, W / 2, H - midM, true, goldGrad, palette.bgStops[1]);
  drawSideMidpointFinial(ctx, midM, H / 2, false, goldGrad, palette.bgStops[1]);
  drawSideMidpointFinial(ctx, W - midM, H / 2, false, goldGrad, palette.bgStops[1]);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  // 3. Sculpted Laurel & Crown Crest
  drawPrestigeLaurelCrown(ctx, W / 2, 224, goldGrad);

  // Top Ceremonial Kicker
  ctx.fillStyle = palette.kickerColor;
  ctx.font = '500 30px "Alexandria", sans-serif';
  ctx.fillText('وثيقة إنجاز وتميّز شخصي  ·  منظومة التحول الشاملة', W / 2, 326);

  // 4. Main Display Title in Brushed Gold
  const titleGrad = ctx.createLinearGradient(W * 0.25, 360, W * 0.75, 465);
  titleGrad.addColorStop(0, palette.titleStops[0]);
  titleGrad.addColorStop(0.5, palette.titleStops[1]);
  titleGrad.addColorStop(1, palette.titleStops[2]);
  ctx.fillStyle = titleGrad;
  ctx.font = '800 104px "Alexandria", sans-serif';
  ctx.fillText('شهادة إكمال التحدي', W / 2, 442);

  // Sub-headline
  ctx.fillStyle = palette.subtitleColor;
  ctx.font = '400 33px "Readex Pro", "Alexandria", sans-serif';
  ctx.fillText('تُمنح هذه الشهادة التقديرية فخراً واعتزازاً إلى', W / 2, 526);

  // 5. Recipient Name Showcase
  const safeName = recipientName.trim() || 'البطل المتمّ لتحدي 90 يوماً';
  ctx.fillStyle = palette.nameColor;
  ctx.font = '700 114px "Amiri", "Alexandria", serif';
  ctx.fillText(safeName, W / 2, 668);

  // Tapered Gold Line Under Name
  const lineGrad = ctx.createLinearGradient(W / 2 - 460, 0, W / 2 + 460, 0);
  lineGrad.addColorStop(0, 'rgba(229, 193, 88, 0)');
  lineGrad.addColorStop(0.25, '#D4AF37');
  lineGrad.addColorStop(0.5, '#FFF2C0');
  lineGrad.addColorStop(0.75, '#D4AF37');
  lineGrad.addColorStop(1, 'rgba(229, 193, 88, 0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(W / 2 - 460, 712, 920, 3.5);

  if (personalSubtitle.trim()) {
    ctx.fillStyle = palette.kickerColor;
    ctx.font = '600 31px "Alexandria", sans-serif';
    ctx.fillText(personalSubtitle.trim(), W / 2, 770);
  }

  // 6. Citation Prose
  const citationY = personalSubtitle.trim() ? 842 : 808;
  ctx.fillStyle = palette.bodyColor;
  ctx.font = '400 35px "Readex Pro", "Alexandria", sans-serif';
  ctx.fillText(
    'تقديراً لانضباطه الاستثنائي وإتمامه رحلة التسعين يوماً بنجاح تام في التركيز العميق،',
    W / 2,
    citationY
  );
  ctx.fillText(
    'التطهير الرقمي، وبناء عادات مستدامة لصحة العين والذهن والانضباط المالي.',
    W / 2,
    citationY + 56
  );

  // 7. 4 Verified Achievement Metrics Strip
  const stripY = 994;
  const stripW = 1920;
  const stripH = 216;
  const stripX = (W - stripW) / 2;

  drawRoundedRect(ctx, stripX, stripY, stripW, stripH, 26);
  ctx.fillStyle = palette.panelBg;
  ctx.fill();
  ctx.strokeStyle = palette.panelBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  const metrics = [
    { label: 'معدل الالتزام العام', value: `${kpis.commitmentRate.toFixed(1)}%` },
    { label: 'ساعات العمل العميق', value: `${kpis.totalDeepWorkHours} س` },
    { label: 'أطول سلسلة متواصلة', value: `${kpis.longestStreak} يوم` },
    { label: 'الملفات والوفورات', value: `${kpis.completedFilesCount} ملف · ${kpis.totalSavedMad} د.م` },
  ];

  const colW = stripW / 4;
  metrics.forEach((m, idx) => {
    const cx = stripX + stripW - (idx + 0.5) * colW;
    if (idx > 0) {
      const divX = stripX + stripW - idx * colW;
      ctx.strokeStyle = palette.panelDivider;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(divX, stripY + 40);
      ctx.lineTo(divX, stripY + stripH - 40);
      ctx.stroke();
    }

    ctx.fillStyle = palette.mutedColor;
    ctx.font = '500 27px "Readex Pro", sans-serif';
    ctx.fillText(m.label, cx, stripY + 74);

    ctx.fillStyle = palette.accentGold;
    ctx.font = '700 44px "IBM Plex Mono", "Alexandria", sans-serif';
    ctx.fillText(m.value, cx, stripY + 152);
  });

  // 8. Footer: Dates (Right), Metallic Gold Seal with Ribbons (Center), Serial (Left)
  const footerY = 1418;

  ctx.save();
  ctx.translate(W / 2, footerY);

  const ribbonGrad = ctx.createLinearGradient(-70, 50, 70, 155);
  ribbonGrad.addColorStop(0, '#D4AF37');
  ribbonGrad.addColorStop(1, '#8C6214');
  ctx.fillStyle = ribbonGrad;
  ctx.beginPath();
  ctx.moveTo(-44, 54);
  ctx.lineTo(-72, 146);
  ctx.lineTo(-32, 128);
  ctx.lineTo(-10, 150);
  ctx.lineTo(0, 68);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(44, 54);
  ctx.lineTo(72, 146);
  ctx.lineTo(32, 128);
  ctx.lineTo(10, 150);
  ctx.lineTo(0, 68);
  ctx.closePath();
  ctx.fill();

  const sealGrad = ctx.createRadialGradient(-26, -26, 10, 0, 0, 118);
  sealGrad.addColorStop(0, '#FFF4C8');
  sealGrad.addColorStop(0.42, '#E2BD52');
  sealGrad.addColorStop(0.84, '#A3761B');
  sealGrad.addColorStop(1, '#755310');

  ctx.beginPath();
  ctx.arc(0, 0, 112, 0, Math.PI * 2);
  ctx.fillStyle = sealGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 99, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 245, 206, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.fillStyle = palette.sealCore;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#F6DF96';
  ctx.stroke();

  ctx.fillStyle = '#FAE7A5';
  ctx.font = '700 46px "IBM Plex Mono", sans-serif';
  ctx.fillText('90', 0, 8);
  ctx.font = '600 23px "Alexandria", sans-serif';
  ctx.fillText('وسام الإتقان', 0, 44);
  ctx.restore();

  // Right Block: Dates
  const rightX = W - 490;
  ctx.fillStyle = palette.mutedColor;
  ctx.font = '500 25px "Readex Pro", sans-serif';
  ctx.fillText('فترة التحدي المعتمدة', rightX, footerY - 36);
  ctx.fillStyle = palette.nameColor;
  ctx.font = '600 29px "IBM Plex Mono", sans-serif';
  ctx.fillText(`${profile.startDate}  →  ${eligibility.endDateIso}`, rightX, footerY + 12);
  ctx.fillStyle = palette.kickerColor;
  ctx.font = '400 23px "Readex Pro", sans-serif';
  ctx.fillText(`تاريخ الإصدار: ${formatArabicFullDate(formatIsoDate(new Date()))}`, rightX, footerY + 56);

  // Left Block: Verification Serial
  const leftX = 490;
  ctx.fillStyle = palette.mutedColor;
  ctx.font = '500 25px "Readex Pro", sans-serif';
  ctx.fillText('الرقم المرجعي للشهادة', leftX, footerY - 36);
  ctx.fillStyle = palette.nameColor;
  ctx.font = '700 31px "IBM Plex Mono", sans-serif';
  ctx.fillText(eligibility.serialCode, leftX, footerY + 12);
  ctx.fillStyle = palette.kickerColor;
  ctx.font = '500 25px "Alexandria", sans-serif';
  ctx.fillText('تحدي 90 يوماً — التركيز والتحول', leftX, footerY + 56);

  return canvas.toDataURL('image/png', 1.0);
}
