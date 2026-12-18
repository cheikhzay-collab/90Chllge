import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Coins,
  Download,
  Plus,
  Printer,
  Sliders,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  evaluateSavingsSheet,
  ExpenseKind,
  formatDurationArabic,
  formatMad,
  loadSavingsSheet,
  SAVINGS_SCENARIOS,
  saveSavingsSheet,
  SavingsExpenseItem,
  SavingsScenarioId,
  SavingsSheetData,
} from '../lib/savingsSheet';
import {
  downloadSavingsSheetPng,
  printSavingsSheetA4,
} from '../lib/savingsSheetPrint';

export const SavingsSheetView: React.FC = () => {
  const [data, setData] = useState<SavingsSheetData>(() => loadSavingsSheet());
  const [newExpTitle, setNewExpTitle] = useState('');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [newExpKind, setNewExpKind] = useState<ExpenseKind>('essential');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    saveSavingsSheet(data);
  }, [data]);

  const evalResult = useMemo(() => evaluateSavingsSheet(data), [data]);

  const handlePrintSheet = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportStatus('جاري تجهيز الورقة التقنية بمقاس A4 للطباعة...');
    const ok = await printSavingsSheetA4(data, evalResult);
    setIsExporting(false);
    setExportStatus(
      ok
        ? 'تم فتح نافذة الطباعة (يمكنك أيضاً اختيار "حفظ صورة A4" للطباعة من الهاتف مباشرة).'
        : 'تعذر فتح نافذة الطباعة في هذا المتصفح — اضغط على "حفظ صورة A4" لتنزيل الورقة وطباعتها.'
    );
  };

  const handleDownloadPng = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportStatus('جاري إنشاء صورة A4 عالية الدقة للورقة التقنية...');
    const ok = await downloadSavingsSheetPng(data, evalResult);
    setIsExporting(false);
    setExportStatus(
      ok
        ? 'تم حفظ الورقة التقنية كصورة A4 جاهزة للطباعة أو المشاركة.'
        : 'تعذر حفظ الصورة حالياً، يرجى المحاولة مرة أخرى.'
    );
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newExpTitle.trim();
    const amount = Number(newExpAmount);
    if (!title || !Number.isFinite(amount) || amount < 0) return;

    const item: SavingsExpenseItem = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 80),
      amount: Math.round(amount * 100) / 100,
      kind: newExpKind,
    };

    setData((prev) => ({ ...prev, expenses: [...prev.expenses, item] }));
    setNewExpTitle('');
    setNewExpAmount('');
  };

  const handleUpdateExpenseAmount = (id: string, rawVal: string) => {
    const parsed = rawVal === '' ? 0 : Number(rawVal);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.map((item) =>
        item.id === id ? { ...item, amount: Math.min(10_000_000, parsed) } : item
      ),
    }));
  };

  const handleToggleExpenseKind = (id: string) => {
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.map((item) =>
        item.id === id
          ? { ...item, kind: item.kind === 'essential' ? 'commitment' : 'essential' }
          : item
      ),
    }));
  };

  const handleDeleteExpense = (id: string) => {
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((item) => item.id !== id),
    }));
  };

  const handleSelectScenario = (scenario: SavingsScenarioId) => {
    setData((prev) => ({ ...prev, scenario }));
  };

  // Spotlight key horizons explicitly requested (3m, 5m, 6m, 1y, 5y)
  const keyMilestoneMonths = [3, 5, 6, 12, 60];
  const keyMilestones = evalResult.projections.filter((p) =>
    keyMilestoneMonths.includes(p.months)
  );
  const maxMilestoneTotal = Math.max(
    1,
    ...keyMilestones.map((m) => m.totalWithInitial)
  );

  const healthColorClass =
    evalResult.healthStatus === 'excellent'
      ? 'text-[#0F6B52] dark:text-[#34D399]'
      : evalResult.healthStatus === 'good'
        ? 'text-[#0F6B52] dark:text-[#6EE7B7]'
        : evalResult.healthStatus === 'deficit'
          ? 'text-[#C81E1E] dark:text-[#F87171]'
          : 'text-[#B45309] dark:text-[#FBBF24]';

  const activeScenarioLabel =
    data.scenario === 'custom'
      ? `مخصص (${evalResult.activeSavePct}%)`
      : (SAVINGS_SCENARIOS.find((s) => s.id === data.scenario)?.label ?? 'متوازن');

  return (
    <div id="printable-savings-sheet" className="space-y-5">
      {/* Top Technical Sheet Summary & Salary Allocation Bar */}
      <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              الورقة التقنية للادخار الشهري
            </h2>
            <p className={`text-xs font-semibold ${healthColorClass}`}>
              {evalResult.healthLabel}
              {!evalResult.isDeficit && evalResult.salary > 0
                ? ` · نسبة الادخار من الراتب ${evalResult.savingsRateOfSalary}%`
                : ''}
            </p>
          </div>

          <div className="print:hidden flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isExporting}
              onClick={handlePrintSheet}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F6B52] text-white px-3.5 text-xs font-semibold hover:bg-[#0C5742] disabled:opacity-60 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>طباعة الورقة (A4)</span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPng}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] px-3 text-xs font-semibold text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>حفظ صورة A4</span>
            </button>
          </div>
        </div>

        {exportStatus && (
          <p className="print:hidden text-xs font-medium text-[#0F6B52] dark:text-[#6EE7B7] bg-[#EEF8F4] dark:bg-[#12261F] border border-[#C3E3D6] dark:border-[#224A3C] rounded-xl px-3.5 py-2">
            {exportStatus}
          </p>
        )}

        {/* 4-Column Financial Equation Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-3.5 space-y-1">
            <span className="block text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
              الراتب الشهري
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
              {formatMad(evalResult.salary)}{' '}
              <span className="text-xs font-sans font-normal">د.م</span>
            </p>
          </div>

          <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-3.5 space-y-1">
            <span className="block text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
              مجموع المصروفات ({evalResult.expenseRatioOfSalary}%)
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
              {formatMad(evalResult.totalExpenses)}{' '}
              <span className="text-xs font-sans font-normal">د.م</span>
            </p>
          </div>

          <div className="rounded-2xl bg-[#EEF8F4] dark:bg-[#12261F] p-3.5 space-y-1">
            <span className="block text-[11px] text-[#0F6B52] dark:text-[#6EE7B7]">
              الادخار الشهري ({evalResult.activeSavePct}% من المتبقي)
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#34D399]">
              {formatMad(evalResult.monthlySavings)}{' '}
              <span className="text-xs font-sans font-normal">د.م</span>
            </p>
          </div>

          <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] p-3.5 space-y-1">
            <span className="block text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
              الهامش الشخصي ({evalResult.activePersonalPct}% من المتبقي)
            </span>
            <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
              {formatMad(evalResult.personalAllowanceMonthly)}{' '}
              <span className="text-xs font-sans font-normal">د.م</span>
            </p>
          </div>
        </div>

        {/* Visual Salary Distribution Stacked Bar */}
        {evalResult.salary > 0 && (
          <div className="space-y-2 pt-1">
            <div className="h-3 w-full rounded-full bg-[#EEF1EC] dark:bg-[#23302B] overflow-hidden flex">
              <div
                style={{ width: `${evalResult.expenseRatioOfSalary}%` }}
                className="h-full bg-[#D97706] dark:bg-[#F59E0B] transition-all duration-300"
                title={`المصروفات: ${evalResult.expenseRatioOfSalary}%`}
              />
              {!evalResult.isDeficit && (
                <>
                  <div
                    style={{ width: `${evalResult.savingsRateOfSalary}%` }}
                    className="h-full bg-[#0F6B52] dark:bg-[#2EB88A] transition-all duration-300"
                    title={`الادخار: ${evalResult.savingsRateOfSalary}%`}
                  />
                  <div
                    style={{ width: `${evalResult.personalRatioOfSalary}%` }}
                    className="h-full bg-[#64748B] dark:bg-[#94A3B8] transition-all duration-300"
                    title={`الهامش الشخصي: ${evalResult.personalRatioOfSalary}%`}
                  />
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706] dark:bg-[#F59E0B]" />
                  <span>مصروفات {evalResult.expenseRatioOfSalary}%</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#0F6B52] dark:bg-[#2EB88A]" />
                  <span>ادخار {evalResult.savingsRateOfSalary}%</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#64748B] dark:bg-[#94A3B8]" />
                  <span>هامش شخصي {evalResult.personalRatioOfSalary}%</span>
                </span>
              </div>
              <span className="font-semibold text-[#16201B] dark:text-[#EDF2EE]">
                المتبقي الصافي: {formatMad(evalResult.netRemaining)} د.م
              </span>
            </div>
          </div>
        )}

        {/* Deficit Alert if expenses exceed salary */}
        {evalResult.isDeficit && evalResult.salary > 0 && (
          <div className="rounded-2xl bg-[#FFF6F6] dark:bg-[#241415] border border-[#F3C6C6] dark:border-[#52272A] px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-[#B42318] dark:text-[#FCA5A5]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {evalResult.deficitAmount > 0
                ? `المصروفات الشهرية تتجاوز الراتب بـ ${formatMad(evalResult.deficitAmount)} د.م. راجع بنود المصروفات أدناه لإيجاد فائض شهري قابل للادخار.`
                : 'المصروفات تساوي الراتب بالكامل ولا يوجد فائض متبقٍ للادخار حالياً.'}
            </span>
          </div>
        )}
      </section>

      {/* Main 2-Column Interactive Workspace: Inputs (Salary + Expenses) & Scenario + Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/First Column: Salary & Monthly Expenses Table */}
        <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
          <div className="p-5 border-b border-[#EEF1EC] dark:border-[#23302B] space-y-4">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
              <h3 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                1. الدخل والمصروفات الشهرية
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="savings-salary"
                  className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]"
                >
                  الراتب الشهري الصافي (د.م)
                </label>
                <input
                  id="savings-salary"
                  type="number"
                  min={0}
                  step={50}
                  value={data.monthlySalary === 0 ? '' : data.monthlySalary}
                  onChange={(e) => {
                    const n = e.target.value === '' ? 0 : Number(e.target.value);
                    if (Number.isFinite(n) && n >= 0) {
                      setData((prev) => ({ ...prev, monthlySalary: Math.min(10_000_000, n) }));
                    }
                  }}
                  placeholder="6000"
                  className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3 text-base font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="savings-initial"
                  className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]"
                >
                  مدّخرات سابقة (اختياري)
                </label>
                <input
                  id="savings-initial"
                  type="number"
                  min={0}
                  step={100}
                  value={data.initialSavings === 0 ? '' : data.initialSavings}
                  onChange={(e) => {
                    const n = e.target.value === '' ? 0 : Number(e.target.value);
                    if (Number.isFinite(n) && n >= 0) {
                      setData((prev) => ({ ...prev, initialSavings: Math.min(100_000_000, n) }));
                    }
                  }}
                  placeholder="0"
                  className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3 text-sm font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
                />
              </div>
            </div>
          </div>

          {/* Expenses Editable List */}
          <div className="divide-y divide-[#EEF1EC] dark:divide-[#23302B]">
            <div className="px-5 py-2.5 bg-[#FAFBF9] dark:bg-[#131A17] flex items-center justify-between text-[11px] font-semibold text-[#6C7A72] dark:text-[#8CA095]">
              <span>بنود المصروفات الثابتة ({data.expenses.length})</span>
              <span>المبلغ (د.م)</span>
            </div>

            {data.expenses.length === 0 ? (
              <p className="px-5 py-5 text-xs text-[#6C7A72] dark:text-[#8CA095]">
                لم تضف مصروفات بعد. أضف مصروفاتك الشهرية بالأسفل لحساب المتبقي الصافي بدقة.
              </p>
            ) : (
              data.expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE] truncate">
                      {exp.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleToggleExpenseKind(exp.id)}
                      className="text-[11px] text-[#6C7A72] dark:text-[#8CA095] hover:text-[#0F6B52] dark:hover:text-[#34D399]"
                    >
                      {exp.kind === 'essential' ? 'ضروري ثابت' : 'التزام / قسط'} · تغيير
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min={0}
                      step={10}
                      aria-label={`مبلغ ${exp.title}`}
                      value={exp.amount === 0 ? '' : exp.amount}
                      onChange={(e) => handleUpdateExpenseAmount(exp.id, e.target.value)}
                      className="w-24 min-h-[38px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-sm font-mono tabular-nums text-left text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(exp.id)}
                      aria-label={`حذف ${exp.title}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#6C7A72] hover:text-[#C81E1E] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Quick 1-Line Add Expense Form */}
          <form
            onSubmit={handleAddExpense}
            className="p-4 border-t border-[#EEF1EC] dark:border-[#23302B] bg-[#FAFBF9] dark:bg-[#131A17] space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={80}
                value={newExpTitle}
                onChange={(e) => setNewExpTitle(e.target.value)}
                placeholder="أضف مصروفاً (دواء، إنترنت، قسط...)"
                aria-label="اسم المصروف الجديد"
                className="flex-1 min-w-0 min-h-[40px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3 text-xs sm:text-sm text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
              />
              <input
                type="number"
                min={0}
                step={10}
                value={newExpAmount}
                onChange={(e) => setNewExpAmount(e.target.value)}
                placeholder="المبلغ"
                aria-label="مبلغ المصروف الجديد"
                className="w-24 min-h-[40px] rounded-xl bg-white dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-2.5 text-xs sm:text-sm font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
              />
              <button
                type="submit"
                disabled={!newExpTitle.trim() || newExpAmount === ''}
                aria-label="إضافة المصروف"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#0F6B52] text-white flex items-center justify-center hover:bg-[#0C5742] disabled:opacity-45 shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewExpKind('essential')}
                  className={
                    newExpKind === 'essential'
                      ? 'font-bold text-[#0F6B52] dark:text-[#34D399]'
                      : ''
                  }
                >
                  ضروري ثابت
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setNewExpKind('commitment')}
                  className={
                    newExpKind === 'commitment'
                      ? 'font-bold text-[#0F6B52] dark:text-[#34D399]'
                      : ''
                  }
                >
                  التزام / قسط
                </button>
              </div>
              <span className="font-mono tabular-nums font-bold text-[#16201B] dark:text-[#EDF2EE]">
                المتبقي: {formatMad(evalResult.netRemaining)} د.م
              </span>
            </div>
          </form>
        </section>

        {/* Right/Second Column: Scenario Selector, Personal Allowance & Monthly Execution Plan */}
        <div className="lg:col-span-7 space-y-5">
          {/* Scenario Selector & Personal Margin Card */}
          <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
                <h3 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                  2. سيناريو الادخار والهامش الشخصي
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-[#0F6B52] dark:text-[#34D399]">
                {activeScenarioLabel}
              </span>
            </div>

            {/* 4 Interactive Scenario Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SAVINGS_SCENARIOS.map((sc) => {
                const active = data.scenario === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectScenario(sc.id)}
                    className={`min-h-[58px] rounded-2xl border p-2.5 text-right transition-colors flex flex-col justify-between ${
                      active
                        ? 'bg-[#EEF8F4] dark:bg-[#142B23] border-[#0F6B52] dark:border-[#2EB88A] text-[#0F6B52] dark:text-[#6EE7B7]'
                        : 'bg-[#F6F7F5] dark:bg-[#0E1412] border-[#E4E7E2] dark:border-[#25312C] text-[#16201B] dark:text-[#EDF2EE] hover:border-[#0F6B52]/50'
                    }`}
                  >
                    <span className="text-xs font-bold leading-tight">{sc.label}</span>
                    <span className="text-[11px] font-mono tabular-nums opacity-85">
                      {sc.savePct}% ادخار · {sc.personalPct}% شخصي
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleSelectScenario('custom')}
                className={`min-h-[58px] rounded-2xl border p-2.5 text-right transition-colors flex flex-col justify-between ${
                  data.scenario === 'custom'
                    ? 'bg-[#EEF8F4] dark:bg-[#142B23] border-[#0F6B52] dark:border-[#2EB88A] text-[#0F6B52] dark:text-[#6EE7B7]'
                    : 'bg-[#F6F7F5] dark:bg-[#0E1412] border-[#E4E7E2] dark:border-[#25312C] text-[#16201B] dark:text-[#EDF2EE] hover:border-[#0F6B52]/50'
                }`}
              >
                <span className="text-xs font-bold leading-tight">مخصص</span>
                <span className="text-[11px] font-mono tabular-nums opacity-85">
                  {data.customSavePct}% ادخار · {100 - data.customSavePct}% شخصي
                </span>
              </button>
            </div>

            {/* Interactive Precision Slider */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
                <span>تحكم دقيق في تقسيم المتبقي الصافي ({formatMad(evalResult.netRemaining)} د.م)</span>
                <span className="font-mono tabular-nums font-bold text-[#0F6B52] dark:text-[#34D399]">
                  ادخار {evalResult.activeSavePct}% / هامش شخصي {evalResult.activePersonalPct}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                aria-label="نسبة الادخار من المتبقي الصافي"
                value={evalResult.activeSavePct}
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  setData((prev) => ({
                    ...prev,
                    scenario: 'custom',
                    customSavePct: pct,
                  }));
                }}
                className="w-full accent-[#0F6B52] cursor-pointer"
              />
            </div>

            {/* Personal Allowance Breakdown (Monthly / Weekly / Daily) */}
            <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#16201B] dark:text-[#EDF2EE] inline-flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399]" />
                  <span>الهامش الشخصي الحر (مصروفك بلا تأنيب ضمير)</span>
                </span>
              </div>
              <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[#E4E7E2] dark:divide-[#25312C] text-center">
                <div className="px-2">
                  <span className="block text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
                    شهرياً
                  </span>
                  <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                    {formatMad(evalResult.personalAllowanceMonthly)} د.م
                  </span>
                </div>
                <div className="px-2">
                  <span className="block text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
                    أسبوعياً
                  </span>
                  <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#34D399]">
                    {formatMad(evalResult.personalAllowanceWeekly)} د.م
                  </span>
                </div>
                <div className="px-2">
                  <span className="block text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
                    يومياً
                  </span>
                  <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                    {formatMad(evalResult.personalAllowanceDaily)} د.م
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Practical Monthly Execution Plan */}
          <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
              <h3 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                3. كيف تسير عملياً كل شهر؟ (خطة التنفيذ)
              </h3>
            </div>

            <ol className="space-y-2.5 text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-[#EEF8F4] dark:bg-[#152B23] text-[#0F6B52] dark:text-[#34D399] font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  <strong className="text-[#16201B] dark:text-[#EDF2EE]">
                    قاعدة الدفع لنفسك أولاً (يوم نزول الراتب):
                  </strong>{' '}
                  اعزل فوراً مبلغ{' '}
                  <strong className="font-mono tabular-nums text-[#0F6B52] dark:text-[#34D399]">
                    {formatMad(evalResult.monthlySavings)} د.م
                  </strong>{' '}
                  في حساب ادخار منفصل قبل بدء أي إنفاق.
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-[#EEF1EC] dark:bg-[#1E2925] text-[#16201B] dark:text-[#EDF2EE] font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  <strong className="text-[#16201B] dark:text-[#EDF2EE]">
                    تغطية المصروفات والالتزامات الثابتة:
                  </strong>{' '}
                  احجز{' '}
                  <strong className="font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
                    {formatMad(evalResult.totalExpenses)} د.م
                  </strong>{' '}
                  لتغطية بنودك الـ {data.expenses.length} دون خلطها بالهامش الشخصي.
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-[#EEF1EC] dark:bg-[#1E2925] text-[#16201B] dark:text-[#EDF2EE] font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  <strong className="text-[#16201B] dark:text-[#EDF2EE]">
                    سقف الهامش الشخصي الأسبوعي:
                  </strong>{' '}
                  لديك{' '}
                  <strong className="font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                    {formatMad(evalResult.personalAllowanceWeekly)} د.م
                  </strong>{' '}
                  كل أسبوع (أو{' '}
                  <strong className="font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                    {formatMad(evalResult.personalAllowanceDaily)} د.م
                  </strong>{' '}
                  يومياً) للمقهى والتنزه والمصاريف الشخصية؛ وما يفيض منه أضفه للادخار نهاية الشهر.
                </span>
              </li>
            </ol>
          </section>
        </div>
      </div>

      {/* Multi-Horizon Savings Trajectory (3m, 5m, 6m, 1y, 5y) + Full Comparison Table */}
      <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
        <div className="p-5 border-b border-[#EEF1EC] dark:border-[#23302B] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
            <h3 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              4. كم ستدّخر عبر الزمن؟ (جدول التوقعات ومقارنة السيناريوهات)
            </h3>
          </div>
          <span className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
            بناءً على ادخار {formatMad(evalResult.monthlySavings)} د.م شهرياً
            {data.initialSavings > 0 ? ` + رصيد سابق ${formatMad(data.initialSavings)} د.م` : ''}
          </span>
        </div>

        {/* Visual Milestone Bars for 3m, 5m, 6m, 1y, 5y */}
        <div className="p-5 border-b border-[#EEF1EC] dark:border-[#23302B] grid grid-cols-2 sm:grid-cols-5 gap-3">
          {keyMilestones.map((m) => {
            const pct = Math.max(8, Math.round((m.totalWithInitial / maxMilestoneTotal) * 100));
            const highlight = m.months === 12 || m.months === 60;
            return (
              <div
                key={m.months}
                className={`rounded-2xl p-3.5 border space-y-2 ${
                  highlight
                    ? 'bg-[#EEF8F4] dark:bg-[#12261F] border-[#C3E3D6] dark:border-[#224A3C]'
                    : 'bg-[#F6F7F5] dark:bg-[#0E1412] border-[#E4E7E2] dark:border-[#25312C]'
                }`}
              >
                <span className="block text-xs font-semibold text-[#4E5D55] dark:text-[#9EB0A6]">
                  بعد {m.shortLabel}
                </span>
                <p
                  className={`text-lg sm:text-xl font-bold font-mono tabular-nums leading-tight ${
                    highlight
                      ? 'text-[#0F6B52] dark:text-[#34D399]'
                      : 'text-[#16201B] dark:text-[#EDF2EE]'
                  }`}
                >
                  {formatMad(m.totalWithInitial)}
                  <span className="text-[11px] font-sans font-normal mr-1">د.م</span>
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#E4E7E2] dark:bg-[#23302B] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0F6B52] dark:bg-[#2EB88A] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* High-Density Comparison Matrix Across All Horizons & Scenarios */}
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#EEF1EC] dark:border-[#23302B] bg-[#FAFBF9] dark:bg-[#131A17] text-[11px] sm:text-xs font-semibold text-[#6C7A72] dark:text-[#8CA095]">
                <th className="py-3 px-4 whitespace-nowrap">المدة الزمنية</th>
                <th className="py-3 px-4 whitespace-nowrap text-[#0F6B52] dark:text-[#34D399]">
                  خطتك المختارة ({evalResult.activeSavePct}%)
                </th>
                <th className="py-3 px-4 whitespace-nowrap">مريح (50%)</th>
                <th className="py-3 px-4 whitespace-nowrap">متوازن (70%)</th>
                <th className="py-3 px-4 whitespace-nowrap">صارم (85%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EC] dark:divide-[#23302B] text-xs sm:text-sm">
              {evalResult.projections.map((row) => (
                <tr
                  key={row.months}
                  className="hover:bg-[#FAFBF9] dark:hover:bg-[#1A2420] transition-colors"
                >
                  <td className="py-3 px-4 font-semibold text-[#16201B] dark:text-[#EDF2EE] whitespace-nowrap">
                    {row.label}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-bold text-[#0F6B52] dark:text-[#34D399] whitespace-nowrap">
                    {formatMad(row.totalWithInitial)} د.م
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#4E5D55] dark:text-[#9EB0A6] whitespace-nowrap">
                    {formatMad(row.comfortableTotal)} د.م
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#4E5D55] dark:text-[#9EB0A6] whitespace-nowrap">
                    {formatMad(row.balancedTotal)} د.م
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#4E5D55] dark:text-[#9EB0A6] whitespace-nowrap">
                    {formatMad(row.strictTotal)} د.م
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Custom Months & Target Financial Goal Calculators */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Custom Duration Calculator */}
        <section className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
            <h3 className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
              احسب ادخارك لأي مدة تختارها
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <label
              htmlFor="custom-months-input"
              className="text-xs text-[#4E5D55] dark:text-[#9EB0A6] shrink-0"
            >
              عدد الأشهر:
            </label>
            <input
              id="custom-months-input"
              type="number"
              min={1}
              max={240}
              value={data.customMonths}
              onChange={(e) => {
                const m = Math.max(1, Math.min(240, Math.round(Number(e.target.value) || 1)));
                setData((prev) => ({ ...prev, customMonths: m }));
              }}
              className="w-24 min-h-[40px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3 text-sm font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
            />
            <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
              ({formatDurationArabic(data.customMonths)})
            </span>
          </div>

          <div className="pt-1 flex items-baseline justify-between border-t border-[#EEF1EC] dark:border-[#23302B]">
            <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
              الإجمالي المتوقع:
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#34D399]">
              {formatMad(evalResult.customMonthsTotal)}{' '}
              <span className="text-xs font-sans font-normal">د.م</span>
            </span>
          </div>
        </section>

        {/* Financial Goal Reverse Calculator */}
        <section className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#0F6B52] dark:text-[#34D399] shrink-0" />
            <h3 className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE]">
              متى أصل إلى هدفي المالي؟
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <label
              htmlFor="target-goal-input"
              className="text-xs text-[#4E5D55] dark:text-[#9EB0A6] shrink-0"
            >
              المبلغ المستهدف (د.م):
            </label>
            <input
              id="target-goal-input"
              type="number"
              min={0}
              step={1000}
              value={data.targetGoalAmount === 0 ? '' : data.targetGoalAmount}
              onChange={(e) => {
                const val = e.target.value === '' ? 0 : Number(e.target.value);
                if (Number.isFinite(val) && val >= 0) {
                  setData((prev) => ({ ...prev, targetGoalAmount: Math.min(100_000_000, val) }));
                }
              }}
              placeholder="30000"
              className="flex-1 max-w-[160px] min-h-[40px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3 text-sm font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
            />
          </div>

          <div className="pt-1 flex items-baseline justify-between gap-2 border-t border-[#EEF1EC] dark:border-[#23302B]">
            <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
              المدة اللازمة بخطتك الحالية:
            </span>
            <span className="text-base sm:text-lg font-bold text-[#0F6B52] dark:text-[#34D399] tabular-nums">
              {data.targetGoalAmount <= 0
                ? 'أدخل مبلغ الهدف'
                : evalResult.monthsToTargetGoal === null
                  ? 'يلزم وجود فائض للادخار'
                  : formatDurationArabic(evalResult.monthsToTargetGoal)}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
