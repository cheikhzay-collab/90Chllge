import React, { useEffect, useState } from 'react';
import { Check, FolderCheck, Lock, Play, Plus, Trash2 } from 'lucide-react';
import { PendingFile, PendingFileStatus, SCHEMA_LIMITS } from '../types/challenge';

interface FilesViewProps {
  files: PendingFile[];
  totalTargetFiles: number;
  onAddFile: (title: string, category: string, notes: string) => Promise<void>;
  onUpdateFileStatus: (
    fileId: string,
    status: PendingFileStatus,
    fiveMinStarted?: boolean
  ) => Promise<void>;
  onDeleteFile: (fileId: string) => Promise<void>;
}

export const FilesView: React.FC<FilesViewProps> = ({
  files,
  totalTargetFiles,
  onAddFile,
  onUpdateFileStatus,
  onDeleteFile,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null);
  const [fiveMinSeconds, setFiveMinSeconds] = useState<number | null>(null);

  const activeFile = files.find((f) => f.status === 'active') ?? null;
  const queuedFiles = files.filter((f) => f.status === 'queued');
  const completedFiles = files.filter((f) => f.status === 'completed');

  useEffect(() => {
    if (fiveMinSeconds === null || fiveMinSeconds <= 0) return;
    const t = window.setInterval(() => {
      setFiveMinSeconds((prev) => (prev && prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [fiveMinSeconds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAddFile(title, category, notes);
    setTitle('');
    setCategory('');
    setNotes('');
    setShowAddForm(false);
  };

  const startFiveMinRule = async (file: PendingFile) => {
    setFiveMinSeconds(5 * 60);
    if (!file.fiveMinStarted) {
      await onUpdateFileStatus(file.id, 'active', true);
    }
  };

  const progressPct = Math.min(100, Math.round((completedFiles.length / Math.max(1, totalTargetFiles)) * 100));

  return (
    <div className="space-y-6">
      {/* Header & Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
            إغلاق الملفات العالقة
          </h1>
          <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6] mt-0.5 tabular-nums">
            {completedFiles.length} ملف منجز من هدف {totalTargetFiles} ملف · قاعدة ملف واحد في كل مرة
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0C5742] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة ملف عالق</span>
        </button>
      </div>

      {/* Linear Goal Progress Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
          <span>تقدم تنظيف سطح المكتب والذهن</span>
          <span className="font-mono tabular-nums font-bold text-[#0F6B52] dark:text-[#2EB88A]">
            {progressPct}%
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#EEF1EC] dark:bg-[#23302B] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#0F6B52] dark:bg-[#2EB88A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Add Pending File Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-5 space-y-4"
        >
          <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
            إضافة ملف أو مشروع جديد إلى القائمة
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                اسم الملف أو المشروع
              </label>
              <input
                type="text"
                required
                maxLength={SCHEMA_LIMITS.FILE_TITLE_MAX_LENGTH}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: إنهاء تقرير المراجعة العالق"
                className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm focus:outline-none focus:border-[#0F6B52]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
                التصنيف (اختياري)
              </label>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.FILE_CATEGORY_MAX_LENGTH}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="عمل، دراسة، شخصي..."
                className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm focus:outline-none focus:border-[#0F6B52]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
              أصغر خطوة للبدء (قاعدة الـ 5 دقائق)
            </label>
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.FILE_NOTES_MAX_LENGTH}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: فتح المستند وكتابة العناوين فقط..."
              className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm focus:outline-none focus:border-[#0F6B52]"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742]"
            >
              حفظ في القائمة
            </button>
          </div>
        </form>
      )}

      {/* Active Single-Tasking Spotlight */}
      <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#C3E3D6] dark:border-[#224A3C] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#0F6B52] dark:text-[#2EB88A]">
            الملف النشط حالياً · Single-Tasking
          </span>
          {activeFile && (
            <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
              {activeFile.category || 'عام'}
            </span>
          )}
        </div>

        {activeFile ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
                {activeFile.title}
              </h2>
              {activeFile.notes && (
                <p className="text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
                  {activeFile.notes}
                </p>
              )}
            </div>

            {fiveMinSeconds !== null && (
              <div className="rounded-2xl bg-[#F6F7F5] dark:bg-[#0E1412] px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-xs sm:text-sm font-medium text-[#16201B] dark:text-[#EDF2EE]">
                  {fiveMinSeconds > 0
                    ? 'مؤقت قاعدة الـ 5 دقائق قيد العمل — استمر!'
                    : 'أحسنت! انقضت الـ 5 دقائق وكسرت حاجز التسويف.'}
                </span>
                <span
                  dir="ltr"
                  className="text-base font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#2EB88A]"
                >
                  {String(Math.floor(fiveMinSeconds / 60)).padStart(2, '0')}:
                  {String(fiveMinSeconds % 60).padStart(2, '0')}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void startFiveMinRule(activeFile)}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#D4DCD6] dark:border-[#2C3A34] px-4 py-2 text-sm font-medium text-[#16201B] dark:text-[#EDF2EE] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
              >
                <Play className="w-4 h-4 text-[#0F6B52] dark:text-[#2EB88A]" />
                <span>قاعدة الـ 5 دقائق</span>
              </button>

              {confirmCloseId === activeFile.id ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateFileStatus(activeFile.id, 'completed', true);
                      setConfirmCloseId(null);
                      setFiveMinSeconds(null);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0C5742]"
                  >
                    <Check className="w-4 h-4" />
                    <span>تأكيد الإغلاق النهائي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCloseId(null)}
                    className="min-h-[44px] px-3 text-xs text-[#6C7A72] hover:text-[#16201B]"
                  >
                    تراجع
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmCloseId(activeFile.id)}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0C5742]"
                >
                  <FolderCheck className="w-4 h-4" />
                  <span>إغلاق الملف تماماً</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#4E5D55] dark:text-[#9EB0A6]">
            لا يوجد ملف نشط حالياً. اختر ملفاً واحداً من قائمة الانتظار بالأسفل أو أضف ملفاً جديداً للبدء.
          </p>
        )}
      </section>

      {/* Queued & Completed Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Queued Files */}
        <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1EC] dark:border-[#23302B] flex items-center justify-between">
            <h3 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              في الانتظار ({queuedFiles.length})
            </h3>
            {activeFile && queuedFiles.length > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-[#6C7A72] dark:text-[#8CA095]">
                <Lock className="w-3.5 h-3.5" />
                <span>مقفلة حتى إغلاق النشط</span>
              </span>
            )}
          </div>

          {queuedFiles.length === 0 ? (
            <p className="p-5 text-sm text-[#6C7A72] dark:text-[#8CA095]">
              لا توجد ملفات في الانتظار. أضف ملفاتك الـ 15 العالقة لحصرها جميعاً هنا.
            </p>
          ) : (
            <div className="divide-y divide-[#EEF1EC] dark:divide-[#23302B]">
              {queuedFiles.map((file) => (
                <div
                  key={file.id}
                  className="px-5 py-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-[#16201B] dark:text-[#EDF2EE] truncate">
                      {file.title}
                    </p>
                    <p className="text-xs text-[#6C7A72] dark:text-[#8CA095] truncate">
                      {file.category || 'عام'}
                      {file.notes ? ` · ${file.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!activeFile && (
                      <button
                        type="button"
                        onClick={() => void onUpdateFileStatus(file.id, 'active')}
                        className="min-h-[40px] px-3 rounded-xl bg-[#0F6B52] text-white text-xs font-semibold hover:bg-[#0C5742] whitespace-nowrap"
                      >
                        تفعيل الآن
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteFile(file.id)}
                      aria-label="حذف الملف"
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

        {/* Completed Closed Files */}
        <section className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1EC] dark:border-[#23302B]">
            <h3 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
              الملفات المغلقة والمنجزة ({completedFiles.length})
            </h3>
          </div>

          {completedFiles.length === 0 ? (
            <p className="p-5 text-sm text-[#6C7A72] dark:text-[#8CA095]">
              لم يتم إغلاق أي ملف بعد.
            </p>
          ) : (
            <div className="divide-y divide-[#EEF1EC] dark:divide-[#23302B]">
              {completedFiles.map((file) => (
                <div
                  key={file.id}
                  className="px-5 py-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-0.5 w-6 h-6 rounded-lg bg-[#E6F3EE] dark:bg-[#153027] text-[#0F6B52] dark:text-[#2EB88A] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#4E5D55] dark:text-[#9EB0A6] line-through truncate">
                        {file.title}
                      </p>
                      <p className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                        {file.category || 'عام'} · مغلق ومنجز
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteFile(file.id)}
                    aria-label="حذف السجل"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6C7A72] hover:text-red-600 hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
