import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { deleteAdminSubmission } from '../lib/api';
import { formatDateTime, formatTimeOnly, pluralizeRu } from '../lib/output';
import CodeEditor from './CodeEditor';

function getAntiCheatStyle(pasteCount, pastedChars) {
  if (!pasteCount || pasteCount === 0) {
    return {
      isManual: true,
      badgeClass:
        'border-emerald-500/30 bg-emerald-500/12 text-emerald-400',
      label: 'Написано вручную',
    };
  }

  const isSevere = pastedChars >= 100 || pasteCount >= 3;
  return {
    isManual: false,
    isSevere,
    badgeClass: isSevere
      ? 'border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/20'
      : 'border-amber-500/35 bg-amber-500/15 text-amber-300 hover:bg-amber-500/20',
    label: `Вставка кода: ${pasteCount} раз (${pastedChars} симв.)`,
  };
}

export default function AdminSubmissionsTab({
  token,
  tasks,
  submissions,
  onRefresh,
}) {
  const [taskFilter, setTaskFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'passed' | 'failed' | 'pasted'
  const [expandedPasteIds, setExpandedPasteIds] = useState({});
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const togglePasteDetails = (id) => {
    setExpandedPasteIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((sub) => {
      if (taskFilter !== 'all' && String(sub.taskId) !== taskFilter) {
        return false;
      }
      if (statusFilter === 'passed' && sub.status !== 'passed') return false;
      if (statusFilter === 'failed' && sub.status !== 'failed') return false;
      if (statusFilter === 'pasted' && sub.pasteCount === 0) return false;
      return true;
    });
  }, [submissions, taskFilter, statusFilter]);

  const handleDeleteSubmission = async (id) => {
    setDeletingId(id);
    try {
      await deleteAdminSubmission(token, id);
      if (selectedSubmission?.id === id) {
        setSelectedSubmission(null);
      }
      await onRefresh();
    } finally {
      setDeletingId(null);
    }
  };

  const pastedTotal = submissions.filter((s) => s.pasteCount > 0).length;

  return (
    <div className="space-y-4">
      {/* Фильтры */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `Все (${submissions.length})` },
            {
              id: 'passed',
              label: `Решено (${submissions.filter((s) => s.status === 'passed').length})`,
            },
            {
              id: 'failed',
              label: `Ошибка (${submissions.filter((s) => s.status === 'failed').length})`,
            },
            {
              id: 'pasted',
              label: `Со вставками (${pastedTotal})`,
            },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === pill.id
                  ? 'bg-sky-500/15 text-sky-300 border border-sky-500/40'
                  : 'bg-[#131720] text-slate-400 border border-[#232b3a] hover:text-slate-200'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Фильтр по заданию"
          value={taskFilter}
          onChange={(e) => setTaskFilter(e.target.value)}
          className="rounded-lg border border-[#2a3346] bg-[#131720] px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500"
        >
          <option value="all">Все задания</option>
          {tasks.map((t) => (
            <option key={t.id} value={String(t.id)}>
              {t.title}
            </option>
          ))}
        </select>
      </div>

      {/* Список решений */}
      {filteredSubmissions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2a3346] bg-[#131720] px-6 py-12 text-center">
          <p className="text-sm text-slate-300">Отправленных решений пока нет</p>
          <p className="mt-1 text-xs text-slate-500">
            Когда ученик нажмёт «Отправить решение», попытка появится здесь с кодом и отчётом анти-чита.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredSubmissions.map((sub) => {
            const antiCheat = getAntiCheatStyle(sub.pasteCount, sub.pastedChars);
            const isExpanded = Boolean(expandedPasteIds[sub.id]);

            return (
              <div
                key={sub.id}
                className="overflow-hidden rounded-xl border border-[#232b3a] bg-[#131720] transition-colors hover:border-[#2e394e]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Статус проверки */}
                      {sub.status === 'passed' ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Решено
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-400">
                          <XCircle className="h-3.5 w-3.5" />
                          Ошибка
                        </span>
                      )}

                      <span className="truncate text-sm font-semibold text-slate-100">
                        {sub.taskTitle}
                      </span>

                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(sub.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Бейдж анти-чита + кнопка открытия кода */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    {antiCheat.isManual ? (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${antiCheat.badgeClass}`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {antiCheat.label}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => togglePasteDetails(sub.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${antiCheat.badgeClass}`}
                      >
                        {antiCheat.isSevere ? (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        <span>{antiCheat.label}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedSubmission(sub)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2b3549] bg-[#19202e] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-sky-300"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      Открыть код
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === sub.id}
                      onClick={() => handleDeleteSubmission(sub.id)}
                      title="Удалить запись"
                      aria-label="Удалить решение"
                      className="rounded-lg border border-transparent p-1.5 text-slate-500 transition-colors hover:border-rose-500/30 hover:bg-rose-950/30 hover:text-rose-400 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Раскрывающийся лог вставок */}
                {!antiCheat.isManual && isExpanded && (
                  <div className="border-t border-[#232b3a] bg-[#0f131b] px-4 py-3">
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <span>Журнал вставок в редактор</span>
                      <span className="font-mono normal-case text-slate-400">
                        Всего: {sub.pasteCount}{' '}
                        {pluralizeRu(sub.pasteCount, 'вставка', 'вставки', 'вставок')}{' '}
                        · {sub.pastedChars}{' '}
                        {pluralizeRu(sub.pastedChars, 'символ', 'символа', 'символов')}
                      </span>
                    </div>
                    {sub.pasteEvents.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Детальные события не записаны.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3">
                        {sub.pasteEvents.map((ev, idx) => (
                          <div
                            key={`${sub.id}-paste-${idx}`}
                            className="flex items-center justify-between rounded-md border border-[#232b3a] bg-[#151a24] px-3 py-1.5 font-mono text-xs"
                          >
                            <span className="text-slate-400">
                              #{idx + 1}{' '}
                              <span className="text-slate-300">
                                {formatTimeOnly(ev.timestamp)}
                              </span>
                            </span>
                            <span
                              className={
                                ev.length >= 60
                                  ? 'font-semibold text-rose-400'
                                  : 'font-semibold text-amber-300'
                              }
                            >
                              +{ev.length} симв.
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Модальное окно просмотра кода решения */}
      {selectedSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedSubmission(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#2b3549] bg-[#131720] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Шапка модалки */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232b3a] bg-[#161c28] px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                {selectedSubmission.status === 'passed' ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Решено
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-400">
                    <XCircle className="h-3.5 w-3.5" />
                    Ошибка
                  </span>
                )}
                <h3 className="text-sm font-semibold text-slate-100">
                  {selectedSubmission.taskTitle}
                </h3>
                <span className="font-mono text-xs text-slate-400">
                  {formatDateTime(selectedSubmission.createdAt)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                aria-label="Закрыть окно просмотра"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-[#232c3e] hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Содержимое модалки */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Сводка анти-чита */}
              {(() => {
                const info = getAntiCheatStyle(
                  selectedSubmission.pasteCount,
                  selectedSubmission.pastedChars
                );
                const codeLen = selectedSubmission.code?.length || 0;
                const pasteRatio =
                  codeLen > 0
                    ? Math.min(
                        100,
                        Math.round((selectedSubmission.pastedChars / codeLen) * 100)
                      )
                    : 0;

                return (
                  <div className="rounded-lg border border-[#232b3a] bg-[#0f131b] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${info.badgeClass}`}
                      >
                        {info.isManual ? (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )}
                        {info.label}
                      </span>

                      <span className="font-mono text-xs text-slate-400">
                        Длина кода: {codeLen} симв.
                        {!info.isManual && ` · Вставлено ≈ ${pasteRatio}%`}
                      </span>
                    </div>

                    {!info.isManual && selectedSubmission.pasteEvents.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedSubmission.pasteEvents.map((ev, idx) => (
                          <span
                            key={idx}
                            className="rounded border border-[#252f42] bg-[#151b26] px-2 py-0.5 font-mono text-[11px] text-slate-300"
                          >
                            {formatTimeOnly(ev.timestamp)} ·{' '}
                            <span className="text-amber-300">
                              +{ev.length} симв.
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Код в read-only Monaco */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Код ученика (Program.cs)
                </div>
                <div className="h-[320px] overflow-hidden rounded-lg border border-[#252f42]">
                  <CodeEditor
                    value={selectedSubmission.code}
                    readOnly
                    path={`submission-view-${selectedSubmission.id}.cs`}
                  />
                </div>
              </div>

              {/* Вывод и ошибки */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Фактический вывод (stdout)
                  </div>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-[#232b3a] bg-[#0c0f15] p-3 font-mono text-xs text-slate-200">
                    {selectedSubmission.stdout || (
                      <span className="italic text-slate-500">(пустой вывод)</span>
                    )}
                  </pre>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Ожидаемый вывод
                  </div>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-[#232b3a] bg-[#0c0f15] p-3 font-mono text-xs text-emerald-300">
                    {selectedSubmission.expectedOutput || (
                      <span className="italic text-slate-500">(пусто)</span>
                    )}
                  </pre>
                </div>
              </div>

              {selectedSubmission.stderr && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-rose-400">
                    Ошибки компиляции / выполнения (stderr)
                  </div>
                  <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded-lg border border-rose-500/25 bg-rose-950/20 p-3 font-mono text-xs text-rose-200">
                    {selectedSubmission.stderr}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
