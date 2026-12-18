import React, { useState } from 'react';
import { Check, Plus, ShieldCheck, Trash2, Wallet } from 'lucide-react';
import {
  Bill,
  ChallengeKPIs,
  MicroEntryKind,
  MicroFinanceEntry,
  SCHEMA_LIMITS,
} from '../types/challenge';
import { SavingsSheetView } from './SavingsSheetView';

interface FinanceViewProps {
  bills: Bill[];
  microEntries: MicroFinanceEntry[];
  kpis: ChallengeKPIs;
  onAddBill: (title: string, amountMad: number, targetMonth: 1 | 2 | 3, notes: string) => Promise<void>;
  onMarkBillPaid: (billId: string) => Promise<void>;
  onDeleteBill: (billId: string) => Promise<void>;
  onAddMicroEntry: (title: string, amountMad: number, kind: MicroEntryKind) => Promise<void>;
  onDeleteMicroEntry: (entryId: string) => Promise<void>;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  bills,
  microEntries,
  kpis,
  onAddBill,
  onMarkBillPaid,
  onDeleteBill,
  onAddMicroEntry,
  onDeleteMicroEntry,
}) => {
  const [section, setSection] = useState<'savings' | 'bills' | 'micro'>('savings');
  const [monthFilter, setMonthFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [confirmPaidId, setConfirmPaidId] = useState<string | null>(null);

  // Add Bill state
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billMonth, setBillMonth] = useState<1 | 2 | 3>(1);
  const [billNotes, setBillNotes] = useState('');

  // Add Micro-Entry state
  const [microTitle, setMicroTitle] = useState('');
  const [microAmount, setMicroAmount] = useState('');

  const filteredBills = bills.filter((b) =>
    monthFilter === 'all' ? true : b.targetMonth === monthFilter
  );

  const handleBillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(billAmount);
    if (!billTitle.trim() || !Number.isFinite(numeric) || numeric < 0) return;
    await onAddBill(billTitle, numeric, billMonth, billNotes);
    setBillTitle('');
    setBillAmount('');
    setBillNotes('');
  };

  const handleMicroSubmit = async (kind: MicroEntryKind) => {
    const numeric = Number(microAmount);
    if (!microTitle.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    await onAddMicroEntry(microTitle, numeric, kind);
    setMicroTitle('');
    setMicroAmount('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
          الانضباط المالي والفواتير (د.م)
        </h1>
        <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6] mt-0.5">
          تصفية 100% من الفواتير المتراكمة وتحويل المصاريف العفوية المتفاداة إلى وفورات ملموسة
        </p>
      </div>

      {/* Compact Single-Card 3-Column Financial Summary Strip */}
      <section className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] grid grid-cols-3 divide-x divide-x-reverse divide-[#EEF1EC] dark:divide-[#23302B]">
        <div className="p-3 sm:p-4 text-center space-y-0.5">
          <span className="block text-[11px] sm:text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
            المسددة
          </span>
          <p className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#2EB88A]">
            {kpis.paidBillsMad}
            <span className="text-[10px] sm:text-xs font-sans font-normal mr-1">د.م</span>
          </p>
        </div>

        <div className="p-3 sm:p-4 text-center space-y-0.5">
          <span className="block text-[11px] sm:text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
            المتبقية
          </span>
          <p className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
            {kpis.remainingBillsMad}
            <span className="text-[10px] sm:text-xs font-sans font-normal mr-1">د.م</span>
          </p>
        </div>

        <div className="p-3 sm:p-4 text-center space-y-0.5">
          <span className="block text-[11px] sm:text-xs text-[#4E5D55] dark:text-[#9EB0A6]">
            الموفّرة
          </span>
          <p className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#2EB88A]">
            {kpis.totalSavedMad}
            <span className="text-[10px] sm:text-xs font-sans font-normal mr-1">د.م</span>
          </p>
        </div>
      </section>

      {/* 3-Tab Segmented Section Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#EEF1EC] dark:bg-[#161E1B]">
        <button
          type="button"
          onClick={() => setSection('savings')}
          className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
            section === 'savings'
              ? 'bg-white dark:bg-[#24312C] text-[#0F6B52] dark:text-[#34D399] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          ورقة الادخار
        </button>
        <button
          type="button"
          onClick={() => setSection('bills')}
          className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
            section === 'bills'
              ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          الفواتير ({bills.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('micro')}
          className={`min-h-[44px] px-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap truncate ${
            section === 'micro'
              ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
              : 'text-[#4E5D55] dark:text-[#9EB0A6]'
          }`}
        >
          الوفورات ({microEntries.length})
        </button>
      </div>

      {section === 'savings' ? (
        <SavingsSheetView />
      ) : section === 'bills' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add New Bill Form */}
          <form
            onSubmit={(e) => void handleBillSubmit(e)}
            className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-4"
          >
            <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              حصر فاتورة متراكمة جديدة
            </h2>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                  اسم الفاتورة أو المستحق
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.BILL_TITLE_MAX_LENGTH}
                  value={billTitle}
                  onChange={(e) => setBillTitle(e.target.value)}
                  placeholder="مثال: فاتورة الماء والكهرباء"
                  className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm focus:outline-none focus:border-[#0F6B52]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                    المبلغ (د.م)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.5"
                    max={SCHEMA_LIMITS.BILL_MAX_AMOUNT}
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    placeholder="280"
                    className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#0F6B52]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                    شهر السداد المستهدف
                  </label>
                  <select
                    value={billMonth}
                    onChange={(e) => setBillMonth(Number(e.target.value) as 1 | 2 | 3)}
                    className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3 text-sm focus:outline-none focus:border-[#0F6B52]"
                  >
                    <option value={1}>الشهر الأول</option>
                    <option value={2}>الشهر الثاني</option>
                    <option value={3}>الشهر الثالث</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                  ملاحظات (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.BILL_NOTES_MAX_LENGTH}
                  value={billNotes}
                  onChange={(e) => setBillNotes(e.target.value)}
                  placeholder="أولوية عاجلة أو رقم العقد..."
                  className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm focus:outline-none focus:border-[#0F6B52]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742]"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة الفاتورة للجدول</span>
            </button>
          </form>

          {/* Bills List */}
          <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEF1EC] dark:border-[#23302B] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                سجل الفواتير
              </h2>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF1EC] dark:bg-[#0E1412]">
                {(['all', 1, 2, 3] as const).map((m) => (
                  <button
                    key={String(m)}
                    type="button"
                    onClick={() => setMonthFilter(m)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                      monthFilter === m
                        ? 'bg-white dark:bg-[#24312C] text-[#16201B] dark:text-[#EDF2EE]'
                        : 'text-[#4E5D55] dark:text-[#9EB0A6]'
                    }`}
                  >
                    {m === 'all' ? 'الكل' : `شهر ${m}`}
                  </button>
                ))}
              </div>
            </div>

            {filteredBills.length === 0 ? (
              <p className="p-6 text-sm text-[#6C7A72] dark:text-[#8CA095]">
                لا توجد فواتير مسجلة في هذا التصنيف.
              </p>
            ) : (
              <div className="divide-y divide-[#EEF1EC] dark:divide-[#23302B]">
                {filteredBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="px-5 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p
                        className={`text-sm font-semibold ${
                          bill.status === 'paid'
                            ? 'text-[#4E5D55] dark:text-[#9EB0A6] line-through'
                            : 'text-[#16201B] dark:text-[#EDF2EE]'
                        }`}
                      >
                        {bill.title}
                      </p>
                      <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                        الشهر {bill.targetMonth} ·{' '}
                        <span
                          className={
                            bill.status === 'paid'
                              ? 'text-[#0F6B52] dark:text-[#2EB88A] font-semibold'
                              : 'text-[#B45309] dark:text-[#FBBF24] font-semibold'
                          }
                        >
                          {bill.status === 'paid' ? 'مسددة بالكامل' : 'متبقية للسداد'}
                        </span>
                        {bill.notes ? ` · ${bill.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-base font-bold font-mono tabular-nums text-[#16201B] dark:text-[#EDF2EE]">
                        {bill.amountMad} د.م
                      </span>

                      {bill.status === 'pending' &&
                        (confirmPaidId === bill.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onMarkBillPaid(bill.id);
                              setConfirmPaidId(null);
                            }}
                            className="min-h-[40px] px-3 rounded-xl bg-[#0F6B52] text-white text-xs font-semibold hover:bg-[#0C5742] whitespace-nowrap"
                          >
                            تأكيد السداد
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmPaidId(bill.id)}
                            className="min-h-[40px] px-3 rounded-xl border border-[#C3E3D6] dark:border-[#224A3C] text-[#0F6B52] dark:text-[#2EB88A] text-xs font-semibold hover:bg-[#E6F3EE] dark:hover:bg-[#153027] whitespace-nowrap"
                          >
                            تم السداد
                          </button>
                        ))}

                      <button
                        type="button"
                        onClick={() => void onDeleteBill(bill.id)}
                        aria-label="حذف الفاتورة"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6C7A72] hover:text-red-600 hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Impulse Pause / Savings Capture Form */}
          <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#0F6B52] dark:text-[#2EB88A] shrink-0" />
              <div>
                <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                  توقّف واسأل: هل هو ضروري؟
                </h2>
                <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  كل شراء عفوي تتراجع عنه يُضاف فوراً إلى رصيد وفوراتك
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                  بند المصروف الصغير
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.MICRO_TITLE_MAX_LENGTH}
                  value={microTitle}
                  onChange={(e) => setMicroTitle(e.target.value)}
                  placeholder="مثال: قهوة خارجية، وجبة سريعة، شراء عفوي..."
                  className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm focus:outline-none focus:border-[#0F6B52]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                  القيمة (د.م)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  max={SCHEMA_LIMITS.MICRO_MAX_AMOUNT}
                  value={microAmount}
                  onChange={(e) => setMicroAmount(e.target.value)}
                  placeholder="20"
                  className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#0F6B52]"
                />
                {/* Quick-Tap Common Amounts */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[10, 20, 50, 100].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setMicroAmount(String(amt))}
                      className={`min-h-[36px] rounded-xl border text-xs font-mono tabular-nums font-semibold transition-colors ${
                        microAmount === String(amt)
                          ? 'bg-[#E6F3EE] dark:bg-[#163228] border-[#0F6B52] dark:border-[#2EB88A] text-[#0F6B52] dark:text-[#6EE7B7]'
                          : 'bg-[#F6F7F5] dark:bg-[#0E1412] border-[#E4E7E2] dark:border-[#25312C] text-[#4E5D55] dark:text-[#9EB0A6] hover:border-[#0F6B52]'
                      }`}
                    >
                      {amt} د.م
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleMicroSubmit('saved')}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742]"
              >
                <Check className="w-4 h-4" />
                <span>تراجعت ووفّرته</span>
              </button>
              <button
                type="button"
                onClick={() => void handleMicroSubmit('spent')}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] text-[#16201B] dark:text-[#EDF2EE] text-sm font-medium hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
              >
                <Wallet className="w-4 h-4" />
                <span>سجّل كمصروف</span>
              </button>
            </div>
          </section>

          {/* Micro Entries Feed */}
          <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEF1EC] dark:border-[#23302B] flex items-center justify-between gap-2">
              <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                سجل الوفورات والمصاريف الصغيرة
              </h2>
              <span className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                وفورات: {kpis.totalSavedMad} د.م · مصروفات: {kpis.totalSpentMad} د.م
              </span>
            </div>

            {microEntries.length === 0 ? (
              <p className="p-6 text-sm text-[#6C7A72] dark:text-[#8CA095]">
                لم تسجل أي عمليات بعد. ابدأ برصد أول مبلغ وفّرته اليوم.
              </p>
            ) : (
              <div className="divide-y divide-[#EEF1EC] dark:divide-[#23302B]">
                {microEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-5 py-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE] truncate">
                        {entry.title}
                      </p>
                      <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] tabular-nums">
                        {entry.dateStr} ·{' '}
                        <span
                          className={
                            entry.kind === 'saved'
                              ? 'text-[#0F6B52] dark:text-[#2EB88A] font-semibold'
                              : 'text-[#B45309] dark:text-[#FBBF24] font-semibold'
                          }
                        >
                          {entry.kind === 'saved' ? 'مبلغ موفّر' : 'مصروف مسجّل'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-base font-bold font-mono tabular-nums ${
                          entry.kind === 'saved'
                            ? 'text-[#0F6B52] dark:text-[#2EB88A]'
                            : 'text-[#16201B] dark:text-[#EDF2EE]'
                        }`}
                      >
                        {entry.kind === 'saved' ? '+' : '-'}
                        {entry.amountMad} د.م
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteMicroEntry(entry.id)}
                        aria-label="حذف السجل"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6C7A72] hover:text-red-600 hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
