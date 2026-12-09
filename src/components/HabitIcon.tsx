import React from 'react';
import { DAILY_HABITS } from '../data/challengeBlueprint';

export type HabitIconId =
  | 'phone-off'
  | 'eye-care'
  | 'nutrition'
  | 'quran'
  | 'walking'
  | 'writing'
  | 'mosque'
  | 'savings'
  | 'target'
  | 'water'
  | 'sleep'
  | 'fitness'
  | 'books'
  | 'calm'
  | 'clock'
  | 'compass';

export interface HabitIconMeta {
  id: HabitIconId;
  label: string;
  tileClass: string;
  iconClass: string;
}

export const HABIT_ICON_LIST: HabitIconMeta[] = [
  {
    id: 'phone-off',
    label: 'التطهير الرقمي',
    tileClass:
      'bg-[#F4EEFA] dark:bg-[#231B2E] ring-[#D9C7EC]/60 dark:ring-[#4A3763]/60',
    iconClass: 'text-[#6D3FA3] dark:text-[#C5A3F5]',
  },
  {
    id: 'eye-care',
    label: 'راحة العين 45/15',
    tileClass:
      'bg-[#E8F5F3] dark:bg-[#142C29] ring-[#B8E2DB]/60 dark:ring-[#24574F]/60',
    iconClass: 'text-[#0D7A6E] dark:text-[#4FD1C5]',
  },
  {
    id: 'nutrition',
    label: 'الفطور والتغذية',
    tileClass:
      'bg-[#EEF6E8] dark:bg-[#1B2B18] ring-[#C9E2B8]/60 dark:ring-[#33522D]/60',
    iconClass: 'text-[#3F7A28] dark:text-[#86DC6B]',
  },
  {
    id: 'quran',
    label: 'القرآن والبقرة',
    tileClass:
      'bg-[#E6F4EE] dark:bg-[#122D23] ring-[#B6DEC9]/60 dark:ring-[#225844]/60',
    iconClass: 'text-[#0F6B52] dark:text-[#34D399]',
  },
  {
    id: 'walking',
    label: 'المشي والحركة',
    tileClass:
      'bg-[#E8F4FA] dark:bg-[#132935] ring-[#B8DCEF]/60 dark:ring-[#234E66]/60',
    iconClass: 'text-[#0E6FA3] dark:text-[#56C2F5]',
  },
  {
    id: 'writing',
    label: 'الكتابة والتدوين',
    tileClass:
      'bg-[#FBF3E7] dark:bg-[#2C2214] ring-[#EAD3B0]/60 dark:ring-[#574122]/60',
    iconClass: 'text-[#A66316] dark:text-[#F4B860]',
  },
  {
    id: 'mosque',
    label: 'الصلوات والأذكار',
    tileClass:
      'bg-[#EAF4EF] dark:bg-[#132B23] ring-[#BBE0CE]/60 dark:ring-[#245443]/60',
    iconClass: 'text-[#0E6A56] dark:text-[#4AE0B5]',
  },
  {
    id: 'savings',
    label: 'الانضباط المالي',
    tileClass:
      'bg-[#FBF6E6] dark:bg-[#2B2512] ring-[#EBDAA5]/60 dark:ring-[#56491E]/60',
    iconClass: 'text-[#A3740D] dark:text-[#F6CC53]',
  },
  {
    id: 'target',
    label: 'العمل العميق',
    tileClass:
      'bg-[#FBEFEF] dark:bg-[#2D1A1C] ring-[#EECACA]/60 dark:ring-[#5C3135]/60',
    iconClass: 'text-[#B53D45] dark:text-[#F7868D]',
  },
  {
    id: 'water',
    label: 'شرب الماء',
    tileClass:
      'bg-[#E7F5FC] dark:bg-[#122936] ring-[#B6DFF5]/60 dark:ring-[#214F69]/60',
    iconClass: 'text-[#0B77B5] dark:text-[#5BC8FA]',
  },
  {
    id: 'sleep',
    label: 'النوم المبكر',
    tileClass:
      'bg-[#EEF0FA] dark:bg-[#1A1F33] ring-[#C7CEF0]/60 dark:ring-[#323C63]/60',
    iconClass: 'text-[#3F4FA8] dark:text-[#96A6FA]',
  },
  {
    id: 'fitness',
    label: 'التمارين واللياقة',
    tileClass:
      'bg-[#FCF0EA] dark:bg-[#2E1C15] ring-[#F1CEBC]/60 dark:ring-[#5C3626]/60',
    iconClass: 'text-[#BF4F26] dark:text-[#F7936B]',
  },
  {
    id: 'books',
    label: 'القراءة والتعلم',
    tileClass:
      'bg-[#F3EFFA] dark:bg-[#221B30] ring-[#D6C9EE]/60 dark:ring-[#443561]/60',
    iconClass: 'text-[#5E40A6] dark:text-[#B89BF5]',
  },
  {
    id: 'calm',
    label: 'السكينة والتنفس',
    tileClass:
      'bg-[#EBF6F2] dark:bg-[#142B26] ring-[#BFE5D8]/60 dark:ring-[#235247]/60',
    iconClass: 'text-[#187A67] dark:text-[#5BE0C4]',
  },
  {
    id: 'clock',
    label: 'انضباط الوقت',
    tileClass:
      'bg-[#EFF3F6] dark:bg-[#1B2329] ring-[#CDD8E0]/60 dark:ring-[#35444F]/60',
    iconClass: 'text-[#3D5668] dark:text-[#98B4C7]',
  },
  {
    id: 'compass',
    label: 'التخطيط والهدف',
    tileClass:
      'bg-[#EEF5F0] dark:bg-[#172820] ring-[#C5DFCD]/60 dark:ring-[#2C4E3C]/60',
    iconClass: 'text-[#216E4F] dark:text-[#66D9A6]',
  },
];

