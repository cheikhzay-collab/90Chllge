import {
  formatDurationArabic,
  formatMad,
  SAVINGS_SCENARIOS,
  SavingsEvaluation,
  SavingsSheetData,
} from './savingsSheet';
import { formatArabicFullDate, formatIsoDate } from '../types/challenge';

const PRINT_IFRAME_ID = 'savings-sheet-print-iframe';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getScenarioTitle(data: SavingsSheetData, evalResult: SavingsEvaluation): string {
  if (data.scenario === 'custom') {
    return `مخصص (${evalResult.activeSavePct}% ادخار / ${evalResult.activePersonalPct}% شخصي)`;
  }
  const found = SAVINGS_SCENARIOS.find((s) => s.id === data.scenario);
  return found
    ? `${found.label} (${found.savePct}% ادخار / ${found.personalPct}% شخصي)`
    : `متوازن (${evalResult.activeSavePct}% ادخار)`;
}

function buildSavingsSheetHtml(
  data: SavingsSheetData,
  evalResult: SavingsEvaluation
): string {
  const todayIso = formatIsoDate(new Date());
  const todayArabic = formatArabicFullDate(todayIso);
  const scenarioTitle = getScenarioTitle(data, evalResult);

  const healthBadgeColor =
    evalResult.healthStatus === 'excellent' || evalResult.healthStatus === 'good'
      ? { bg: '#E6F4EF', border: '#B7DFD1', text: '#0F6B52' }
      : evalResult.healthStatus === 'deficit'
        ? { bg: '#FEECEC', border: '#F5C2C2', text: '#B42318' }
        : { bg: '#FEF5E6', border: '#F3D6A4', text: '#B45309' };

  const expenseRowsHtml =
    data.expenses.length === 0
      ? `<tr><td colspan="3" style="text-align:center;color:#6C7A72;padding:12px;">لا توجد بنود مصروفات مضافة</td></tr>`
      : data.expenses
          .map(
            (exp) => `
          <tr>
            <td style="font-weight:600;color:#16201B;">${escapeHtml(exp.title)}</td>
            <td style="color:#6C7A72;font-size:11px;">${exp.kind === 'essential' ? 'ضروري ثابت' : 'التزام / قسط'}</td>
            <td class="num" style="font-weight:700;color:#16201B;">${formatMad(exp.amount)} د.م</td>
          </tr>`
          )
          .join('');

  const projectionRowsHtml = evalResult.projections
    .map(
      (row) => `
        <tr class="${row.months === 12 || row.months === 60 ? 'row-highlight' : ''}">
          <td style="font-weight:700;color:#16201B;">${escapeHtml(row.label)}</td>
          <td class="num" style="font-weight:800;color:#0F6B52;background:#F2FAF7;">${formatMad(row.totalWithInitial)} د.م</td>
          <td class="num">${formatMad(row.comfortableTotal)} د.م</td>
          <td class="num">${formatMad(row.balancedTotal)} د.م</td>
          <td class="num">${formatMad(row.strictTotal)} د.م</td>
        </tr>`
    )
    .join('');

  const goalSummaryText =
    data.targetGoalAmount <= 0
      ? 'غير محدد'
      : evalResult.monthsToTargetGoal === null
        ? 'يلزم وجود فائض شهري للادخار'
        : formatDurationArabic(evalResult.monthsToTargetGoal);

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>الورقة التقنية للادخار الشهري - ${todayIso}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@500;600;700;800&family=IBM+Plex+Mono:wght@500;600;700&family=Readex+Pro:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #16201B;
      font-family: "Readex Pro", "Alexandria", Tahoma, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.55;
    }
    .sheet {
      width: 100%;
      max-width: 190mm;
      margin: 0 auto;
    }
    .header {
      background: #0F6B52;
      color: #ffffff;
      border-radius: 14px;
      padding: 16px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
    }
    .header h1 {
      margin: 0 0 3px 0;
      font-family: "Alexandria", sans-serif;
      font-size: 20px;
      font-weight: 800;
      line-height: 1.3;
    }
    .header .sub {
      font-size: 11.5px;
      opacity: 0.92;
    }
    .header .meta {
      text-align: left;
      font-size: 11px;
      opacity: 0.92;
      white-space: nowrap;
    }
    .status-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 14px;
      border-radius: 10px;
      background: ${healthBadgeColor.bg};
      border: 1px solid ${healthBadgeColor.border};
      color: ${healthBadgeColor.text};
      font-size: 11.5px;
      font-weight: 700;
      margin-bottom: 14px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 12px;
    }
    .kpi {
      border: 1px solid #DDE3DE;
      border-radius: 12px;
      padding: 10px 12px;
      background: #F8FAF8;
    }
    .kpi.kpi-save {
      background: #EEF8F4;
      border-color: #B7DFD1;
    }
    .kpi .label {
      display: block;
      font-size: 10.5px;
      color: #5C6B63;
      margin-bottom: 4px;
    }
    .kpi .val {
      font-family: "IBM Plex Mono", monospace;
      font-size: 17px;
      font-weight: 700;
      color: #16201B;
    }
    .kpi.kpi-save .val {
      color: #0F6B52;
    }
    .kpi.kpi-exp .val {
      color: #B45309;
    }
    .bar-wrap {
      margin-bottom: 14px;
    }
    .bar-track {
      height: 10px;
      border-radius: 999px;
      background: #E8ECE9;
      overflow: hidden;
      display: flex;
      margin-bottom: 6px;
    }
    .bar-legend {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10.5px;
      color: #5C6B63;
    }
    .legend-items {
      display: flex;
      gap: 14px;
    }
    .dot {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 2px;
      margin-left: 5px;
      vertical-align: middle;
    }
    .two-col {
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      gap: 12px;
      margin-bottom: 14px;
      align-items: start;
    }
    .card {
      border: 1px solid #DDE3DE;
      border-radius: 12px;
      overflow: hidden;
      background: #ffffff;
    }
    .card-head {
      background: #F4F7F5;
      border-bottom: 1px solid #E4E8E5;
      padding: 8px 12px;
      font-family: "Alexandria", sans-serif;
      font-size: 12.5px;
      font-weight: 700;
      color: #16201B;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      padding: 6.5px 10px;
      border-bottom: 1px solid #EEF1EE;
      text-align: right;
      font-size: 11.5px;
    }
    th {
      background: #FAFBF9;
      color: #5C6B63;
      font-weight: 700;
      font-size: 11px;
    }
    tr:last-child td {
      border-bottom: none;
    }
    tr.row-highlight td {
      background: #F6FBF8;
    }
    .num {
      font-family: "IBM Plex Mono", monospace;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .tfoot-row td {
      background: #F4F7F5;
      font-weight: 700;
      border-top: 1px solid #D8E0DA;
    }
    .allowance-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      text-align: center;
      padding: 10px 8px;
      border-bottom: 1px solid #EEF1EE;
      background: #FAFCFB;
    }
    .allowance-cell {
      border-left: 1px solid #E4E8E5;
      padding: 0 6px;
    }
    .allowance-cell:last-child {
      border-left: none;
    }
    .allowance-cell .al-lbl {
      display: block;
      font-size: 10.5px;
      color: #6C7A72;
      margin-bottom: 2px;
    }
    .allowance-cell .al-val {
      font-family: "IBM Plex Mono", monospace;
      font-size: 13.5px;
      font-weight: 700;
      color: #16201B;
    }
    .plan-list {
      margin: 0;
      padding: 10px 14px;
      list-style: none;
    }
    .plan-list li {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 8px;
      font-size: 11.2px;
      color: #36453E;
      line-height: 1.55;
    }
    .plan-list li:last-child {
      margin-bottom: 0;
    }
    .step-badge {
      width: 20px;
      height: 20px;
      border-radius: 6px;
      background: #EEF8F4;
      color: #0F6B52;
      font-family: "IBM Plex Mono", monospace;
      font-weight: 700;
      font-size: 11px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .bottom-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 12px;
    }
    .mini-box {
      border: 1px solid #DDE3DE;
      border-radius: 12px;
      padding: 10px 14px;
      background: #F8FAF8;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .mini-box .mb-title {
      font-size: 11px;
      color: #5C6B63;
      display: block;
    }
    .mini-box .mb-val {
      font-family: "IBM Plex Mono", monospace;
      font-size: 15px;
      font-weight: 700;
      color: #0F6B52;
    }
    .footer {
      margin-top: 12px;
      padding-top: 8px;
      border-top: 1px solid #E4E8E5;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      color: #6C7A72;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="header">
      <div>
        <h1>الورقة التقنية للادخار الشهري</h1>
        <div class="sub">خطة الراتب والمصروفات، الهامش الشخصي، ومسار الادخار عبر الزمن</div>
      </div>
      <div class="meta">
        <div><strong>تاريخ الإصدار:</strong> ${escapeHtml(todayArabic)}</div>
        <div><strong>السيناريو:</strong> ${escapeHtml(scenarioTitle)}</div>
      </div>
    </header>

    <div class="status-strip">
      <span>التقييم المالي: ${escapeHtml(evalResult.healthLabel)}</span>
      <span>${
        evalResult.isDeficit
          ? `عجز شهري: ${formatMad(evalResult.deficitAmount)} د.م`
          : `نسبة الادخار من الراتب: ${evalResult.savingsRateOfSalary}% · المتبقي الصافي: ${formatMad(evalResult.netRemaining)} د.م`
      }</span>
    </div>

    <section class="kpi-grid">
      <div class="kpi">
        <span class="label">الراتب الشهري الصافي</span>
        <div class="val">${formatMad(evalResult.salary)} <span style="font-size:11px;font-family:'Readex Pro',sans-serif;font-weight:500;">د.م</span></div>
      </div>
      <div class="kpi kpi-exp">
        <span class="label">مجموع المصروفات (${evalResult.expenseRatioOfSalary}%)</span>
        <div class="val">${formatMad(evalResult.totalExpenses)} <span style="font-size:11px;font-family:'Readex Pro',sans-serif;font-weight:500;">د.م</span></div>
      </div>
      <div class="kpi kpi-save">
        <span class="label">الادخار الشهري (${evalResult.activeSavePct}% من المتبقي)</span>
        <div class="val">${formatMad(evalResult.monthlySavings)} <span style="font-size:11px;font-family:'Readex Pro',sans-serif;font-weight:500;">د.م</span></div>
      </div>
      <div class="kpi">
        <span class="label">الهامش الشخصي (${evalResult.activePersonalPct}% من المتبقي)</span>
        <div class="val">${formatMad(evalResult.personalAllowanceMonthly)} <span style="font-size:11px;font-family:'Readex Pro',sans-serif;font-weight:500;">د.م</span></div>
      </div>
    </section>

    <section class="bar-wrap">
      <div class="bar-track">
        <div style="width:${evalResult.expenseRatioOfSalary}%;background:#D97706;"></div>
        ${
          !evalResult.isDeficit
            ? `<div style="width:${evalResult.savingsRateOfSalary}%;background:#0F6B52;"></div>
               <div style="width:${evalResult.personalRatioOfSalary}%;background:#64748B;"></div>`
            : ''
        }
      </div>
      <div class="bar-legend">
        <div class="legend-items">
          <span><i class="dot" style="background:#D97706;"></i>مصروفات ${evalResult.expenseRatioOfSalary}%</span>
          <span><i class="dot" style="background:#0F6B52;"></i>ادخار ${evalResult.savingsRateOfSalary}%</span>
          <span><i class="dot" style="background:#64748B;"></i>هامش شخصي ${evalResult.personalRatioOfSalary}%</span>
        </div>
        ${
          data.initialSavings > 0
            ? `<span class="num">مدّخرات سابقة مضافة: <strong>${formatMad(data.initialSavings)} د.م</strong></span>`
            : `<span class="num">المتبقي الصافي بعد المصروفات: <strong>${formatMad(evalResult.netRemaining)} د.م</strong></span>`
        }
      </div>
    </section>

    <section class="two-col">
      <div class="card">
        <div class="card-head">
          <span>1. تفاصيل المصروفات الشهرية (${data.expenses.length})</span>
          <span class="num" style="color:#B45309;">${formatMad(evalResult.totalExpenses)} د.م</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>البند</th>
              <th>التصنيف</th>
              <th>المبلغ</th>
            </tr>
          </thead>
          <tbody>
            ${expenseRowsHtml}
            <tr class="tfoot-row">
              <td colspan="2">المتبقي الصافي بعد خصم المصروفات</td>
              <td class="num" style="color:#0F6B52;">${formatMad(evalResult.netRemaining)} د.م</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card">
        <div class="card-head">
          <span>2. الهامش الشخصي وخطة التنفيذ الشهرية</span>
        </div>
        <div class="allowance-grid">
          <div class="allowance-cell">
            <span class="al-lbl">الهامش شهرياً</span>
            <span class="al-val">${formatMad(evalResult.personalAllowanceMonthly)} د.م</span>
          </div>
          <div class="allowance-cell">
            <span class="al-lbl">الهامش أسبوعياً</span>
            <span class="al-val" style="color:#0F6B52;">${formatMad(evalResult.personalAllowanceWeekly)} د.م</span>
          </div>
          <div class="allowance-cell">
            <span class="al-lbl">الهامش يومياً</span>
            <span class="al-val">${formatMad(evalResult.personalAllowanceDaily)} د.م</span>
          </div>
        </div>
        <ol class="plan-list">
          <li>
            <span class="step-badge">1</span>
            <span><strong>الدفع لنفسك أولاً:</strong> فور نزول الراتب، اعزل <strong class="num" style="color:#0F6B52;">${formatMad(evalResult.monthlySavings)} د.م</strong> في حساب ادخار منفصل.</span>
          </li>
          <li>
            <span class="step-badge">2</span>
            <span><strong>حجز المصروفات الثابتة:</strong> خصّص <strong class="num" style="color:#B45309;">${formatMad(evalResult.totalExpenses)} د.م</strong> لتغطية بنودك الشهرية دون خلطها بالمصروف الحر.</span>
          </li>
          <li>
            <span class="step-badge">3</span>
            <span><strong>الإنفاق الشخصي المنضبط:</strong> سقفك الأسبوعي <strong class="num">${formatMad(evalResult.personalAllowanceWeekly)} د.م</strong> (<span class="num">${formatMad(evalResult.personalAllowanceDaily)}</span> د.م يومياً)، وما يفيض يُضاف للادخار.</span>
          </li>
        </ol>
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <span>3. مسار الادخار المتوقع عبر الزمن ومقارنة السيناريوهات</span>
        <span style="font-size:11px;font-weight:500;color:#5C6B63;">ادخار شهري: ${formatMad(evalResult.monthlySavings)} د.م${data.initialSavings > 0 ? ` + رصيد سابق ${formatMad(data.initialSavings)} د.م` : ''}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>المدة الزمنية</th>
            <th style="color:#0F6B52;background:#EEF8F4;">خطتك المختارة (${evalResult.activeSavePct}%)</th>
            <th>مريح (50%)</th>
            <th>متوازن (70%)</th>
            <th>صارم (85%)</th>
          </tr>
        </thead>
        <tbody>
          ${projectionRowsHtml}
        </tbody>
      </table>
    </section>

    <section class="bottom-grid">
      <div class="mini-box">
        <div>
          <span class="mb-title">توقع مدة مخصصة (${escapeHtml(formatDurationArabic(data.customMonths))})</span>
          <strong style="font-size:11.5px;color:#16201B;">${data.customMonths} شهراً وفق خطتك الحالية</strong>
        </div>
        <div class="mb-val">${formatMad(evalResult.customMonthsTotal)} د.م</div>
      </div>
      <div class="mini-box">
        <div>
          <span class="mb-title">الهدف المالي المستهدف</span>
          <strong class="num" style="font-size:11.5px;color:#16201B;">${data.targetGoalAmount > 0 ? `${formatMad(data.targetGoalAmount)} د.م` : 'غير محدد'}</strong>
        </div>
        <div class="mb-val" style="font-family:'Readex Pro',sans-serif;font-size:13.5px;">${escapeHtml(goalSummaryText)}</div>
      </div>
    </section>

    <footer class="footer">
      <span>تحدي 90 يوماً — التركيز والتحول · الورقة التقنية للادخار</span>
      <span class="num">${todayIso}</span>
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Prints a dedicated, crisp A4 Portrait Arabic technical sheet via a hidden
 * same-origin iframe (never uses window.open and bypasses the parent page's
 * landscape certificate print rules).
 */
export async function printSavingsSheetA4(
  data: SavingsSheetData,
  evalResult: SavingsEvaluation
): Promise<boolean> {
  try {
    const existing = document.getElementById(PRINT_IFRAME_ID);
    if (existing) {
      existing.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = PRINT_IFRAME_ID;
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      iframe.remove();
      window.print();
      return true;
    }

    const html = buildSavingsSheetHtml(data, evalResult);
    doc.open();
    doc.write(html);
    doc.close();

    // Wait for fonts & layout to settle (capped at 750ms so offline printing stays instant)
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timer = window.setTimeout(done, 750);
      const waitFonts = () => {
        const fontSet = doc.fonts;
        if (fontSet && typeof fontSet.ready?.then === 'function') {
          fontSet.ready.then(() => {
            window.clearTimeout(timer);
            window.setTimeout(done, 80);
          });
        } else {
          window.clearTimeout(timer);
          window.setTimeout(done, 120);
        }
      };
      if (doc.readyState === 'complete') {
        waitFonts();
      } else {
        win.addEventListener('load', waitFonts, { once: true });
      }
    });

    // Clean up only after user closes the print dialog (or generous 90s fallback for mobile Chrome)
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      iframe.remove();
    };
    win.addEventListener(
      'afterprint',
      () => {
        window.setTimeout(cleanup, 1000);
      },
      { once: true }
    );
    window.setTimeout(cleanup, 90_000);

    win.focus();
    win.print();
    return true;
  } catch {
    try {
      window.print();
      return true;
    } catch {
      return false;
    }
  }
}

