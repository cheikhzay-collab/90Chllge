import { Bill, MicroFinanceEntry, PendingFile } from '../types/challenge';

export interface DiagnosticPillar {
  id: string;
  domain: string;
  problem: string;
  solution: string;
  target90Days: string;
}

export interface RoadmapPhase {
  month: 1 | 2 | 3;
  title: string;
  dayRange: string;
  motto: string;
  executionFocus: string;
  expectedOutcome: string;
}

export interface DailyHabitDefinition {
  number: number;
  key:
    | 'noSmartphone'
    | 'eyeRest4515'
    | 'breakfastBeforeCoffee'
    | 'surahBaqarah'
    | 'walkingExercise'
    | 'readingWriting'
    | 'prayersAdhkar'
    | 'noImpulseSpending';
  iconId: string;
  emoji: string;
  title: string;
  shortLabel: string;
  application: string;
  isCoreSeven: boolean;
}

export interface IronRule {
  number: number;
  title: string;
  detail: string;
}

export const DIAGNOSTIC_PILLARS: DiagnosticPillar[] = [
  {
    id: 'digital',
    domain: 'الإدمان الرقمي',
    problem:
      'إدمان الهاتف الذكي والسوشيال ميديا منذ 2010، هدر ساعات يومياً، تشتت الانتباه المستمر، وضعف التركيز.',
    solution:
      'الامتناع التام عن السوشيال ميديا وتطبيقات الهاتف الذكي، تحويل الهاتف لأداة اتصال ضروري فقط، واستبدال الشاشات بساعات العمل العميق والقراءة والكتابة.',
    target90Days: '90 يوماً كاملة من التطهير الرقمي واستعادة التركيز الصافي.',
  },
  {
    id: 'eyes-body',
    domain: 'صحة العين والجسد',
    problem:
      'ألم حاد في العينين من ضوء الشمس والشاشات، توتر وتيبس العضلات، ومشاكل الهضم الناتجة عن الجلوس المطول أمام الحاسوب.',
    solution:
      'تطبيق قاعدة 45/15 الصارمة (45 دقيقة تركيز أمام الشاشة تليها 15 دقيقة وقوف وحركة وتمارين للعين والنظر لمدى بعيد)، مع المشي يومياً 40-60 دقيقة وتمدد صباحي.',
    target90Days: 'زوال ألم العين، انخفاض التوتر الجسدي، وتخفيف آلام الظهر.',
  },
  {
    id: 'nutrition',
    domain: 'التغذية والطاقة',
    problem:
      'شرب القهوة على معدة فارغة دون إفطار، مما يسبب التهابات واضطرابات هضمية وارتفاع حاد في التوتر والقلق العصبي طوال الصباح.',
    solution:
      'قاعدة حديدية لا كسر لها: تناول فطور صحي ومغذي مسبقاً قبل ارتشاف أول قطرة قهوة، وشرب كوبين من الماء أول الاستيقاظ.',
    target90Days: '90 يوماً التزام بفطور صحي واستقرار كامل في الجهاز الهضمي والهدوء.',
  },
  {
    id: 'productivity',
    domain: 'الإنتاجية ومكافحة التسويف',
    problem:
      'فتح ملفات ومشاريع متعددة في وقت واحد وتركها معلقة، التأجيل المستمر، التسويف والشعور بالإرهاق الذهني وتأنيب الضمير.',
    solution:
      'قاعدة ملف واحد في كل مرة (Single-Tasking): منع فتح أي ملف جديد حتى يتم إغلاق وسحق الملف الحالي، واستخدام قاعدة الـ 5 دقائق لكسر حاجز البدء.',
    target90Days: 'إغلاق جميع الملفات العالقة الـ 15 المتراكمة وتنظيف سطح المكتب والذهن.',
  },
  {
    id: 'spiritual',
    domain: 'الجانب الروحي والنفسي',
    problem:
      'التشتت الروحي، فوات صلوات الجماعة، قلة الأذكار، والشعور بالخواء الداخلي نتيجة الصخب الرقمي والضغوط اليومية.',
    solution:
      'قراءة سورة البقرة يومياً كاملة، ختم القرآن شهرياً (حزبان يومياً)، المحافظة على الصلوات الخمس في المسجد مع الجماعة، وأذكار الصباح والمساء.',
    target90Days: '90 ختمة لسورة البقرة، 3 ختمات للقرآن، وهدوء وسكينة تامة.',
  },
  {
    id: 'bills',
    domain: 'الفواتير المتراكمة',
    problem:
      'تأجيل سداد الفواتير والمستحقات، مما يراكم غرامات وقلقاً مستمراً يطارد التفكير ويزيد العبء النفسي.',
    solution:
      'حصر شامل لجميع الفواتير المتأخرة، وتوزيع سدادها على أشهر التحدي الثلاثة حسب الأولوية، وتصفيتها أولاً بأول دون تسويف.',
    target90Days: 'تصفير 100% من الفواتير المتراكمة بنهاية الشهر الثالث واستعادة راحة البال.',
  },
  {
    id: 'micro-expenses',
    domain: 'المصاريف الصغيرة المتناثرة',
    problem:
      'مشتريات عفوية وقهوة خارجية ووجبات سريعة تلتهم مبالغ كبيرة غير محسوبة بنهاية كل شهر من الأجرة الشهرية.',
    solution:
      'رصد يومي دقيق لكل مصروف، التفكير قبل الدفع (هل هو ضروري؟)، تحويل المبالغ غير المصروفة إلى وفورات مرئية في الجدول.',
    target90Days: 'توفير مئات الدراهم شهرياً، وترسيخ وعي مالي رصين ودائم.',
  },
];