const ICON_MAP = new Map<HabitIconId, HabitIconMeta>(
  HABIT_ICON_LIST.map((item) => [item.id, item])
);

const LEGACY_EMOJI_TO_ID: Record<string, HabitIconId> = {
  '📵': 'phone-off',
  '👁️': 'eye-care',
  '👁': 'eye-care',
  '🥗': 'nutrition',
  '📖': 'quran',
  '🚶‍♂️': 'walking',
  '🚶': 'walking',
  '✍️': 'writing',
  '✍': 'writing',
  '🕌': 'mosque',
  '💰': 'savings',
  '🎯': 'target',
  '💧': 'water',
  '🌙': 'sleep',
  '💪': 'fitness',
  '📚': 'books',
  '🧘‍♂️': 'calm',
  '🧘': 'calm',
  '⏰': 'clock',
  '🧭': 'compass',
};

const BUILTIN_KEY_TO_ID: Record<string, HabitIconId> = {
  noSmartphone: 'phone-off',
  eyeRest4515: 'eye-care',
  breakfastBeforeCoffee: 'nutrition',
  surahBaqarah: 'quran',
  walkingExercise: 'walking',
  readingWriting: 'writing',
  prayersAdhkar: 'mosque',
  noImpulseSpending: 'savings',
};

export function isHabitIconId(value: string): value is HabitIconId {
  return ICON_MAP.has(value as HabitIconId);
}

