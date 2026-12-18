export type ExpenseKind = 'essential' | 'commitment';

export interface SavingsExpenseItem {
  id: string;
  title: string;
  amount: number;
  kind: ExpenseKind;
}

export type SavingsScenarioId = 'comfortable' | 'balanced' | 'strict' | 'custom';

export interface SavingsSheetData {
  monthlySalary: number;
  initialSavings: number;
  expenses: SavingsExpenseItem[];
  scenario: SavingsScenarioId;
  /** Percentage (10..100) of netRemaining allocated to savings when scenario === 'custom' */
  customSavePct: number;
  /** Optional custom goal amount in MAD to compute time-to-goal */
  targetGoalAmount: number;
  /** Optional custom month count for ad-hoc horizon preview */
  customMonths: number;
}

export interface ScenarioDefinition {
  id: Exclude<SavingsScenarioId, 'custom'>;
  label: string;
  savePct: number;
  personalPct: number;
  tagline: string;
}

export const SAVINGS_SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'comfortable',
    label: 'مريح',
    savePct: 50,
    personalPct: 50,
    tagline: 'توازن مريح: نصف المتبقي للادخار ونصفه للهامش الشخصي',
  },
  {
    id: 'balanced',
    label: 'متوازن (موصى به)',
    savePct: 70,
    personalPct: 30,
    tagline: 'نمو سريع ومستقر مع متنفس شخصي أسبوعي مريح',
  },
  {
    id: 'strict',
    label: 'طموح / صارم',
    savePct: 85,
    personalPct: 15,
    tagline: 'أقصى سرعة ادخار لبناء رأس مال في أقصر مدة',
  },
];

export interface HorizonProjection {
  months: number;
  label: string;
  shortLabel: string;
  savedOnly: number;
  totalWithInitial: number;
  comfortableTotal: number;
  balancedTotal: number;
  strictTotal: number;
}

export interface SavingsEvaluation {
  salary: number;
  totalExpenses: number;
  essentialExpenses: number;
  commitmentExpenses: number;
  netRemaining: number;
  isDeficit: boolean;
  deficitAmount: number;
  activeSavePct: number;
  activePersonalPct: number;
  monthlySavings: number;
  personalAllowanceMonthly: number;
  personalAllowanceWeekly: number;
  personalAllowanceDaily: number;
  expenseRatioOfSalary: number;
  savingsRateOfSalary: number;
  personalRatioOfSalary: number;
  healthStatus: 'excellent' | 'good' | 'fair' | 'deficit';
  healthLabel: string;
  projections: HorizonProjection[];
  customMonthsTotal: number;
  monthsToTargetGoal: number | null;
}

const STORAGE_KEY = 'challenge_90_savings_sheet_v1';

export const PROJECTION_HORIZONS: { months: number; label: string; shortLabel: string }[] = [
  { months: 3, label: '3 أشهر (90 يوماً)', shortLabel: '3 أشهر' },
  { months: 5, label: '5 أشهر', shortLabel: '5 أشهر' },
  { months: 6, label: '6 أشهر (نصف سنة)', shortLabel: '6 أشهر' },
  { months: 12, label: 'سنة واحدة (12 شهراً)', shortLabel: 'سنة' },
  { months: 24, label: 'سنتان (24 شهراً)', shortLabel: 'سنتان' },
  { months: 36, label: '3 سنوات (36 شهراً)', shortLabel: '3 سنوات' },
  { months: 60, label: '5 سنوات (60 شهراً)', shortLabel: '5 سنوات' },
];

