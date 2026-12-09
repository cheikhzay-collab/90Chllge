import {
  Bill,
  ChallengeKPIs,
  DailyLog,
  HabitItem,
  MicroFinanceEntry,
  PendingFile,
  WeeklyReview,
} from '../types/challenge';
import { isHabitCompletedInLog } from '../hooks/useChallengeStore';

function csvCell(value: string | number | boolean): string {
  const str = String(value).replace(/"/g, '""');
  return `"${str}"`;
}

export function exportChallengeToCsv(params: {
  startDate: string;
  kpis: ChallengeKPIs;
  habits: HabitItem[];
  dailyLogs: Record<string, DailyLog>;
  files: PendingFile[];
  bills: Bill[];
  microEntries: MicroFinanceEntry[];
  weeklyReviews: Record<string, WeeklyReview>;
}): void {
  const { startDate, kpis, habits, dailyLogs, files, bills, microEntries, weeklyReviews } = params;
  const rows: string[] = [];

  rows.push(['ملخص تحدي 90 يوماً', `تاريخ البداية: ${startDate}`].map(csvCell).join(','));
  rows.push(
    [
      'الأيام المنقضية',
      'معدل الالتزام %',
      'السلسلة الحالية',
      'أطول سلسلة',
      'ساعات العمل العميق',
      'أحزاب القرآن',
      'الملفات المغلقة',
      'الفواتير المسددة (د.م)',
      'الفواتير المتبقية (د.م)',
      'الوفورات (د.م)',
    ]
      .map(csvCell)
      .join(',')
  );
  rows.push(
    [
      kpis.elapsedDays,
      kpis.commitmentRate,
      kpis.currentStreak,
      kpis.longestStreak,
      kpis.totalDeepWorkHours,
      kpis.totalQuranHizbs,
      kpis.completedFilesCount,
      kpis.paidBillsMad,
      kpis.remainingBillsMad,
      kpis.totalSavedMad,
    ]
      .map(csvCell)
      .join(',')
  );

  rows.push('');
  rows.push(['سجل الأيام المسجّلة'].map(csvCell).join(','));
  rows.push(
    [
      'اليوم',
      'التاريخ',
      'ساعات العمل العميق',
      'جلسات 45/15',
      'أحزاب القرآن',
      'الصلوات والأذكار (من 7)',
      'العادات المنجزة',
      'إجمالي العادات',
      'ملاحظة اليوم',
    ]
      .map(csvCell)
      .join(',')
  );

  const sortedLogs = Object.values(dailyLogs).sort((a, b) => a.dayNumber - b.dayNumber);
  for (const log of sortedLogs) {
    const doneHabits = habits.filter((h) => isHabitCompletedInLog(h, log)).length;
    rows.push(
      [
        log.dayNumber,
        log.dateStr,
        log.deepWorkHours,
        log.eyeRestSessions,
        log.quranHizbCount ?? 0,
        (log.completedPrayers ?? []).length,
        doneHabits,
        habits.length,
        log.journalNote,
      ]
        .map(csvCell)
        .join(',')
    );
  }

  rows.push('');
  rows.push(['الملفات العالقة والمنجزة'].map(csvCell).join(','));
  rows.push(['العنوان', 'التصنيف', 'الحالة', 'ملاحظات'].map(csvCell).join(','));
  for (const f of files) {
    const statusAr =
      f.status === 'completed' ? 'مغلق ومنجز' : f.status === 'active' ? 'نشط حالياً' : 'في الانتظار';
    rows.push([f.title, f.category, statusAr, f.notes].map(csvCell).join(','));
  }

  rows.push('');
  rows.push(['الفواتير المتراكمة (د.م)'].map(csvCell).join(','));
  rows.push(['الفاتورة', 'المبلغ (د.م)', 'الشهر', 'الحالة', 'ملاحظات'].map(csvCell).join(','));
  for (const b of bills) {
    rows.push(
      [
        b.title,
        b.amountMad,
        `الشهر ${b.targetMonth}`,
        b.status === 'paid' ? 'مسددة' : 'متبقية',
        b.notes,
      ]
        .map(csvCell)
        .join(',')
    );
  }

  rows.push('');
  rows.push(['الوفورات والمصاريف الصغيرة (د.م)'].map(csvCell).join(','));
  rows.push(['التاريخ', 'البند', 'النوع', 'القيمة (د.م)'].map(csvCell).join(','));
  for (const m of microEntries) {
    rows.push(
      [m.dateStr, m.title, m.kind === 'saved' ? 'مبلغ موفّر' : 'مصروف', m.amountMad]
        .map(csvCell)
        .join(',')
    );
  }

  const sortedReviews = Object.values(weeklyReviews).sort((a, b) => a.weekNumber - b.weekNumber);
  if (sortedReviews.length > 0) {
    rows.push('');
    rows.push(['المراجعات الأسبوعية'].map(csvCell).join(','));
    rows.push(
      ['الأسبوع', 'أبرز إنجاز', 'أكبر عائق', 'تعديل الأسبوع القادم'].map(csvCell).join(',')
    );
    for (const r of sortedReviews) {
      rows.push(
        [`الأسبوع ${r.weekNumber}`, r.biggestWin, r.mainObstacle, r.nextWeekAdjustment]
          .map(csvCell)
          .join(',')
      );
    }
  }

  // UTF-8 BOM ensures Arabic opens cleanly in Microsoft Excel & Google Sheets
  const bom = '\uFEFF';
  const blob = new Blob([bom + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `challenge-90-backup-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
