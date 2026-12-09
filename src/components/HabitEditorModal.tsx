import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { HabitItem, SCHEMA_LIMITS } from '../types/challenge';
import {
  HABIT_ICON_LIST,
  HabitIconBadge,
  HabitIconId,
  inferHabitIconId,
  resolveHabitIconId,
} from './HabitIcon';

interface HabitEditorModalProps {
  open: boolean;
  editingHabit: HabitItem | null; // null means adding a new custom habit
  onClose: () => void;
  onSave: (
    title: string,
    application: string,
    editingHabit: HabitItem | null,
    icon?: string
  ) => Promise<void>;
  onDeleteOrArchive?: (habit: HabitItem) => Promise<void>;
}

export const HabitEditorModal: React.FC<HabitEditorModalProps> = ({
  open,
  editingHabit,
  onClose,
  onSave,
  onDeleteOrArchive,
}) => {
  const [title, setTitle] = useState('');
  const [application, setApplication] = useState('');
  const [icon, setIcon] = useState<HabitIconId>('target');
  const [iconManuallyPicked, setIconManuallyPicked] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingHabit) {
      setTitle(editingHabit.title);
      setApplication(editingHabit.application);
      setIcon(resolveHabitIconId(editingHabit));
      setIconManuallyPicked(true);
    } else {
      setTitle('');
      setApplication('');
      setIcon('target');
      setIconManuallyPicked(false);
    }
    setSaving(false);
  }, [open, editingHabit]);

  if (!open) return null;

  const isCustom = !editingHabit || editingHabit.builtInKey === '';
  const selectedMeta = HABIT_ICON_LIST.find((item) => item.id === icon);

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (!iconManuallyPicked) {
      setIcon(nextTitle.trim() ? inferHabitIconId(nextTitle, application) : 'target');
    }
  };

  const handleApplicationChange = (nextApp: string) => {
    setApplication(nextApp);
    if (!iconManuallyPicked && (title.trim() || nextApp.trim())) {
      setIcon(inferHabitIconId(title, nextApp));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onSave(title, application, editingHabit, icon);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!editingHabit || !onDeleteOrArchive || saving) return;
    setSaving(true);
    try {
      await onDeleteOrArchive(editingHabit);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 space-y-5"
      >
        <div className="sm:hidden w-10 h-1.5 bg-[#D4DCD6] dark:bg-[#31403A] rounded-full mx-auto -mt-2" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <HabitIconBadge iconId={icon} size="md" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold font-display text-[#16201B] dark:text-[#EDF2EE] truncate">
                {editingHabit ? 'تعديل العادة اليومية' : 'إضافة عادة يومية جديدة'}
              </h2>
              {selectedMeta && (
                <p className="text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
                  الأيقونة: {selectedMeta.label}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                أيقونة العادة المخصصة
              </label>
              <span className="text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
                تُختار تلقائياً أو حددها بنفسك
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {HABIT_ICON_LIST.map((item) => {
                const selected = icon === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => {
                      setIcon(item.id);
                      setIconManuallyPicked(true);
                    }}
                    aria-label={`اختيار أيقونة ${item.label}`}
                    aria-pressed={selected}
                    className={`min-h-[44px] rounded-2xl flex items-center justify-center transition-all p-1 ${
                      selected
                        ? 'ring-2 ring-[#0F6B52] dark:ring-[#34D399] bg-[#E6F3EE]/60 dark:bg-[#163128]/70 scale-105'
                        : 'hover:bg-[#F2F5F2] dark:hover:bg-[#1D2824]'
                    }`}
                  >
                    <HabitIconBadge iconId={item.id} size="sm" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                اسم العادة
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#6C7A72] dark:text-[#8CA095]">
                {title.length}/{SCHEMA_LIMITS.HABIT_TITLE_MAX_LENGTH}
              </span>
            </div>
            <input
              type="text"
              required
              autoFocus
              maxLength={SCHEMA_LIMITS.HABIT_TITLE_MAX_LENGTH}
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="مثال: النوم قبل الساعة 11 مساءً"
              className="w-full min-h-[46px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                كيفية التطبيق والأثر المباشر (اختياري)
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#6C7A72] dark:text-[#8CA095]">
                {application.length}/{SCHEMA_LIMITS.HABIT_APPLICATION_MAX_LENGTH}
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={SCHEMA_LIMITS.HABIT_APPLICATION_MAX_LENGTH}
              value={application}
              onChange={(e) => handleApplicationChange(e.target.value)}
              placeholder="مثال: إغلاق جميع الشاشات قبل النوم بساعة لراحة العين وجودة النوم."
              className="w-full rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 py-2.5 text-sm text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52] resize-none leading-relaxed"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          {editingHabit && onDeleteOrArchive ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleRemove()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>{isCustom ? 'حذف العادة' : 'إخفاء العادة'}</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742] disabled:opacity-50 whitespace-nowrap"
            >
              {saving ? 'جارٍ الحفظ...' : editingHabit ? 'حفظ التعديل' : 'إضافة العادة'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