export const ROADMAP_PHASES: RoadmapPhase[] = [
  {
    month: 1,
    title: 'الشهر الأول',
    dayRange: 'الأيام 1 - 30',
    motto: 'التطهير الرقمي وكسر العادات القديمة',
    executionFocus:
      'الصدمة الإيجابية والانفصال الحاسم عن الهاتف والسوشيال ميديا، ترسيخ قاعدة 45/15، وتناول الفطور الصحي قبل أي قهوة.',
    expectedOutcome:
      'كسر متلازمة دوبامين الهاتف، زوال الصداع، واستعادة 4 ساعات تركيز يومية صافية.',
  },
  {
    month: 2,
    title: 'الشهر الثاني',
    dayRange: 'الأيام 31 - 60',
    motto: 'تثبيت الإيقاع والعمق وإغلاق الملفات',
    executionFocus:
      'ترسيخ العمل العميق 4 ساعات بشكل يومي سلس، تطبيق قاعدة ملف واحد في كل مرة وإغلاق الملفات العالقة واحداً تلو الآخر، وبدء تصفية الفواتير.',
    expectedOutcome:
      'إنجاز 50% من الملفات المتراكمة، تحسن هائل في صحة العين والظهر، وراحة مالية أولية.',
  },
  {
    month: 3,
    title: 'الشهر الثالث',
    dayRange: 'الأيام 61 - 90',
    motto: 'الإتقان، الاستدامة، وتصفير الفواتير',
    executionFocus:
      'تحويل العادات الـ 7 إلى هوية طبيعية لا تتطلب جهداً، تصفير ما تبقى من فواتير مؤجلة، واستقرار مالي وبدني وذهني راسخ.',
    expectedOutcome:
      'حياة جديدة خالية من الإدمان الرقمي، عينان سليمتان، فواتير مسددة، وعادات ربانية وصحية متجذرة.',
  },
];

