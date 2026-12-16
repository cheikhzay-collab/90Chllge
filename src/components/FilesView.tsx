import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  Play,
  Plus,
  Repeat,
  Square,
  Trash2,
} from 'lucide-react';
import {
  createDefaultTaskMeta,
  evaluateTaskUrgency,
  loadSmartTasksMeta,
  saveSmartTasksMeta,
  SmartTaskMeta,
  TaskCadence,
  TaskUrgencyEvaluation,
} from '../lib/smartTasks';
import { PendingFile, PendingFileStatus, SCHEMA_LIMITS } from '../types/challenge';

interface FilesViewProps {
  files: PendingFile[];
  totalTargetFiles: number;
  onAddFile: (title: string, category: string, notes: string) => Promise<string | null>;
  onUpdateFileStatus: (
    fileId: string,
    status: PendingFileStatus,
    fiveMinStarted?: boolean
  ) => Promise<void>;
  onDeleteFile: (fileId: string) => Promise<void>;
}

type TaskFilter = 'all' | 'daily' | 'weekly' | 'overdue';

interface EnrichedTask {
  file: PendingFile;
  meta: SmartTaskMeta;
  urgency: TaskUrgencyEvaluation;
}

export const FilesView: React.FC<FilesViewProps> = ({
  files,
  onAddFile,
  onUpdateFileStatus,
  onDeleteFile,
}) => {
  const [metaMap, setMetaMap] = useState<Record<string, SmartTaskMeta>>(() =>
    loadSmartTasksMeta()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [filter, setFilter] = useState<TaskFilter>('all');

  // Add Task Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [cadence, setCadence] = useState<TaskCadence>('daily');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Per-task interactive states
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [timerTaskId, setTimerTaskId] = useState<string | null>(null);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(0);

  // Live clock tick (every 60s + on tab visibility return) so delay bars stay real-time
  useEffect(() => {
    const refreshNow = () => setNowMs(Date.now());
    const interval = window.setInterval(refreshNow, 60_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Sync metadata entries with existing files & prune deleted ones
  useEffect(() => {
    setMetaMap((prev) => {
      let changed = false;
      const next: Record<string, SmartTaskMeta> = { ...prev };
      const validIds = new Set(files.map((f) => f.id));

      for (const file of files) {
        if (!next[file.id]) {
          const inferredCadence: TaskCadence =
            file.category && file.category.includes('أسبوع') ? 'weekly' : 'daily';
          next[file.id] = createDefaultTaskMeta(
            inferredCadence,
            file.status === 'completed',
            Date.now()
          );
          changed = true;
        }
      }

      for (const id of Object.keys(next)) {
        if (!validIds.has(id)) {
          delete next[id];
          changed = true;
        }
      }

      if (changed) {
        saveSmartTasksMeta(next);
        return next;
      }
      return prev;
    });
  }, [files]);

  // 5-minute anti-procrastination countdown ticker
  useEffect(() => {
    if (!timerTaskId || timerSecondsLeft <= 0) return;
    const t = window.setInterval(() => {
      setTimerSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [timerTaskId, timerSecondsLeft]);

  const updateMeta = (
    updater: (prev: Record<string, SmartTaskMeta>) => Record<string, SmartTaskMeta>
  ) => {
    setMetaMap((prev) => {
      const next = updater(prev);
      saveSmartTasksMeta(next);
      return next;
    });
  };

  const enrichedTasks = useMemo<EnrichedTask[]>(() => {
    return files.map((file) => {
      const meta =
        metaMap[file.id] ??
        createDefaultTaskMeta(
          file.category && file.category.includes('أسبوع') ? 'weekly' : 'daily',
          file.status === 'completed',
          nowMs
        );
      const urgency = evaluateTaskUrgency(meta, nowMs);
      return { file, meta, urgency };
    });
  }, [files, metaMap, nowMs]);

  // Aggregate smart stats
  const stats = useMemo(() => {
    let dailyCount = 0;
    let weeklyCount = 0;
    let overdueCount = 0;
    let doneCount = 0;
    let pendingCount = 0;

    for (const item of enrichedTasks) {
      if (item.meta.cadence === 'daily') dailyCount += 1;
      else weeklyCount += 1;

      if (item.urgency.isDoneForCurrentCycle) {
        doneCount += 1;
      } else {
        pendingCount += 1;
        if (item.urgency.status === 'overdue') overdueCount += 1;
      }
    }

    const total = enrichedTasks.length;
    const completionPct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    return {
      total,
      dailyCount,
      weeklyCount,
      overdueCount,
      doneCount,
      pendingCount,
      completionPct,
    };
  }, [enrichedTasks]);

  const filteredTasks = useMemo(() => {
    return enrichedTasks.filter((item) => {
      if (filter === 'daily') return item.meta.cadence === 'daily';
      if (filter === 'weekly') return item.meta.cadence === 'weekly';
      if (filter === 'overdue') return item.urgency.status === 'overdue';
      return true;
    });
  }, [enrichedTasks, filter]);

  // Smart priority sort: overdue (most delayed first) -> urgent -> warning -> safe
  const pendingTasks = useMemo(() => {
    return filteredTasks
      .filter((item) => !item.urgency.isDoneForCurrentCycle)
      .sort((a, b) => b.urgency.priorityScore - a.urgency.priorityScore);
  }, [filteredTasks]);

  const completedTasks = useMemo(() => {
    return filteredTasks
      .filter((item) => item.urgency.isDoneForCurrentCycle)
      .sort((a, b) => (b.meta.lastCompletedAtMs ?? 0) - (a.meta.lastCompletedAtMs ?? 0));
  }, [filteredTasks]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || saving) return;

    setSaving(true);
    try {
      const categoryLabel = cadence === 'daily' ? 'يومية' : 'أسبوعية';
      const newId = await onAddFile(cleanTitle, categoryLabel, notes.trim());
      if (newId) {
        const now = Date.now();
        updateMeta((prev) => ({
          ...prev,
          [newId]: createDefaultTaskMeta(cadence, false, now),
        }));
        setNowMs(now);
      }
      setTitle('');
      setNotes('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDone = (item: EnrichedTask) => {
    const now = Date.now();
    const { file, meta, urgency } = item;

    updateMeta((prev) => {
      const current = prev[file.id] ?? meta;
      if (urgency.isDoneForCurrentCycle) {
        // Undo completion for current cycle cleanly restoring prior state
        return {
          ...prev,
          [file.id]: {
            ...current,
            lastCompletedAtMs: current.previousCompletedAtMs,
            previousCompletedAtMs: null,
            completedCount: Math.max(0, current.completedCount - 1),
          },
        };
      }
      return {
        ...prev,
        [file.id]: {
          ...current,
          previousCompletedAtMs: current.lastCompletedAtMs,
          lastCompletedAtMs: now,
          completedCount: current.completedCount + 1,
        },
      };
    });

    setNowMs(now);
    if (timerTaskId === file.id && !urgency.isDoneForCurrentCycle) {
      setTimerTaskId(null);
      setTimerSecondsLeft(0);
    }
  };

  const handleToggleCadence = (item: EnrichedTask) => {
    const nextCadence: TaskCadence = item.meta.cadence === 'daily' ? 'weekly' : 'daily';
    updateMeta((prev) => {
      const current = prev[item.file.id] ?? item.meta;
      return {
        ...prev,
        [item.file.id]: {
          ...current,
          cadence: nextCadence,
        },
      };
    });
    setNowMs(Date.now());
  };

  const handleToggleFiveMinTimer = async (item: EnrichedTask) => {
    if (timerTaskId === item.file.id) {
      setTimerTaskId(null);
      setTimerSecondsLeft(0);
      return;
    }
    setTimerTaskId(item.file.id);
    setTimerSecondsLeft(5 * 60);
    if (!item.file.fiveMinStarted && item.file.status !== 'completed') {
      await onUpdateFileStatus(item.file.id, item.file.status, true);
    }
  };

  const handleDeleteConfirmed = async (fileId: string) => {
    setConfirmDeleteId(null);
    if (timerTaskId === fileId) {
      setTimerTaskId(null);
      setTimerSecondsLeft(0);
    }
    await onDeleteFile(fileId);
    updateMeta((prev) => {
      const next = { ...prev };
      delete next[fileId];
      return next;
    });
  };

  const renderTaskCard = (item: EnrichedTask) => {
    const { file, meta, urgency } = item;
    const isDone = urgency.isDoneForCurrentCycle;
    const isTimerActive = timerTaskId === file.id;
    const isConfirmingDelete = confirmDeleteId === file.id;

    return (
      <article
        key={file.id}
        className={`rounded-2xl border p-4 transition-colors duration-200 space-y-3 ${urgency.cardSurfaceClass}`}
      >
        {/* Top Row: Checkbox + Title & Metadata + Quick Actions */}
        <div className="flex items-start gap-3">
          {/* Tactile 44px Completion Button */}
          <button
            type="button"
            onClick={() => handleToggleDone(item)}
            aria-label={isDone ? 'إلغاء إنجاز المهمة' : 'تحديد المهمة كمنجزة'}
            aria-pressed={isDone}
            className="min-h-[44px] min-w-[44px] -m-1.5 flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B52] rounded-xl"
          >
            <span
              className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors ${
                isDone
                  ? 'bg-[#0F6B52] dark:bg-[#2EB88A] border-[#0F6B52] dark:border-[#2EB88A] text-white dark:text-[#0B1411]'
                  : urgency.status === 'overdue'
                    ? 'border-[#DC2626] dark:border-[#F87171] bg-white dark:bg-[#161E1B]'
                    : 'border-[#C5CFC9] dark:border-[#394A42] bg-white dark:bg-[#161E1B]'
              }`}
            >
              {isDone && <Check className="w-4 h-4 stroke-[2.8]" />}
            </span>
          </button>

          {/* Task Title + Quiet Metadata */}
          <div className="flex-1 min-w-0 pt-0.5 space-y-1">
            <h3
              className={`text-sm sm:text-base font-bold leading-snug break-words ${
                isDone
                  ? 'line-through text-[#6C7A72] dark:text-[#7E9287]'
                  : 'text-[#16201B] dark:text-[#EDF2EE]'
              }`}
            >
              {file.title}
            </h3>

            {/* Unboxed Metadata with clean separators */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6C7A72] dark:text-[#8CA095]">
              <span>{meta.cadence === 'daily' ? 'مهمة يومية' : 'مهمة أسبوعية'}</span>
              {meta.completedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {meta.completedCount === 1
                      ? 'أُنجزت مرة واحدة'
                      : meta.completedCount === 2
                        ? 'أُنجزت مرتين'
                        : `أُنجزت ${meta.completedCount} مرات`}
                  </span>
                </>
              )}
              {file.notes && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[220px] sm:max-w-[320px]">{file.notes}</span>
                </>
              )}
            </div>
          </div>

          {/* Interactive Controls: Cadence Toggle + 5-Min Focus + Delete */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleCadence(item)}
              title="اضغط للتبديل بين يومية وأسبوعية"
              className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                meta.cadence === 'daily'
                  ? 'border-[#D4DCD6] dark:border-[#2C3A34] bg-[#F6F7F5] dark:bg-[#0E1412] text-[#16201B] dark:text-[#EDF2EE] hover:border-[#0F6B52]'
                  : 'border-[#C3E3D6] dark:border-[#224A3C] bg-[#EEF8F4] dark:bg-[#132921] text-[#0F6B52] dark:text-[#34D399] hover:border-[#0F6B52]'
              }`}
            >
              {meta.cadence === 'daily' ? (
                <Repeat className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{meta.cadence === 'daily' ? 'يومية' : 'أسبوعية'}</span>
            </button>

            {!isDone && (
              <button
                type="button"
                onClick={() => void handleToggleFiveMinTimer(item)}
                aria-label={isTimerActive ? 'إيقاف مؤقت الـ 5 دقائق' : 'بدء قاعدة الـ 5 دقائق'}
                title="قاعدة الـ 5 دقائق للبدء الفوري"
                className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                  isTimerActive
                    ? 'bg-[#0F6B52] text-white'
                    : 'text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]'
                }`}
              >
                {isTimerActive ? (
                  <Square className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
            )}

            {isConfirmingDelete ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleDeleteConfirmed(file.id)}
                  className="min-h-[38px] px-2.5 rounded-xl bg-[#C81E1E] text-white text-xs font-semibold whitespace-nowrap"
                >
                  حذف
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="min-h-[38px] px-2 rounded-xl text-xs text-[#6C7A72] hover:text-[#16201B] dark:hover:text-[#EDF2EE]"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(file.id)}
                aria-label="حذف المهمة"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6C7A72] hover:text-[#C81E1E] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925] transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Inline 5-Minute Anti-Procrastination Drawer (only when active for this task) */}
        {isTimerActive && (
          <div className="rounded-xl bg-[#F3F8F5] dark:bg-[#11221C] border border-[#C3E3D6] dark:border-[#224A3C] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#16201B] dark:text-[#EDF2EE]">
              {timerSecondsLeft > 0
                ? 'مؤقت الـ 5 دقائق يعمل الآن — ابدأ بأصغر خطوة!'
                : 'ممتاز! انقضت 5 دقائق وكسرت حاجز التسويف.'}
            </span>
            <span
              dir="ltr"
              className="text-sm font-bold font-mono tabular-nums text-[#0F6B52] dark:text-[#34D399] shrink-0"
            >
              {String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0')}:
              {String(timerSecondsLeft % 60).padStart(2, '0')}
            </span>
          </div>
        )}

        {/* Smart Dynamic Delay Progress Bar Underneath Every Task */}
        <div className="pt-0.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`inline-flex items-center gap-1 font-semibold ${urgency.statusTextClass}`}>
              {urgency.status === 'overdue' && (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              {urgency.status === 'urgent' && <Clock className="w-3.5 h-3.5 shrink-0" />}
              <span>{urgency.statusLabel}</span>
            </span>

            <span className="text-[11px] font-medium tabular-nums text-[#6C7A72] dark:text-[#8CA095] whitespace-nowrap">
              {urgency.timeLabel}
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={urgency.barPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${file.title} — ${urgency.statusLabel}`}
            className="h-2 w-full rounded-full bg-[#EEF1EC] dark:bg-[#23302B] overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-500 ease-out ${urgency.barFillClass}`}
              style={{ width: `${urgency.barPct}%` }}
            />
          </div>
        </div>
      </article>
    );
  };

  const filterButtons: { id: TaskFilter; label: string; count: number; alert?: boolean }[] = [
    { id: 'all', label: 'الكل', count: stats.total },
    { id: 'daily', label: 'يومية', count: stats.dailyCount },
    { id: 'weekly', label: 'أسبوعية', count: stats.weeklyCount },
    {
      id: 'overdue',
      label: 'متأخرة',
      count: stats.overdueCount,
      alert: stats.overdueCount > 0,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header + Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
            لائحة المهام الذكية
          </h1>
          <p className="text-xs sm:text-sm text-[#4E5D55] dark:text-[#9EB0A6] mt-0.5 tabular-nums">
            {stats.doneCount} منجزة · {stats.pendingCount} قيد التنفيذ
            {stats.overdueCount > 0 ? ` · ${stats.overdueCount} متأخرة` : ' · لا توجد مهام متأخرة'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0C5742] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>مهمة جديدة</span>
        </button>
      </div>

      {/* Add Task Form (Clean, Fast, 2-Tap Cadence Selection) */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddSubmit(e)}
          className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#C3E3D6] dark:border-[#224A3C] p-5 space-y-4"
        >
          <h2 className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
            إضافة مهمة جديدة
          </h2>

          <div className="space-y-1.5">
            <label
              htmlFor="smart-task-title"
              className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]"
            >
              عنوان المهمة
            </label>
            <input
              id="smart-task-title"
              type="text"
              required
              autoFocus
              maxLength={SCHEMA_LIMITS.FILE_TITLE_MAX_LENGTH}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: مراجعة دفتر النصوص، ترتيب المكتب، جلسة قراءة..."
              className="w-full min-h-[46px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
            />
          </div>

          {/* Cadence Segmented Control: Daily vs Weekly */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
              تكرار المهمة (يضبط شريط التأخر تلقائياً)
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F2F4F1] dark:bg-[#0E1412]">
              <button
                type="button"
                onClick={() => setCadence('daily')}
                className={`min-h-[48px] rounded-xl px-3 py-2 flex flex-col items-center justify-center transition-colors ${
                  cadence === 'daily'
                    ? 'bg-white dark:bg-[#1B2622] text-[#0F6B52] dark:text-[#34D399] shadow-xs font-bold'
                    : 'text-[#4E5D55] dark:text-[#9EB0A6] font-medium hover:text-[#16201B] dark:hover:text-[#EDF2EE]'
                }`}
              >
                <span className="text-sm inline-flex items-center gap-1.5">
                  <Repeat className="w-4 h-4 shrink-0" />
                  <span>يومية</span>
                </span>
                <span className="text-[11px] font-normal opacity-80">تتجدد كل يوم</span>
              </button>

              <button
                type="button"
                onClick={() => setCadence('weekly')}
                className={`min-h-[48px] rounded-xl px-3 py-2 flex flex-col items-center justify-center transition-colors ${
                  cadence === 'weekly'
                    ? 'bg-white dark:bg-[#1B2622] text-[#0F6B52] dark:text-[#34D399] shadow-xs font-bold'
                    : 'text-[#4E5D55] dark:text-[#9EB0A6] font-medium hover:text-[#16201B] dark:hover:text-[#EDF2EE]'
                }`}
              >
                <span className="text-sm inline-flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 shrink-0" />
                  <span>أسبوعية</span>
                </span>
                <span className="text-[11px] font-normal opacity-80">تتجدد كل أسبوع</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="smart-task-notes"
              className="block text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]"
            >
              ملاحظة أو أصغر خطوة للبدء (اختياري)
            </label>
            <input
              id="smart-task-notes"
              type="text"
              maxLength={SCHEMA_LIMITS.FILE_NOTES_MAX_LENGTH}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: إنجاز صفحة واحدة فقط للانطلاق..."
              className="w-full min-h-[44px] rounded-xl bg-[#F6F7F5] dark:bg-[#0E1412] border border-[#E4E7E2] dark:border-[#25312C] px-3.5 text-sm text-[#16201B] dark:text-[#EDF2EE] focus:outline-none focus:border-[#0F6B52]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#4E5D55] dark:text-[#9EB0A6] hover:bg-[#EEF1EC] dark:hover:bg-[#1E2925]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="min-h-[44px] px-5 rounded-xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742] disabled:opacity-50"
            >
              {saving ? 'جارٍ الحفظ...' : 'حفظ المهمة'}
            </button>
          </div>
        </form>
      )}

      {/* Compact Overall Progress + Delay Scale Key */}
      <section className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#4E5D55] dark:text-[#9EB0A6]">
          <span>تقدم إنجاز المهام في الدورة الحالية</span>
          <span className="font-mono tabular-nums font-bold text-[#0F6B52] dark:text-[#2EB88A]">
            {stats.completionPct}%
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-[#EEF1EC] dark:bg-[#23302B] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#0F6B52] dark:bg-[#2EB88A] transition-[width] duration-300"
            style={{ width: `${stats.completionPct}%` }}
          />
        </div>

        {/* Clean Unboxed Color Meaning Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[#6C7A72] dark:text-[#8CA095]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
              <span>في الوقت</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
              <span>اقترب الموعد</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-[#F97316]" aria-hidden="true" />
              <span>عاجلة</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
              <span>متأخرة</span>
            </span>
          </div>
          <span>ترتيب ذكي حسب الأولوية</span>
        </div>
      </section>

      {/* Interactive Filter Segmented Bar */}
      <div
        role="tablist"
        aria-label="تصفية المهام"
        className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#EBEFE9] dark:bg-[#151D1A]"
      >
        {filterButtons.map((btn) => {
          const active = filter === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(btn.id)}
              className={`min-h-[42px] px-2 py-1.5 rounded-xl text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#1E2A25] text-[#16201B] dark:text-[#EDF2EE] shadow-xs'
                  : btn.alert
                    ? 'text-[#C81E1E] dark:text-[#F87171] hover:text-[#991B1B]'
                    : 'text-[#4E5D55] dark:text-[#9EB0A6] hover:text-[#16201B] dark:hover:text-[#EDF2EE]'
              }`}
            >
              <span>{btn.label}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-80">({btn.count})</span>
            </button>
          );
        })}
      </div>

      {/* Empty State */}
      {files.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-8 text-center space-y-3">
          <p className="text-base font-bold font-display text-[#16201B] dark:text-[#EDF2EE]">
            لائحة مهامك فارغة حالياً
          </p>
          <p className="text-sm text-[#4E5D55] dark:text-[#9EB0A6] max-w-md mx-auto leading-relaxed">
            أضف مهامك اليومية والأسبوعية وسيتتبع التطبيق الوقت المتبقي ويُلوّن شريط التأخر تلقائياً ليرفع المهام العاجلة إلى الأعلى.
          </p>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F6B52] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0C5742]"
          >
            <Plus className="w-4 h-4" />
            <span>أضف أول مهمة</span>
          </button>
        </div>
      ) : pendingTasks.length === 0 && completedTasks.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 text-center text-sm text-[#6C7A72] dark:text-[#8CA095]">
          {filter === 'overdue'
            ? 'ممتاز! لا توجد أي مهام متأخرة حالياً.'
            : 'لا توجد مهام مطابقة لهذا التصنيف.'}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Active / Pending Tasks (Automatically Priority-Sorted by Delay & Urgency) */}
          {pendingTasks.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-bold text-[#16201B] dark:text-[#EDF2EE] tabular-nums">
                  مطلوب إنجازها ({pendingTasks.length})
                </h2>
                <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  اضغط على «يومية / أسبوعية» للتبديل السريع
                </span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {pendingTasks.map(renderTaskCard)}
              </div>
            </section>
          )}

          {/* Completed for Current Cycle */}
          {completedTasks.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-bold text-[#4E5D55] dark:text-[#9EB0A6] tabular-nums">
                  منجزة في هذه الدورة ({completedTasks.length})
                </h2>
                <span className="text-xs text-[#6C7A72] dark:text-[#8CA095]">
                  تتجدد تلقائياً مع اليوم أو الأسبوع الجديد
                </span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {completedTasks.map(renderTaskCard)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
