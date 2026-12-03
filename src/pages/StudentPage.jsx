import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Code2,
  FileCode2,
  Loader2,
  Menu,
  Play,
  RotateCcw,
  Send,
  Shield,
  TerminalSquare,
} from 'lucide-react';
import CodeEditor from '../components/CodeEditor';
import ConsoleOutput from '../components/ConsoleOutput';
import FormattedDescription from '../components/FormattedDescription';
import TaskSidebar from '../components/TaskSidebar';
import { executeCode, fetchTasks, submitSolution } from '../lib/api';
import { DEFAULT_CSHARP_TEMPLATE } from '../lib/constants';

const DRAFT_PREFIX = 'cs_draft_code_';
const META_PREFIX = 'cs_draft_meta_';

function emptyMeta() {
  return { pasteCount: 0, pastedChars: 0, pasteEvents: [] };
}

function loadDraftCode(taskId, fallbackCode) {
  try {
    const saved = localStorage.getItem(`${DRAFT_PREFIX}${taskId}`);
    return saved !== null ? saved : fallbackCode;
  } catch {
    return fallbackCode;
  }
}

function saveDraftCode(taskId, code) {
  try {
    localStorage.setItem(`${DRAFT_PREFIX}${taskId}`, code);
  } catch {
    // ignore storage quota errors
  }
}

function clearDraftCode(taskId) {
  try {
    localStorage.removeItem(`${DRAFT_PREFIX}${taskId}`);
  } catch {
    // ignore
  }
}

function loadDraftMeta(taskId) {
  try {
    const raw = sessionStorage.getItem(`${META_PREFIX}${taskId}`);
    if (!raw) return emptyMeta();
    const parsed = JSON.parse(raw);
    return {
      pasteCount: Number(parsed?.pasteCount || 0),
      pastedChars: Number(parsed?.pastedChars || 0),
      pasteEvents: Array.isArray(parsed?.pasteEvents) ? parsed.pasteEvents : [],
    };
  } catch {
    return emptyMeta();
  }
}