export const DAILY_HABITS: DailyHabitDefinition[] = [
  {
    number: 1,
    key: 'noSmartphone',
    iconId: 'phone-off',
    emoji: 'phone-off',
    title: 'الامتناع التام عن الهاتف والسوشيال ميديا',
    shortLabel: 'مقاطعة الهاتف',
    application: 'تحويل الهاتف لأداة اتصال ضروري فقط وإلغاء المشتتات لإنقاذ ساعات اليوم.',
    isCoreSeven: true,
  },
  {
    number: 2,
    key: 'eyeRest4515',
    iconId: 'eye-care',
    emoji: 'eye-care',
    title: 'تطبيق قاعدة 45/15 لراحة العين والوقوف',
    shortLabel: 'قاعدة 45/15',
    application: '45 دقيقة تركيز أمام الحاسوب تليها 15 دقيقة وقوف وحركة ونظر لمدى بعيد.',
    isCoreSeven: true,
  },
  {
    number: 3,
    key: 'breakfastBeforeCoffee',
    iconId: 'nutrition',
    emoji: 'nutrition',
    title: 'الفطور الصحي قبل القهوة وكوبان ماء',
    shortLabel: 'الفطور قبل القهوة',
    application: 'شرب كوبين ماء أول الاستيقاظ وتناول إفطار مغذٍ قبل أول قطرة قهوة.',
    isCoreSeven: true,
  },
  {
    number: 4,
    key: 'surahBaqarah',
    iconId: 'quran',
    emoji: 'quran',
    title: 'قراءة سورة البقرة يومياً + ختم القرآن شهرياً',
    shortLabel: 'سورة البقرة',
    application: 'سورة البقرة كاملة وحزبان يومياً لبركة الوقت والذهن والسكينة.',
    isCoreSeven: true,
  },
  {
    number: 5,
    key: 'walkingExercise',
    iconId: 'walking',
    emoji: 'walking',
    title: 'المشي 40-60 دقيقة والتمارين والتمدد الصباحي',
    shortLabel: 'المشي والرياضة',
    application: 'تنشيط الدورة الدموية وتخفيف تيبس الظهر والرقبة وإراحة العين بالنظر للبعيد.',
    isCoreSeven: true,
  },
  {
    number: 6,
    key: 'readingWriting',
    iconId: 'writing',
    emoji: 'writing',
    title: 'القراءة والكتابة والتدوين اليومي',
    shortLabel: 'القراءة والتدوين',
    application: 'تغذية العقل بالأفكار المفيدة وتفريغ الذهن بالكتابة اليومية.',
    isCoreSeven: true,
  },
  {
    number: 7,
    key: 'prayersAdhkar',
    iconId: 'mosque',
    emoji: 'mosque',
    title: 'الصلوات الخمس في المسجد وأذكار الصباح والمساء',
    shortLabel: 'الصلوات والأذكار',
    application: 'انضباط المواعيد اليومية، السكينة النفسية، وحفظ النفس بالأذكار.',
    isCoreSeven: true,
  },
  {
    number: 8,
    key: 'noImpulseSpending',
    iconId: 'savings',
    emoji: 'savings',
    title: 'تجنب المصاريف الصغيرة العشوائية',
    shortLabel: 'الانضباط المالي',
    application: 'طرح سؤال "هل هو ضروري؟" قبل كل مصروف وتحويل المبالغ المتفاداة لوفورات.',
    isCoreSeven: false,
  },
];

export const HABIT_EMOJI_CHOICES = [
  'phone-off', 'eye-care', 'nutrition', 'quran', 'walking', 'writing', 'mosque', 'savings',
  'target', 'water', 'sleep', 'fitness', 'books', 'calm', 'clock', 'compass',
] as const;

export function inferHabitEmoji(title: string, application = ''): string {
  const text = `${title} ${application}`.toLowerCase();
  if (/هاتف|موبايل|سوشيال|جوال|شاش|إشعار/.test(text)) return 'phone-off';
  if (/عين|بصر|وقوف|45\/15|جلوس/.test(text)) return 'eye-care';
  if (/ماء|سوائل|كوب/.test(text) && !/فطور|قهوة/.test(text)) return 'water';
  if (/فطور|قهوة|طعام|أكل|تغذية|صحي|سكر|صيام/.test(text)) return 'nutrition';
  if (/قرآن|بقرة|تلاوة|حفظ|ختم|سورة/.test(text)) return 'quran';
  if (/صلاة|صلوات|مسجد|أذكار|ذكر|دعاء|تسبيح|وتر|فجر/.test(text)) return 'mosque';
  if (/مشي|جري|خطوة|رياضة/.test(text)) return 'walking';
  if (/تمارين|تمدد|عضلات|جيم|ضغط|لياقة/.test(text)) return 'fitness';
  if (/تأمل|تنفس|استرخاء|هدوء|سكينة/.test(text)) return 'calm';
  if (/نوم|سهر|مساء|استيقاظ|مبكر/.test(text)) return 'sleep';
  if (/كتابة|تدوين|يوميات|مقال/.test(text)) return 'writing';
  if (/قراءة|كتاب|مطالعة|تعلم|دراسة|لغة/.test(text)) return 'books';
  if (/مال|مصاريف|توفير|ادخار|فاتورة|ميزانية|شراء/.test(text)) return 'savings';
  if (/وقت|مبكر|ساعة|انضباط|موعد/.test(text)) return 'clock';
  if (/عمل|تركيز|ملف|مشروع|إنتاجية|إنجاز/.test(text)) return 'target';
  return 'compass';
}

