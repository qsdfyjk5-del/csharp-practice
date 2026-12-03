import { CheckCircle2, Circle, ListChecks, X } from 'lucide-react';

export default function TaskSidebar({
  tasks,
  selectedTaskId,
  onSelectTask,
  mobileOpen,
  onCloseMobile,
}) {
  const solvedCount = tasks.filter((t) => t.solved).length;

  const listContent = (
    <div className="flex h-full flex-col bg-[#12161f] border-r border-[#232b3a]">
      <div className="flex items-center justify-between border-b border-[#232b3a] px-4 py-3">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-sky-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Задания
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#1a2130] px-2 py-0.5 font-mono text-[11px] text-slate-300 border border-[#273145]">
            {solvedCount}/{tasks.length}
          </span>
          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Закрыть список заданий"
              className="rounded p-1 text-slate-400 hover:bg-[#1e2636] hover:text-slate-100 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-2 space-y-1" aria-label="Список заданий">
        {tasks.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-500">
            Пока нет доступных заданий.
          </div>
        ) : (
          tasks.map((task, idx) => {
            const isActive = task.id === selectedTaskId;
            return (
              <button
                key={task.id}
                id={`task-item-${task.id}`}
                type="button"
                onClick={() => {
                  onSelectTask(task.id);
                  onCloseMobile?.();
                }}
                className={`group relative flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors ${
                  isActive
                    ? 'bg-[#1b2434] text-slate-100'
                    : 'text-slate-300 hover:bg-[#171d29] hover:text-slate-100'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-sky-400" />
                )}

                <span className="mt-0.5 shrink-0">
                  {task.solved ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-600 group-hover:text-slate-500" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-[11px] text-slate-500">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate text-[13.5px] font-medium">
                      {task.title}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px]">
                    {task.solved ? (
                      <span className="text-emerald-400/90">Решено</span>
                    ) : (
                      <span className="text-slate-500">Не решено</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden h-full w-[256px] shrink-0 lg:block">
        {listContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full w-[280px] max-w-[85vw] shadow-2xl">
            {listContent}
          </div>
        </div>
      )}
    </>
  );
}