function saveDraftMeta(taskId, meta) {
  try {
    sessionStorage.setItem(`${META_PREFIX}${taskId}`, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export default function StudentPage() {
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [code, setCode] = useState(DEFAULT_CSHARP_TEMPLATE);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Результаты запуска и отправки
  const [execution, setExecution] = useState(null);
  const [execError, setExecError] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState('');

  // Скрытый трекинг вставок в редактор (не отображается ученику)
  const metaMapRef = useRef({});

  // Размеры сплит-панелей (десктоп)
  const [leftPanePct, setLeftPanePct] = useState(38);
  const [consoleHeightPct, setConsoleHeightPct] = useState(34);
  const [draggingAxis, setDraggingAxis] = useState(null); // 'v' | 'h' | null
  const workspaceRef = useRef(null);
  const rightPaneRef = useRef(null);

  const selectedTask =
    tasks.find((t) => t.id === selectedTaskId) || tasks[0] || null;

  useEffect(() => {
    document.title = 'C# Practice — Тренажёр программирования на C#';
  }, []);

  const activateTask = useCallback((task) => {
    if (!task) return;
    setSelectedTaskId(task.id);
    const starter = task.starterCode || DEFAULT_CSHARP_TEMPLATE;
    setCode(loadDraftCode(task.id, starter));
    if (!metaMapRef.current[task.id]) {
      metaMapRef.current[task.id] = loadDraftMeta(task.id);
    }
    setExecution(null);
    setExecError('');
    setSubmittedNotice('');
  }, []);

  const handleSelectTaskId = useCallback(
    (taskId) => {
      const target = tasks.find((t) => t.id === taskId);
      if (target) activateTask(target);
    },
    [activateTask, tasks]
  );

  const loadAllTasks = useCallback(async () => {
    setLoadingTasks(true);
    setLoadError('');
    try {
      const { tasks: fetched } = await fetchTasks();
      setTasks(fetched);
      if (fetched.length > 0) {
        const nextTask =
          fetched.find((t) => t.id === selectedTaskId) || fetched[0];
        activateTask(nextTask);
      }
    } catch (err) {
      setLoadError(err.message || 'Не удалось загрузить список заданий.');
    } finally {
      setLoadingTasks(false);
    }
  }, [activateTask, selectedTaskId]);

  useEffect(() => {
    let cancelled = false;
    fetchTasks()
      .then(({ tasks: fetched }) => {
        if (cancelled) return;
        setTasks(fetched);
        if (fetched.length > 0) {
          activateTask(fetched[0]);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err.message || 'Не удалось загрузить список заданий.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTasks(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activateTask]);

  // Перетаскивание разделителей панелей
  useEffect(() => {
    if (!draggingAxis) return;

    const handleMouseMove = (e) => {
      if (draggingAxis === 'v' && workspaceRef.current) {
        const rect = workspaceRef.current.getBoundingClientRect();
        if (rect.width > 0) {
          const pct = ((e.clientX - rect.left) / rect.width) * 100;
          setLeftPanePct(Math.min(58, Math.max(24, pct)));
        }
      } else if (draggingAxis === 'h' && rightPaneRef.current) {
        const rect = rightPaneRef.current.getBoundingClientRect();
        if (rect.height > 0) {
          const fromBottomPct = ((rect.bottom - e.clientY) / rect.height) * 100;
          setConsoleHeightPct(Math.min(62, Math.max(18, fromBottomPct)));
        }
      }
    };

    const handleMouseUp = () => {
      setDraggingAxis(null);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor =
      draggingAxis === 'v' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingAxis]);

  const handleCodeChange = (newCode) => {
    setCode(newCode);
    if (selectedTask) {
      saveDraftCode(selectedTask.id, newCode);
    }
  };

  const handlePasteDetected = useCallback(
    (event) => {
      if (!selectedTask) return;
      const taskId = selectedTask.id;
      const current = metaMapRef.current[taskId] || loadDraftMeta(taskId);
      const next = {
        pasteCount: current.pasteCount + 1,
        pastedChars: current.pastedChars + event.length,
        pasteEvents: [
          ...current.pasteEvents,
          { timestamp: event.timestamp, length: event.length },
        ],
      };
      metaMapRef.current[taskId] = next;
      saveDraftMeta(taskId, next);
    },
    [selectedTask]
  );

  const handleResetCode = () => {
    if (!selectedTask) return;
    const starter = selectedTask.starterCode || DEFAULT_CSHARP_TEMPLATE;
    setCode(starter);
    clearDraftCode(selectedTask.id);
    const fresh = emptyMeta();
    metaMapRef.current[selectedTask.id] = fresh;
    saveDraftMeta(selectedTask.id, fresh);
    setExecution(null);
    setExecError('');
    setSubmittedNotice('');
  };

  const handleRun = useCallback(async () => {
    if (!selectedTask || isRunning || isSubmitting) return;
    setIsRunning(true);
    setExecError('');
    setSubmittedNotice('');

    try {
      const { execution: result } = await executeCode({
        code,
        taskId: selectedTask.id,
      });
      setExecution(result);
    } catch (err) {
      setExecError(err.message || 'Не удалось выполнить код.');
    } finally {
      setIsRunning(false);
    }
  }, [code, isRunning, isSubmitting, selectedTask]);

  const handleSubmit = useCallback(async () => {
    if (!selectedTask || isRunning || isSubmitting) return;
    setIsSubmitting(true);
    setExecError('');
    setSubmittedNotice('');

    try {
      const telemetry =
        metaMapRef.current[selectedTask.id] || loadDraftMeta(selectedTask.id);

      const { submission, execution: result } = await submitSolution({
        taskId: selectedTask.id,
        code,
        telemetry,
      });

      setExecution(result);
      setSubmittedNotice('Решение сохранено');

      if (submission.status === 'passed') {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === selectedTask.id ? { ...t, solved: true } : t
          )
        );
      }
    } catch (err) {
      setExecError(err.message || 'Не удалось отправить решение.');
    } finally {
      setIsSubmitting(false);
    }
  }, [code, isRunning, isSubmitting, selectedTask]);

  const solvedCount = tasks.filter((t) => t.solved).length;
  const progressPct =
    tasks.length > 0 ? Math.round((solvedCount / tasks.length) * 100) : 0;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0d1016] text-slate-100">
      {/* Верхняя панель IDE */}
      <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-[#232b3a] bg-[#12161f] px-3 sm:px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Открыть список заданий"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#1c2333] hover:text-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-sky-500/35 bg-sky-500/12 text-sky-400">
              <Code2 className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-slate-100">
              C# Practice
            </span>
          </div>

          {tasks.length > 0 && (
            <div className="hidden items-center gap-2.5 border-l border-[#232b3a] pl-3 sm:flex">
              <span className="text-xs text-slate-400">
                Решено:{' '}
                <strong className="font-mono text-slate-200">
                  {solvedCount}/{tasks.length}
                </strong>
              </span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#1e2636]">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <Link
          id="nav-admin-link"
          to="/admin"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#283246] bg-[#171d29] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-[#37455f] hover:bg-[#1d2433] hover:text-slate-100"
        >
          <Shield className="h-3.5 w-3.5 text-slate-400" />
          <span className="hidden sm:inline">Преподавателю</span>
          <span className="sm:hidden">Админ</span>
        </Link>
      </header>

      {/* Основная область: Sidebar + Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <TaskSidebar
          tasks={tasks}
          selectedTaskId={selectedTask?.id ?? null}
          onSelectTask={handleSelectTaskId}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        {loadingTasks ? (
          <div className="flex flex-1 items-center justify-center gap-2.5 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
            Загрузка заданий...
          </div>
        ) : loadError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-rose-300">{loadError}</p>
            <button
              type="button"
              onClick={loadAllTasks}
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Повторить
            </button>
          </div>
        ) : !selectedTask ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
            <p className="text-base font-medium text-slate-200">
              Пока нет заданий для решения
            </p>
            <p className="text-xs text-slate-400">
              Преподаватель может добавить задания в{' '}
              <Link to="/admin" className="text-sky-400 hover:underline">
                админ-панели
              </Link>
              .
            </p>
          </div>
        ) : (
          <main
            ref={workspaceRef}
            className="flex min-w-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden"
          >
            {/* Левая панель: условие задачи и ожидаемый вывод */}
            <section
              style={{ '--left-pane-w': `${leftPanePct}%` }}
              className="flex flex-col border-b border-[#232b3a] bg-[#131720] md:h-full md:w-[var(--left-pane-w)] md:shrink-0 md:border-b-0 md:overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-lg font-semibold tracking-tight text-slate-100">
                    {selectedTask.title}
                  </h1>
                  {selectedTask.solved ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Решено
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#2a3448] bg-[#1a202d] px-2.5 py-0.5 text-xs font-medium text-slate-400">
                      <Circle className="h-3 w-3" />
                      Не решено
                    </span>
                  )}
                </div>

                {/* Описание задачи */}
                <div className="mb-6">
                  <FormattedDescription text={selectedTask.description} />
                </div>

                {/* Блок «Ожидаемый вывод» */}
                <div className="rounded-xl border border-[#252e40] bg-[#0e1219] overflow-hidden">
                  <div className="flex items-center gap-2 border-b border-[#222a3a] bg-[#141a25] px-3.5 py-2">
                    <TerminalSquare className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
                      Ожидаемый вывод
                    </span>
                  </div>
                  <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-5 text-emerald-300">
                    {selectedTask.expectedOutput || '(пустой вывод)'}
                  </pre>
                </div>
              </div>
            </section>

            {/* Вертикальный разделитель (только десктоп) */}
            <div
              role="separator"
              aria-orientation="vertical"
              onMouseDown={() => setDraggingAxis('v')}
              className={`pane-splitter-v hidden md:block ${
                draggingAxis === 'v' ? 'is-dragging' : ''
              }`}
            />

            {/* Правая панель: редактор Monaco + консоль */}
            <section
              ref={rightPaneRef}
              className="flex min-h-[580px] min-w-0 flex-1 flex-col bg-[#11151d] md:h-full md:min-h-0"
            >
              {/* Панель управления редактором */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#232b3a] bg-[#141923] px-3.5 py-2">
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-md border border-[#283246] bg-[#11151d] px-2.5 py-1 text-xs font-medium text-slate-200">
                    <FileCode2 className="h-3.5 w-3.5 text-sky-400" />
                    <span className="font-mono">Program.cs</span>
                  </div>
                  <span className="hidden font-mono text-[11px] text-slate-500 sm:inline">
                    C#
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    id="btn-reset-code"
                    type="button"
                    onClick={handleResetCode}
                    disabled={isRunning || isSubmitting}
                    title="Сбросить к стартовому шаблону"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3448] bg-[#19202e] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#222b3d] hover:text-slate-100 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Сбросить</span>
                  </button>

                  <button
                    id="btn-run-code"
                    type="button"
                    onClick={handleRun}
                    disabled={isRunning || isSubmitting}
                    title="Запустить код (Ctrl+Enter)"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    )}
                    Запустить код
                  </button>

                  <button
                    id="btn-submit-solution"
                    type="button"
                    onClick={handleSubmit}
                    disabled={isRunning || isSubmitting}
                    title="Отправить решение на проверку (Ctrl+Shift+Enter)"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Отправить решение
                  </button>
                </div>
              </div>

              {/* Редактор Monaco */}
              <div className="min-h-[280px] flex-1 overflow-hidden">
                <CodeEditor
                  value={code}
                  onChange={handleCodeChange}
                  onPasteDetected={handlePasteDetected}
                  onRunShortcut={handleRun}
                  onSubmitShortcut={handleSubmit}
                  path={`student-task-${selectedTask.id}.cs`}
                />
              </div>

              {/* Горизонтальный разделитель между редактором и консолью */}
              <div
                role="separator"
                aria-orientation="horizontal"
                onMouseDown={() => setDraggingAxis('h')}
                className={`pane-splitter-h hidden md:block ${
                  draggingAxis === 'h' ? 'is-dragging' : ''
                }`}
              />

              {/* Консоль вывода */}
              <div
                style={{ '--console-h': `${consoleHeightPct}%` }}
                className="min-h-[190px] border-t border-[#232b3a] md:h-[var(--console-h)] md:min-h-[140px] md:shrink-0 md:border-t-0"
              >
                <ConsoleOutput
                  execution={execution}
                  isRunning={isRunning}
                  isSubmitting={isSubmitting}
                  submittedNotice={submittedNotice}
                  errorMessage={execError}
                />
              </div>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