export function inferHabitIconId(title: string, application = ''): HabitIconId {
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

export function resolveHabitIconId(habit: {
  builtInKey?: string;
  icon?: string;
  title: string;
  application?: string;
}): HabitIconId {
  const raw = habit.icon?.trim();
  if (raw) {
    if (isHabitIconId(raw)) return raw;
    if (raw in LEGACY_EMOJI_TO_ID) return LEGACY_EMOJI_TO_ID[raw];
  }
  if (habit.builtInKey && habit.builtInKey in BUILTIN_KEY_TO_ID) {
    return BUILTIN_KEY_TO_ID[habit.builtInKey];
  }
  if (habit.builtInKey) {
    const def = DAILY_HABITS.find((d) => d.key === habit.builtInKey);
    if (def && def.iconId && isHabitIconId(def.iconId)) return def.iconId;
  }
  return inferHabitIconId(habit.title, habit.application ?? '');
}

function renderCustomSvg(id: HabitIconId, className: string) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const,
  };

  switch (id) {
    case 'phone-off':
      return (
        <svg {...common}>
          <rect
            x="7"
            y="2.75"
            width="10"
            height="18.5"
            rx="2.4"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="none"
          />
          <path d="M9.5 2.75h5.1A2.4 2.4 0 0 1 17 5.15v7.6" />
          <path d="M17 17.2v1.65a2.4 2.4 0 0 1-2.4 2.4H9.4A2.4 2.4 0 0 1 7 18.85V7.1" />
          <path d="M11.2 18h1.6" />
          <path d="M3.5 3.5l17 17" strokeWidth={2.05} />
        </svg>
      );

    case 'eye-care':
      return (
        <svg {...common}>
          <path
            d="M2.5 12S6.1 6.2 12 6.2 21.5 12 21.5 12 17.9 17.8 12 17.8 2.5 12 2.5 12Z"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.22" />
          <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
          <path d="M12 2.6v1.5" />
          <path d="M17.2 4.1l-.9 1.2" />
          <path d="M6.8 4.1l.9 1.2" />
        </svg>
      );

    case 'nutrition':
      return (
        <svg {...common}>
          <path
            d="M4 12.2h16a8 8 0 0 1-16 0Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M8.5 20.2h7" />
          <path
            d="M12.2 12.2c-.3-4.2 2.2-7.4 6.1-7.7.2 4-2.1 7.2-6.1 7.7Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M9.6 12.2c0-2.6-1.4-4.7-3.8-5.2-.1 2.5 1.3 4.6 3.8 5.2Z" />
        </svg>
      );

    case 'quran':
      return (
        <svg {...common}>
          <path
            d="M12 6.4C9.8 4.9 6.7 4.6 3.6 5.4v12.1c3.1-.8 6.2-.5 8.4 1 2.2-1.5 5.3-1.8 8.4-1V5.4c-3.1-.8-6.2-.5-8.4 1Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
          <path d="M12 6.4v12.1" />
          <path d="M6.4 8.9c1.2-.2 2.3-.1 3.2.3" />
          <path d="M6.4 12.2c1.2-.2 2.3-.1 3.2.3" />
          <path d="M17.6 8.9c-1.2-.2-2.3-.1-3.2.3" />
          <path d="M17.6 12.2c-1.2-.2-2.3-.1-3.2.3" />
          <path d="M8.5 20.5h7" />
        </svg>
      );

    case 'walking':
      return (
        <svg {...common}>
          <circle cx="13.5" cy="4.6" r="2.1" fill="currentColor" fillOpacity="0.2" />
          <path d="M10.4 9.2l2.6-1.4 2.4 2.4 2.6.8" />
          <path d="M12.9 8.2l-1.4 5.3 3.7 2.8.8 4.7" />
          <path d="M11.3 13.7l-3.1 3.1-1.9 4.2" />
          <path d="M4.2 11.4h3.1" opacity="0.65" />
          <path d="M3.2 14.4h2.4" opacity="0.45" />
        </svg>
      );

    case 'writing':
      return (
        <svg {...common}>
          <path
            d="M15.4 4.2l4.4 4.4-9.8 9.8-5.2 1.1 1.1-5.2 9.5-10.1Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M13.2 6.4l4.4 4.4" />
          <path d="M13.5 20.2h6.8" />
          <path d="M4.8 19.5l2.2-2.2" />
        </svg>
      );

    case 'mosque':
      return (
        <svg {...common}>
          <path
            d="M5.5 20.5v-6.2a6.5 6.5 0 0 1 13 0v6.2H5.5Z"
            fill="currentColor"
            fillOpacity="0.15"
          />
          <path d="M12 3.2c.6.8 1 1.7 1 2.6a1 1 0 1 1-2 0c0-.9.4-1.8 1-2.6Z" />
          <path d="M12 5.8v2" />
          <path d="M9.8 20.5v-3.7a2.2 2.2 0 0 1 4.4 0v3.7" />
          <path d="M3.2 20.5h17.6" />
          <path d="M4.2 11.2v9.3" />
          <path d="M19.8 11.2v9.3" />
          <path d="M4.2 8.7v.8" />
          <path d="M19.8 8.7v.8" />
        </svg>
      );

    case 'savings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12.5" r="7.5" fill="currentColor" fillOpacity="0.15" />
          <circle cx="12" cy="12.5" r="4.6" strokeDasharray="2.2 2.2" strokeOpacity="0.6" />
          <path d="M12 9.4v6.2" />
          <path d="M13.8 10.6c-.4-.5-1.1-.8-1.8-.8-1.1 0-1.9.6-1.9 1.3 0 .8.7 1.1 1.9 1.4 1.2.3 2 .6 2 1.4 0 .8-.9 1.4-2 1.4-.9 0-1.6-.3-2-.9" />
          <path d="M16.8 4.4l2.4-.6-.6 2.4" />
        </svg>
      );

    case 'target':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.6" fill="currentColor" fillOpacity="0.12" />
          <circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity="0.14" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
          <path d="M12 3.4v2.1" />
          <path d="M20.6 12h-2.1" />
        </svg>
      );

    case 'water':
      return (
        <svg {...common}>
          <path
            d="M12 3.2C8.5 7.9 6 11.1 6 14.4a6 6 0 0 0 12 0c0-3.3-2.5-6.5-6-11.2Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M9.4 15.2a2.8 2.8 0 0 0 2.6 2.2" />
        </svg>
      );

    case 'sleep':
      return (
        <svg {...common}>
          <path
            d="M18.8 14.8A7.6 7.6 0 0 1 9.2 5.2a7.6 7.6 0 1 0 9.6 9.6Z"
            fill="currentColor"
            fillOpacity="0.18"
          />
          <path d="M16.5 4.8l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5.5-1.3Z" strokeWidth={1.3} />
        </svg>
      );

    case 'fitness':
      return (
        <svg {...common}>
          <rect x="4" y="7.5" width="3.2" height="9" rx="1.2" fill="currentColor" fillOpacity="0.2" />
          <rect x="16.8" y="7.5" width="3.2" height="9" rx="1.2" fill="currentColor" fillOpacity="0.2" />
          <path d="M7.2 12h9.6" strokeWidth={2.2} />
          <path d="M2.4 9.8v4.4" />
          <path d="M21.6 9.8v4.4" />
        </svg>
      );

    case 'books':
      return (
        <svg {...common}>
          <rect x="4.5" y="4.2" width="4.5" height="15.6" rx="1.2" fill="currentColor" fillOpacity="0.18" />
          <rect x="10.2" y="6" width="4.2" height="13.8" rx="1.2" fill="currentColor" fillOpacity="0.12" />
          <path d="M15.8 5.2l3.8 13.7-3.4.9L12.4 6.1l3.4-.9Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M3.2 20h17.6" />
        </svg>
      );

    case 'calm':
      return (
        <svg {...common}>
          <path
            d="M12 5.2c2.1 2.3 3.2 4.9 3.2 7.5 0 2.3-1.4 4.1-3.2 4.1s-3.2-1.8-3.2-4.1c0-2.6 1.1-5.2 3.2-7.5Z"
            fill="currentColor"
            fillOpacity="0.2"
          />
          <path
            d="M12 16.8c-3.5 0-6.5-1.9-7.4-5.2 3.1-.3 5.7 1.1 7.4 3.4"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <path
            d="M12 16.8c3.5 0 6.5-1.9 7.4-5.2-3.1-.3-5.7 1.1-7.4 3.4"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <path d="M6.8 20.1c1.7-.7 3.4-1 5.2-1s3.5.3 5.2 1" />
        </svg>
      );

    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12.8" r="7.6" fill="currentColor" fillOpacity="0.15" />
          <path d="M12 8.8v4l2.7 1.8" />
          <path d="M9.6 3.2h4.8" />
          <path d="M12 3.2v2" />
        </svg>
      );

    case 'compass':
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.6" fill="currentColor" fillOpacity="0.14" />
          <polygon
            points="15.9,8.1 13.7,13.7 8.1,15.9 10.3,10.3"
            fill="currentColor"
            fillOpacity="0.26"
          />
          <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