export function resolveHabitEmoji(habit: {
  builtInKey?: string;
  icon?: string;
  title: string;
  application?: string;
}): string {
  if (habit.icon && habit.icon.trim().length > 0) return habit.icon.trim();
  if (habit.builtInKey) {
    const def = DAILY_HABITS.find((d) => d.key === habit.builtInKey);
    if (def) return def.iconId;
  }
  return inferHabitEmoji(habit.title, habit.application ?? '');
}

export const IRON_RULES: IronRule[] = [
  {
    number: 1,
    title: 'لا هاتف أثناء العمل العميق',
    detail: 'أربع ساعات يومية من التركيز الصافي بدون هاتف ذكي ولا إشعارات.',
  },
  {
    number: 2,
    title: 'قاعدة 45/15 ضد الجلوس وألم العين',
    detail: 'كل 45 دقيقة شاشة تقابلها 15 دقيقة وقوف وحركة وإراحة العين بالنظر للبعيد.',
  },
  {
    number: 3,
    title: 'لا قهوة قبل الإفطار وأغلق ملفاً قبل فتح غيره',
    detail: 'فطور صحي قبل القهوة لحماية المعدة والأعصاب، وملف واحد نشط حتى يُغلق تماماً.',
  },
  {
    number: 4,
    title: 'لا مصاريف صغيرة عشوائية',
    detail: 'كل درهم لم يُصرف في مشتريات عفوية يُرصد فوراً كوفر مرئي في رصيد التحدي.',
  },
];

export const EYE_REST_CHECKLIST = [
  'الوقوف فوراً والابتعاد عن شاشة الحاسوب لمدة 15 دقيقة كاملة.',
  'النظر إلى نقطة بعيدة (أكثر من 6 أمتار أو من النافذة) لإرخاء عضلات العين.',
  'إغماض العينين برفق 20 ثانية مع الرمش البطيء لترطيبهما.',
  'تمارين تمدد للرقبة والكتفين وأسفل الظهر لتفكيك التوتر العضلي.',
  'شرب كوب ماء والحركة في المكان لتنشيط الدورة الدموية والهضم.',
];

// Baseline data directly mirroring the initial CSV snapshot (1 completed file, 450 MAD paid, 280 MAD remaining, 35 MAD saved)
export function createCsvStarterData(ownerId: string, todayIso: string): {
  files: PendingFile[];
  bills: Bill[];
  microEntries: MicroFinanceEntry[];
} {
  return {
    files: [
      {
        id: 'file_csv_01',
        ownerId,
        title: 'الملف الأول — جرد وترتيب خطة تحدي 3 أشهر',
        category: 'تنظيم شخصي',
        status: 'completed',
        notes: 'تم إغلاقه كبداية للتحدي وفق قاعدة ملف واحد في كل مرة.',
        fiveMinStarted: true,
      },
      {
        id: 'file_csv_02',
        ownerId,
        title: 'تنظيف سطح المكتب وحصر الملفات الـ 15 العالقة',
        category: 'إنتاجية',
        status: 'active',
        notes: 'ابدأ بقاعدة الـ 5 دقائق ولا تفتح ملفاً آخر قبل إغلاق هذا الملف.',
        fiveMinStarted: false,
      },
    ],
    bills: [
      {
        id: 'bill_csv_01',
        ownerId,
        title: 'فواتير مسددة (الدفعة الأولى)',
        amountMad: 450,
        targetMonth: 1,
        status: 'paid',
        notes: 'مسددة من جدول التحدي الأولي.',
      },
      {
        id: 'bill_csv_02',
        ownerId,
        title: 'فواتير متبقية مستحقة السداد',
        amountMad: 280,
        targetMonth: 1,
        status: 'pending',
        notes: 'مرصودة للتصفية دون تسويف ضمن خطة الشهر الأول.',
      },
    ],
    microEntries: [
      {
        id: 'micro_csv_01',
        ownerId,
        title: 'تجنب قهوة خارجية ومشتريات عفوية',
        amountMad: 35,
        kind: 'saved',
        dateStr: todayIso,
      },
    ],
  };
}