/* ============================================================================
 * High-Resolution A4 Portrait PNG Export (1240 x 1754)
 * Guarantees 1-tap saving, sharing, and printing on every phone/PWA/iframe
 * ============================================================================ */

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawWrappedRtlText(
  ctx: CanvasRenderingContext2D,
  text: string,
  rightX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  lines.forEach((line, idx) => {
    ctx.fillText(line, rightX, startY + idx * lineHeight);
  });
  return startY + lines.length * lineHeight;
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 2 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export async function downloadSavingsSheetPng(
  data: SavingsSheetData,
  evalResult: SavingsEvaluation
): Promise<boolean> {
  try {
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => window.setTimeout(resolve, 600)),
      ]);
    }

    const W = 1240;
    const H = 1754;
    const PAD = 64;
    const CONTENT_W = W - PAD * 2;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    ctx.direction = 'rtl';
    ctx.textBaseline = 'top';

    // 1. Clean paper backdrop
    ctx.fillStyle = '#FDFDFB';
    ctx.fillRect(0, 0, W, H);

    // Subtle outer border frame
    drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 24);
    ctx.strokeStyle = '#E4E8E5';
    ctx.lineWidth = 2;
    ctx.stroke();

    const todayIso = formatIsoDate(new Date());
    const todayArabic = formatArabicFullDate(todayIso);
    const scenarioTitle = getScenarioTitle(data, evalResult);

    // 2. Emerald Executive Header Band (y = 56..174)
    drawRoundedRect(ctx, PAD, 56, CONTENT_W, 118, 20);
    ctx.fillStyle = '#0F6B52';
    ctx.fill();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px "Alexandria", sans-serif';
    ctx.fillText('الورقة التقنية للادخار الشهري', W - PAD - 28, 80);

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '500 17px "Readex Pro", sans-serif';
    ctx.fillText('خطة الراتب والمصروفات، الهامش الشخصي، ومسار الادخار عبر الزمن', W - PAD - 28, 128);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 16px "Readex Pro", sans-serif';
    ctx.fillText(`التاريخ: ${todayArabic}`, PAD + 28, 86);
    ctx.fillStyle = '#D5F2E6';
    ctx.font = '500 15px "Readex Pro", sans-serif';
    ctx.fillText(truncateText(ctx, `السيناريو: ${scenarioTitle}`, 370), PAD + 28, 122);

    // 3. Health Status Strip (y = 192..238)
    const healthPalette =
      evalResult.healthStatus === 'excellent' || evalResult.healthStatus === 'good'
        ? { bg: '#EAF6F1', border: '#B9E0D2', text: '#0F6B52' }
        : evalResult.healthStatus === 'deficit'
          ? { bg: '#FEECEC', border: '#F5C2C2', text: '#B42318' }
          : { bg: '#FEF5E6', border: '#F3D6A4', text: '#B45309' };

    drawRoundedRect(ctx, PAD, 192, CONTENT_W, 46, 12);
    ctx.fillStyle = healthPalette.bg;
    ctx.fill();
    ctx.strokeStyle = healthPalette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = healthPalette.text;
    ctx.font = '700 17px "Readex Pro", sans-serif';
    ctx.fillText(`التقييم: ${evalResult.healthLabel}`, W - PAD - 20, 205);

    ctx.textAlign = 'left';
    ctx.fillText(
      evalResult.isDeficit
        ? `عجز شهري: ${formatMad(evalResult.deficitAmount)} د.م`
        : `نسبة الادخار من الراتب: ${evalResult.savingsRateOfSalary}%  ·  المتبقي الصافي: ${formatMad(evalResult.netRemaining)} د.م`,
      PAD + 20,
      205
    );

    // 4. 4-Card KPI Equation Strip (y = 256..364)
    const kpiGap = 16;
    const kpiW = (CONTENT_W - kpiGap * 3) / 4;
    const kpis = [
      {
        label: 'الراتب الشهري الصافي',
        value: `${formatMad(evalResult.salary)} د.م`,
        bg: '#F6F8F6',
        border: '#DFE5E0',
        valColor: '#16201B',
      },
      {
        label: `مجموع المصروفات (${evalResult.expenseRatioOfSalary}%)`,
        value: `${formatMad(evalResult.totalExpenses)} د.م`,
        bg: '#FDF9F2',
        border: '#F0DFC0',
        valColor: '#B45309',
      },
      {
        label: `الادخار الشهري (${evalResult.activeSavePct}%)`,
        value: `${formatMad(evalResult.monthlySavings)} د.م`,
        bg: '#ECF7F3',
        border: '#B9E0D2',
        valColor: '#0F6B52',
      },
      {
        label: `الهامش الشخصي (${evalResult.activePersonalPct}%)`,
        value: `${formatMad(evalResult.personalAllowanceMonthly)} د.م`,
        bg: '#F6F8F6',
        border: '#DFE5E0',
        valColor: '#16201B',
      },
    ];

    kpis.forEach((k, idx) => {
      // RTL order: index 0 on the far right
      const x = W - PAD - (idx + 1) * kpiW - idx * kpiGap;
      drawRoundedRect(ctx, x, 256, kpiW, 108, 16);
      ctx.fillStyle = k.bg;
      ctx.fill();
      ctx.strokeStyle = k.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#5C6B63';
      ctx.font = '500 15px "Readex Pro", sans-serif';
      ctx.fillText(k.label, x + kpiW - 18, 276);

      ctx.fillStyle = k.valColor;
      ctx.font = '700 28px "IBM Plex Mono", "Alexandria", monospace';
      ctx.fillText(k.value, x + kpiW - 18, 314);
    });

    // 5. Stacked Salary Distribution Bar (y = 384..434)
    const barY = 384;
    const barH = 16;
    drawRoundedRect(ctx, PAD, barY, CONTENT_W, barH, 8);
    ctx.fillStyle = '#E8ECE9';
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, PAD, barY, CONTENT_W, barH, 8);
    ctx.clip();
    let curRight = W - PAD;
    const expW = (evalResult.expenseRatioOfSalary / 100) * CONTENT_W;
    if (expW > 0) {
      ctx.fillStyle = '#D97706';
      ctx.fillRect(curRight - expW, barY, expW, barH);
      curRight -= expW;
    }
    if (!evalResult.isDeficit) {
      const saveW = (evalResult.savingsRateOfSalary / 100) * CONTENT_W;
      if (saveW > 0) {
        ctx.fillStyle = '#0F6B52';
        ctx.fillRect(curRight - saveW, barY, saveW, barH);
        curRight -= saveW;
      }
      const persW = (evalResult.personalRatioOfSalary / 100) * CONTENT_W;
      if (persW > 0) {
        ctx.fillStyle = '#64748B';
        ctx.fillRect(curRight - persW, barY, persW, barH);
      }
    }
    ctx.restore();

    // Bar legend
    ctx.font = '500 15px "Readex Pro", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5C6B63';
    ctx.fillText(
      `مصروفات ${evalResult.expenseRatioOfSalary}%   ·   ادخار ${evalResult.savingsRateOfSalary}%   ·   هامش شخصي ${evalResult.personalRatioOfSalary}%`,
      W - PAD,
      barY + 26
    );
    ctx.textAlign = 'left';
    ctx.fillStyle = '#16201B';
    ctx.font = '600 15px "Readex Pro", sans-serif';
    ctx.fillText(
      data.initialSavings > 0
        ? `مدّخرات سابقة مضافة: ${formatMad(data.initialSavings)} د.م`
        : `المتبقي الصافي: ${formatMad(evalResult.netRemaining)} د.م`,
      PAD,
      barY + 26
    );

    // 6. Middle 2-Column Section (y = 456..964, height = 508)
    const midY = 456;
    const midH = 508;
    const colGap = 20;
    const rightColW = 548;
    const leftColW = CONTENT_W - rightColW - colGap;
    const rightColX = W - PAD - rightColW;
    const leftColX = PAD;

    // 6A. Right Card: Expenses Table
    drawRoundedRect(ctx, rightColX, midY, rightColW, midH, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#DFE5E0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Header inside expenses card
    ctx.save();
    drawRoundedRect(ctx, rightColX, midY, rightColW, midH, 18);
    ctx.clip();
    ctx.fillStyle = '#F3F6F4';
    ctx.fillRect(rightColX, midY, rightColW, 50);
    ctx.restore();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#16201B';
    ctx.font = '700 18px "Alexandria", sans-serif';
    ctx.fillText(`1. المصروفات الشهرية (${data.expenses.length})`, rightColX + rightColW - 20, midY + 14);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#B45309';
    ctx.font = '700 18px "IBM Plex Mono", monospace';
    ctx.fillText(`${formatMad(evalResult.totalExpenses)} د.م`, rightColX + 20, midY + 14);

    const maxVisibleExp = 8;
    const displayedExp = data.expenses.slice(0, maxVisibleExp);
    const hiddenExp = data.expenses.slice(maxVisibleExp);
    let expY = midY + 62;

    if (displayedExp.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6C7A72';
      ctx.font = '500 16px "Readex Pro", sans-serif';
      ctx.fillText('لا توجد بنود مصروفات مضافة', rightColX + rightColW / 2, midY + 140);
    } else {
      displayedExp.forEach((exp, i) => {
        if (i > 0) {
          ctx.strokeStyle = '#EEF1EE';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(rightColX + 16, expY - 6);
          ctx.lineTo(rightColX + rightColW - 16, expY - 6);
          ctx.stroke();
        }
        ctx.textAlign = 'right';
        ctx.fillStyle = '#16201B';
        ctx.font = '600 16px "Readex Pro", sans-serif';
        ctx.fillText(truncateText(ctx, exp.title, 260), rightColX + rightColW - 20, expY + 4);

        ctx.fillStyle = '#7A8880';
        ctx.font = '400 13px "Readex Pro", sans-serif';
        ctx.fillText(
          exp.kind === 'essential' ? 'ضروري' : 'التزام',
          rightColX + 175,
          expY + 6
        );

        ctx.textAlign = 'left';
        ctx.fillStyle = '#16201B';
        ctx.font = '700 16px "IBM Plex Mono", monospace';
        ctx.fillText(`${formatMad(exp.amount)} د.م`, rightColX + 20, expY + 4);

        expY += 42;
      });

      if (hiddenExp.length > 0) {
        const extraSum = hiddenExp.reduce((acc, item) => acc + item.amount, 0);
        ctx.strokeStyle = '#EEF1EE';
        ctx.beginPath();
        ctx.moveTo(rightColX + 16, expY - 6);
        ctx.lineTo(rightColX + rightColW - 16, expY - 6);
        ctx.stroke();

        ctx.textAlign = 'right';
        ctx.fillStyle = '#5C6B63';
        ctx.font = '500 15px "Readex Pro", sans-serif';
        ctx.fillText(`+ ${hiddenExp.length} بنود إضافية أخرى`, rightColX + rightColW - 20, expY + 4);
        ctx.textAlign = 'left';
        ctx.font = '700 16px "IBM Plex Mono", monospace';
        ctx.fillText(`${formatMad(extraSum)} د.م`, rightColX + 20, expY + 4);
      }
    }

    // Bottom footer bar inside expenses card
    ctx.save();
    drawRoundedRect(ctx, rightColX, midY, rightColW, midH, 18);
    ctx.clip();
    ctx.fillStyle = '#EEF8F4';
    ctx.fillRect(rightColX, midY + midH - 54, rightColW, 54);
    ctx.restore();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#16201B';
    ctx.font = '700 16px "Readex Pro", sans-serif';
    ctx.fillText('المتبقي الصافي بعد المصروفات', rightColX + rightColW - 20, midY + midH - 36);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F6B52';
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    ctx.fillText(`${formatMad(evalResult.netRemaining)} د.م`, rightColX + 20, midY + midH - 38);

    // 6B. Left Top Card: Personal Allowance Breakdown (y = 456..592, h = 136)
    const alH = 136;
    drawRoundedRect(ctx, leftColX, midY, leftColW, alH, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#DFE5E0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, leftColX, midY, leftColW, alH, 18);
    ctx.clip();
    ctx.fillStyle = '#F3F6F4';
    ctx.fillRect(leftColX, midY, leftColW, 46);
    ctx.restore();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#16201B';
    ctx.font = '700 17px "Alexandria", sans-serif';
    ctx.fillText('2. الهامش الشخصي الحر (شهري / أسبوعي / يومي)', leftColX + leftColW - 20, midY + 12);

    const alCols = [
      { label: 'شهرياً', val: `${formatMad(evalResult.personalAllowanceMonthly)} د.م`, color: '#16201B' },
      { label: 'أسبوعياً', val: `${formatMad(evalResult.personalAllowanceWeekly)} د.م`, color: '#0F6B52' },
      { label: 'يومياً', val: `${formatMad(evalResult.personalAllowanceDaily)} د.م`, color: '#16201B' },
    ];
    const alColW = leftColW / 3;
    alCols.forEach((col, i) => {
      const cx = leftColX + leftColW - (i + 0.5) * alColW;
      if (i > 0) {
        const divX = leftColX + leftColW - i * alColW;
        ctx.strokeStyle = '#E4E8E5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(divX, midY + 58);
        ctx.lineTo(divX, midY + alH - 14);
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6C7A72';
      ctx.font = '500 14px "Readex Pro", sans-serif';
      ctx.fillText(col.label, cx, midY + 60);
      ctx.fillStyle = col.color;
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.fillText(col.val, cx, midY + 90);
    });

    // 6C. Left Bottom Card: 3-Step Execution Plan (y = 608..964, h = 356)
    const planY = midY + alH + 16;
    const planH = midH - alH - 16;
    drawRoundedRect(ctx, leftColX, planY, leftColW, planH, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#DFE5E0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, leftColX, planY, leftColW, planH, 18);
    ctx.clip();
    ctx.fillStyle = '#F3F6F4';
    ctx.fillRect(leftColX, planY, leftColW, 46);
    ctx.restore();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#16201B';
    ctx.font = '700 17px "Alexandria", sans-serif';
    ctx.fillText('3. كيف تسير عملياً كل شهر؟ (خطة التنفيذ)', leftColX + leftColW - 20, planY + 12);

    const steps = [
      `الدفع لنفسك أولاً: يوم نزول الراتب، اعزل فوراً ${formatMad(evalResult.monthlySavings)} د.م في حساب ادخار منفصل قبل أي إنفاق.`,
      `تغطية المصروفات الثابتة: احجز ${formatMad(evalResult.totalExpenses)} د.م لتغطية بنودك الشهرية الـ ${data.expenses.length} دون خلطها بالهامش الشخصي.`,
      `سقف الهامش الأسبوعي: لديك ${formatMad(evalResult.personalAllowanceWeekly)} د.م أسبوعياً (${formatMad(evalResult.personalAllowanceDaily)} د.م يومياً)؛ وما يفيض منه أضفه للادخار.`,
    ];

    let stepY = planY + 66;
    steps.forEach((stepText, idx) => {
      // Badge
      const badgeX = leftColX + leftColW - 46;
      drawRoundedRect(ctx, badgeX, stepY, 28, 28, 8);
      ctx.fillStyle = idx === 0 ? '#E8F6F0' : '#EEF1EC';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = idx === 0 ? '#0F6B52' : '#16201B';
      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.fillText(String(idx + 1), badgeX + 14, stepY + 5);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#2F3E37';
      ctx.font = '500 15.5px "Readex Pro", sans-serif';
      const nextY = drawWrappedRtlText(
        ctx,
        stepText,
        badgeX - 14,
        stepY + 2,
        leftColW - 82,
        26,
        3
      );
      stepY = Math.max(stepY + 86, nextY + 16);
    });

    // 7. Full Projections Comparison Matrix (y = 988..1504, h = 516)
    const tblY = 988;
    const tblH = 516;
    drawRoundedRect(ctx, PAD, tblY, CONTENT_W, tblH, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#DFE5E0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, PAD, tblY, CONTENT_W, tblH, 18);
    ctx.clip();

    // Card title band
    ctx.fillStyle = '#F3F6F4';
    ctx.fillRect(PAD, tblY, CONTENT_W, 52);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#16201B';
    ctx.font = '700 19px "Alexandria", sans-serif';
    ctx.fillText('4. كم ستدّخر عبر الزمن؟ (توقعات الادخار ومقارنة السيناريوهات)', W - PAD - 22, tblY + 14);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#5C6B63';
    ctx.font = '500 14.5px "Readex Pro", sans-serif';
    ctx.fillText(
      `ادخار شهري: ${formatMad(evalResult.monthlySavings)} د.م${data.initialSavings > 0 ? ` + رصيد سابق ${formatMad(data.initialSavings)} د.م` : ''}`,
      PAD + 22,
      tblY + 17
    );

    // Table header row (y = tblY + 52..104)
    const thY = tblY + 52;
    ctx.fillStyle = '#FAFBF9';
    ctx.fillRect(PAD, thY, CONTENT_W, 48);

    // Column right-edge coordinates (RTL: col 0 rightmost -> col 4 leftmost)
    const colWidths = [260, 232, 206, 206, 208]; // sum = 1112 = CONTENT_W
    const colEdges: number[] = [];
    let accX = W - PAD;
    for (const cw of colWidths) {
      colEdges.push(accX);
      accX -= cw;
    }

    // Highlight column 1 (active plan)
    ctx.fillStyle = '#EEF8F4';
    ctx.fillRect(colEdges[1] - colWidths[1], thY, colWidths[1], tblH - 52);

    const headers = [
      'المدة الزمنية',
      `خطتك المختارة (${evalResult.activeSavePct}%)`,
      'مريح (50%)',
      'متوازن (70%)',
      'صارم (85%)',
    ];
    headers.forEach((h, i) => {
      ctx.textAlign = 'right';
      ctx.fillStyle = i === 1 ? '#0F6B52' : '#5C6B63';
      ctx.font = '700 15.5px "Readex Pro", sans-serif';
      ctx.fillText(h, colEdges[i] - 18, thY + 14);
    });

    // Projection rows
    const rowH = 59;
    evalResult.projections.forEach((row, idx) => {
      const ry = thY + 48 + idx * rowH;

      if (row.months === 12 || row.months === 60) {
        ctx.fillStyle = 'rgba(15, 107, 82, 0.045)';
        ctx.fillRect(PAD, ry, CONTENT_W, rowH);
      }

      ctx.strokeStyle = '#E9EEEA';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD, ry);
      ctx.lineTo(W - PAD, ry);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#16201B';
      ctx.font = '700 16.5px "Readex Pro", sans-serif';
      ctx.fillText(row.label, colEdges[0] - 18, ry + 19);

      ctx.fillStyle = '#0F6B52';
      ctx.font = '700 18.5px "IBM Plex Mono", monospace';
      ctx.fillText(`${formatMad(row.totalWithInitial)} د.م`, colEdges[1] - 18, ry + 18);

      ctx.fillStyle = '#4B5B53';
      ctx.font = '600 16.5px "IBM Plex Mono", monospace';
      ctx.fillText(`${formatMad(row.comfortableTotal)} د.م`, colEdges[2] - 18, ry + 19);
      ctx.fillText(`${formatMad(row.balancedTotal)} د.م`, colEdges[3] - 18, ry + 19);
      ctx.fillText(`${formatMad(row.strictTotal)} د.م`, colEdges[4] - 18, ry + 19);
    });

    ctx.restore();

    // 8. Bottom 2 Summary Cards (y = 1524..1640, h = 116)
    const botY = 1524;
    const botH = 116;
    const botW = (CONTENT_W - 20) / 2;

    // Right: Custom Months
    drawRoundedRect(ctx, W - PAD - botW, botY, botW, botH, 16);
    ctx.fillStyle = '#F6F8F6';
    ctx.fill();
    ctx.strokeStyle = '#DFE5E0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#5C6B63';
    ctx.font = '600 15px "Readex Pro", sans-serif';
    ctx.fillText(
      `توقع مدة مخصصة (${formatDurationArabic(data.customMonths)})`,
      W - PAD - 22,
      botY + 22
    );
    ctx.fillStyle = '#16201B';
    ctx.font = '500 14px "Readex Pro", sans-serif';
    ctx.fillText(`بعد ${data.customMonths} شهراً وفق خطتك المختارة`, W - PAD - 22, botY + 62);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F6B52';
    ctx.font = '700 26px "IBM Plex Mono", monospace';
    ctx.fillText(`${formatMad(evalResult.customMonthsTotal)} د.م`, W - PAD - botW + 22, botY + 42);

    // Left: Financial Goal
    drawRoundedRect(ctx, PAD, botY, botW, botH, 16);
    ctx.fillStyle = '#ECF7F3';
    ctx.fill();
    ctx.strokeStyle = '#B9E0D2';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F6B52';
    ctx.font = '600 15px "Readex Pro", sans-serif';
    ctx.fillText('الهدف المالي المستهدف', PAD + botW - 22, botY + 22);
    ctx.fillStyle = '#16201B';
    ctx.font = '700 18px "IBM Plex Mono", monospace';
    ctx.fillText(
      data.targetGoalAmount > 0 ? `${formatMad(data.targetGoalAmount)} د.م` : 'غير محدد',
      PAD + botW - 22,
      botY + 60
    );

    const goalValStr =
      data.targetGoalAmount <= 0
        ? '—'
        : evalResult.monthsToTargetGoal === null
          ? 'يلزم فائض شهري'
          : formatDurationArabic(evalResult.monthsToTargetGoal);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F6B52';
    ctx.font = '700 22px "Alexandria", sans-serif';
    ctx.fillText(goalValStr, PAD + 22, botY + 44);

    // 9. Footer Signature Line (y = 1664..1706)
    ctx.strokeStyle = '#E4E8E5';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD, 1666);
    ctx.lineTo(W - PAD, 1666);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#6C7A72';
    ctx.font = '500 14.5px "Readex Pro", sans-serif';
    ctx.fillText('تحدي 90 يوماً — التركيز والتحول · الورقة التقنية للادخار الشهري', W - PAD, 1682);

    ctx.textAlign = 'left';
    ctx.font = '600 14.5px "IBM Plex Mono", monospace';
    ctx.fillText(todayIso, PAD, 1682);

    // Trigger crisp file download via Blob URL (with dataURL fallback)
    const fileName = `ورقة-الادخار-التقنية-${todayIso}.png`;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 1.0)
    );

    const link = document.createElement('a');
    if (blob) {
      const objectUrl = URL.createObjectURL(blob);
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    } else {
      link.href = canvas.toDataURL('image/png', 1.0);
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    return true;
  } catch {
    return false;
  }
}