export function createDefaultSavingsSheet(): SavingsSheetData {
  return {
    monthlySalary: 6000,
    initialSavings: 0,
    expenses: [
      { id: 'exp_rent', title: 'السكن / الكراء', amount: 1500, kind: 'essential' },
      { id: 'exp_food', title: 'التغذية والبيت', amount: 1200, kind: 'essential' },
      { id: 'exp_utils', title: 'الماء والكهرباء والإنترنت', amount: 400, kind: 'essential' },
      { id: 'exp_transport', title: 'النقل والتنقل', amount: 300, kind: 'essential' },
    ],
    scenario: 'balanced',
    customSavePct: 65,
    targetGoalAmount: 30000,
    customMonths: 9,
  };
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeSavingsSheetData(raw: unknown): SavingsSheetData {
  const defaults = createDefaultSavingsSheet();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Partial<SavingsSheetData>;

  const validScenarios: SavingsScenarioId[] = ['comfortable', 'balanced', 'strict', 'custom'];
  const scenario: SavingsScenarioId = validScenarios.includes(obj.scenario as SavingsScenarioId)
    ? (obj.scenario as SavingsScenarioId)
    : defaults.scenario;

  const expenses: SavingsExpenseItem[] = Array.isArray(obj.expenses)
    ? obj.expenses
        .filter((e) => e && typeof e === 'object' && typeof e.title === 'string')
        .slice(0, 40)
        .map((e, idx) => ({
          id:
            typeof e.id === 'string' && e.id.trim().length > 0
              ? e.id.slice(0, 48)
              : `exp_${idx}_${Date.now()}`,
          title: String(e.title).trim().slice(0, 80),
          amount: Math.round(clamp(Number(e.amount) || 0, 0, 10_000_000) * 100) / 100,
          kind: (e.kind === 'commitment' ? 'commitment' : 'essential') as ExpenseKind,
        }))
        .filter((e) => e.title.length > 0)
    : defaults.expenses;

  return {
    monthlySalary: Math.round(clamp(Number(obj.monthlySalary ?? defaults.monthlySalary), 0, 10_000_000) * 100) / 100,
    initialSavings: Math.round(clamp(Number(obj.initialSavings ?? 0), 0, 100_000_000) * 100) / 100,
    expenses,
    scenario,
    customSavePct: Math.round(clamp(Number(obj.customSavePct ?? defaults.customSavePct), 10, 100)),
    targetGoalAmount: Math.round(clamp(Number(obj.targetGoalAmount ?? defaults.targetGoalAmount), 0, 100_000_000)),
    customMonths: Math.round(clamp(Number(obj.customMonths ?? defaults.customMonths), 1, 240)),
  };
}

export function loadSavingsSheet(): SavingsSheetData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSavingsSheet();
    return sanitizeSavingsSheetData(JSON.parse(raw));
  } catch {
    return createDefaultSavingsSheet();
  }
}