interface HabitIconBadgeProps {
  habit?: {
    builtInKey?: string;
    icon?: string;
    title: string;
    application?: string;
  };
  iconId?: HabitIconId;
  checked?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  xs: { box: 'w-6 h-6 rounded-lg', svg: 'w-3.5 h-3.5' },
  sm: { box: 'w-9 h-9 rounded-xl', svg: 'w-[18px] h-[18px]' },
  md: { box: 'w-10 h-10 rounded-2xl', svg: 'w-5 h-5' },
  lg: { box: 'w-11 h-11 rounded-2xl', svg: 'w-[22px] h-[22px]' },
} as const;

export const HabitIconBadge: React.FC<HabitIconBadgeProps> = ({
  habit,
  iconId,
  checked = false,
  size = 'lg',
}) => {
  const resolvedId = iconId ?? (habit ? resolveHabitIconId(habit) : 'compass');
  const meta = ICON_MAP.get(resolvedId) ?? HABIT_ICON_LIST[HABIT_ICON_LIST.length - 1];
  const dims = SIZE_MAP[size];

  return (
    <span
      aria-hidden="true"
      className={`${dims.box} inline-flex items-center justify-center shrink-0 select-none ring-1 transition-all duration-200 ${
        checked
          ? 'bg-[#DCF2E8] dark:bg-[#15352A] ring-[#0F6B52]/20 dark:ring-[#34D399]/25 text-[#0F6B52] dark:text-[#34D399]'
          : `${meta.tileClass} ${meta.iconClass}`
      }`}
    >
      {renderCustomSvg(resolvedId, dims.svg)}
    </span>
  );
};
