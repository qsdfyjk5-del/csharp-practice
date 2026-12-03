import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  createAdminTask,
  deleteAdminTask,
  updateAdminTask,
} from '../lib/api';
import { DEFAULT_CSHARP_TEMPLATE } from '../lib/constants';
import CodeEditor from './CodeEditor';
import FormattedDescription from './FormattedDescription';

const EMPTY_FORM = {
  title: '',
  description: '',
  starterCode: DEFAULT_CSHARP_TEMPLATE,
  expectedOutput: '',
};

export default function AdminTasksTab({ token, tasks, onRefresh }) {
  const [editingId, setEditingId] = useState(null); // null = list, 'new' = create, number = edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [showDescPreview, setShowDescPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const openCreateForm = () => {
    setForm({ ...EMPTY_FORM });
    setEditingId('new');
    setShowDescPreview(false);
    setError('');
  };

  const openEditForm = (task) => {
    setForm({
      title: task.title,
      description: task.description,
      starterCode: task.starterCode || DEFAULT_CSHARP_TEMPLATE,
      expectedOutput: task.expectedOutput ?? '',
    });
    setEditingId(task.id);
    setShowDescPreview(false);
    setError('');
  };

  const closeForm = () => {
    setEditingId(null);
    setError('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Укажите название задания.');
      return;
    }
    if (!form.description.trim()) {
      setError('Укажите описание задания.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        starterCode: form.starterCode,
        expectedOutput: form.expectedOutput,
      };
      if (editingId === 'new') {
        await createAdminTask(token, payload);
      } else {
        await updateAdminTask(token, editingId, payload);
      }
      await onRefresh();
      setEditingId(null);
    } catch (err) {
      setError(err.message || 'Не удалось сохранить задание.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await deleteAdminTask(token, id);
      setConfirmDeleteId(null);
      if (editingId === id) setEditingId(null);
      await onRefresh();
    } catch (err) {
      setError(err.message || 'Не удалось удалить задание.');
    } finally {
      setDeletingId(null);
    }
  };

  if (editingId !== null) {
    const isNew = editingId === 'new';
    return (
      <div className="rounded-xl border border-[#232b3a] bg-[#131720] p-6">
        <div className="mb-5 flex items-center justify-between border-b border-[#232b3a] pb-4">
          <h2 className="text-base font-semibold text-slate-100">
            {isNew ? 'Новое задание по C#' : 'Редактирование задания'}
          </h2>
          <button
            type="button"
            onClick={closeForm}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-[#1e2636] hover:text-slate-100"
          >
            <X className="h-4 w-4" />
            Отмена
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Название */}
          <div className="space-y-1.5">
            <label
              htmlFor="task-title-input"
              className="block text-xs font-medium text-slate-300"
            >
              Название задания *
            </label>
            <input
              id="task-title-input"
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Например: Факториал числа"
              className="w-full rounded-lg border border-[#2a3346] bg-[#0e1219] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
            />
          </div>

          {/* Описание */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="task-description-input"
                className="text-xs font-medium text-slate-300"
              >
                Описание задачи *{' '}
                <span className="font-normal text-slate-500">
                  (переносы строк, `код`, **жирный**, списки)
                </span>
              </label>
              <button
                type="button"
                onClick={() => setShowDescPreview((v) => !v)}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-sky-400 hover:bg-sky-500/10"
              >
                <Eye className="h-3.5 w-3.5" />
                {showDescPreview ? 'Редактор' : 'Предпросмотр'}
              </button>
            </div>

            {showDescPreview ? (
              <div className="min-h-[140px] rounded-lg border border-[#2a3346] bg-[#0e1219] p-4">
                {form.description.trim() ? (
                  <FormattedDescription text={form.description} />
                ) : (
                  <span className="text-sm italic text-slate-500">
                    Описание пока пустое
                  </span>
                )}
              </div>
            ) : (
              <textarea
                id="task-description-input"
                rows={5}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="Подробно опишите условие задачи..."
                className="w-full rounded-lg border border-[#2a3346] bg-[#0e1219] px-3.5 py-2.5 text-sm leading-relaxed text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
              />
            )}
          </div>

          {/* Ожидаемый вывод */}
          <div className="space-y-1.5">
            <label
              htmlFor="task-expected-output-input"
              className="block text-xs font-medium text-slate-300"
            >
              Ожидаемый вывод консоли (Expected Output) *
            </label>
            <textarea
              id="task-expected-output-input"
              rows={3}
              value={form.expectedOutput}
              onChange={(e) =>
                setForm((f) => ({ ...f, expectedOutput: e.target.value }))
              }
              placeholder="Точный текст, который программа должна вывести через Console.WriteLine"
              className="w-full rounded-lg border border-[#2a3346] bg-[#0e1219] px-3.5 py-2.5 font-mono text-[13px] leading-5 text-emerald-200 placeholder-slate-500 outline-none focus:border-sky-500"
            />
          </div>

          {/* Стартовый код */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">
                Стартовый код{' '}
                <span className="font-normal text-slate-500">
                  (необязательно — если очистить, подставится базовый шаблон C#)
                </span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, starterCode: DEFAULT_CSHARP_TEMPLATE }))
                }
                className="text-xs text-slate-400 hover:text-sky-400"
              >
                Вставить базовый шаблон
              </button>
            </div>
            <div className="h-[230px] overflow-hidden rounded-lg border border-[#2a3346]">
              <CodeEditor
                value={form.starterCode}
                onChange={(val) => setForm((f) => ({ ...f, starterCode: val }))}
                path={`admin-starter-${editingId}.cs`}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#232b3a] pt-4">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-[#2b3446] px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1b2230]"
            >
              Отмена
            </button>
            <button
              id="admin-save-task-btn"
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {isNew ? 'Создать задание' : 'Сохранить изменения'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Список заданий ({tasks.length})
          </h2>
          <p className="text-xs text-slate-400">
            Задания сразу доступны ученику на главной странице
          </p>
        </div>

        <button
          id="admin-new-task-btn"
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          Новое задание
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2a3346] bg-[#131720] px-6 py-12 text-center">
          <p className="text-sm text-slate-300">Заданий пока нет</p>
          <p className="mt-1 text-xs text-slate-500">
            Нажмите «Новое задание», чтобы добавить первую задачу по C#.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task, idx) => (
            <div
              key={task.id}
              className="rounded-xl border border-[#232b3a] bg-[#131720] p-4 transition-colors hover:border-[#303b50]"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs text-slate-500">
                      #{idx + 1}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-100">
                      {task.title}
                    </h3>
                    {task.solved && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400 border border-emerald-500/25">
                        <CheckCircle2 className="h-3 w-3" />
                        Решено ({task.solvedCount})
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500">
                      Отправок: {task.submissionsCount}
                    </span>
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-400 whitespace-pre-line">
                    {task.description.replace(/[`*]/g, '')}
                  </p>

                  <div className="flex items-start gap-2 pt-1">
                    <span className="shrink-0 text-[11px] font-medium text-slate-500">
                      Ожидаемый вывод:
                    </span>
                    <pre className="max-h-16 overflow-auto rounded bg-[#0d1016] px-2.5 py-1 font-mono text-[11.5px] text-emerald-300 border border-[#232b3a]">
                      {task.expectedOutput || '(пусто)'}
                    </pre>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditForm(task)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3448] bg-[#191f2b] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-sky-300"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Изменить
                  </button>

                  {confirmDeleteId === task.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === task.id}
                        onClick={() => handleDelete(task.id)}
                        className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                      >
                        {deletingId === task.id ? '...' : 'Удалить'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-[#2a3448] px-2 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(task.id)}
                      aria-label={`Удалить задание ${task.title}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#2a3448] bg-[#191f2b] px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