export function saveSavingsSheet(data: SavingsSheetData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function getActiveSavePct(data: SavingsSheetData): number {
  if (data.scenario === 'custom') {
    return clamp(Math.round(data.customSavePct), 10, 100);
  }
  const found = SAVINGS_SCENARIOS.find((s) => s.id === data.scenario);
  return found ? found.savePct : 70;
}

export function evaluateSavingsSheet(data: SavingsSheetData): SavingsEvaluation {
  const salary = Math.max(0, data.monthlySalary);
  let essentialExpenses = 0;
  let commitmentExpenses = 0;
  for (const item of data.expenses) {
    const val = Math.max(0, item.amount);
    if (item.kind === 'commitment') commitmentExpenses += val;
    else essentialExpenses += val;
  }
  const totalExpenses = Math.round((essentialExpenses + commitmentExpenses) * 100) / 100;
  const rawNet = Math.round((salary - totalExpenses) * 100) / 100;
  const isDeficit = rawNet <= 0;
  const deficitAmount = rawNet < 0 ? Math.abs(rawNet) : 0;
  const netRemaining = Math.max(0, rawNet);

  const activeSavePct = getActiveSavePct(data);
  const activePersonalPct = 100 - activeSavePct;

  const monthlySavings = Math.round(netRemaining * (activeSavePct / 100));
  const personalAllowanceMonthly = Math.max(0, Math.round(netRemaining - monthlySavings));
  const personalAllowanceWeekly = Math.round(personalAllowanceMonthly / 4.33);
  const personalAllowanceDaily = Math.round(personalAllowanceMonthly / 30);

  const safeSalary = salary > 0 ? salary : 1;
  const expenseRatioOfSalary = salary > 0 ? Math.min(100, Math.round((totalExpenses / safeSalary) * 100)) : 0;
  const savingsRateOfSalary = salary > 0 ? Math.round((monthlySavings / safeSalary) * 100) : 0;
  const personalRatioOfSalary = salary > 0 ? Math.round((personalAllowanceMonthly / safeSalary) * 100) : 0;

  let healthStatus: SavingsEvaluation['healthStatus'] = 'fair';
  let healthLabel = 'بداية جيدة — يمكن رفع نسبة الادخار';
  if (salary === 0) {
    healthStatus = 'fair';
    healthLabel = 'أدخل الراتب الشهري لاحتساب خطتك';
  } else if (isDeficit) {
    healthStatus = 'deficit';
    healthLabel = 'عجز شهري — المصروفات تتجاوز الراتب';
  } else if (savingsRateOfSalary >= 30) {
    healthStatus = 'excellent';
    healthLabel = 'خطة ادخار قوية وممتازة';
  } else if (savingsRateOfSalary >= 15) {
    healthStatus = 'good';
    healthLabel = 'خطة ادخار صحية ومتوازنة';
  }

  const initial = Math.max(0, data.initialSavings);
  const comfortableMonthly = Math.round(netRemaining * 0.5);
  const balancedMonthly = Math.round(netRemaining * 0.7);
  const strictMonthly = Math.round(netRemaining * 0.85);

  const projections: HorizonProjection[] = PROJECTION_HORIZONS.map((h) => ({
    months: h.months,
    label: h.label,
    shortLabel: h.shortLabel,
    savedOnly: monthlySavings * h.months,
    totalWithInitial: initial + monthlySavings * h.months,
    comfortableTotal: initial + comfortableMonthly * h.months,
    balancedTotal: initial + balancedMonthly * h.months,
    strictTotal: initial + strictMonthly * h.months,
  }));

  const customMonths = Math.max(1, Math.round(data.customMonths || 1));
  const customMonthsTotal = initial + monthlySavings * customMonths;

  let monthsToTargetGoal: number | null = null;
  if (data.targetGoalAmount > 0) {
    const remainingToGoal = Math.max(0, data.targetGoalAmount - initial);
    if (remainingToGoal === 0) {
      monthsToTargetGoal = 0;
    } else if (monthlySavings > 0) {
      monthsToTargetGoal = Math.ceil(remainingToGoal / monthlySavings);
    }
  }

  return {
    salary,
    totalExpenses,
    essentialExpenses,
    commitmentExpenses,
    netRemaining,
    isDeficit,
    deficitAmount,
    activeSavePct,
    activePersonalPct,
    monthlySavings,
    personalAllowanceMonthly,
    personalAllowanceWeekly,
    personalAllowanceDaily,
    expenseRatioOfSalary,
    savingsRateOfSalary,
    personalRatioOfSalary,
    healthStatus,
    healthLabel,
    projections,
    customMonthsTotal,
    monthsToTargetGoal,
  };
}

export function formatMad(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatDurationArabic(totalMonths: number): string {
  if (totalMonths <= 0) return 'تم بلوغ الهدف!';
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  const yearStr =
    years === 0
      ? ''
      : years === 1
        ? 'سنة واحدة'
        : years === 2
          ? 'سنتان'
          : years <= 10
            ? `${years} سنوات`
            : `${years} سنة`;

  const monthStr =
    months === 0
      ? ''
      : months === 1
        ? 'شهر واحد'
        : months === 2
          ? 'شهران'
          : months <= 10
            ? `${months} أشهر`
            : `${months} شهراً`;

  if (yearStr && monthStr) return `${yearStr} و ${monthStr}`;
  return yearStr || monthStr;
}
