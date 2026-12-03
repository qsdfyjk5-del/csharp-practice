import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Terminal,
  XCircle,
} from 'lucide-react';
import { normalizeOutput } from '../lib/output';

export default function ConsoleOutput({
  execution,
  isRunning,
  isSubmitting,
  submittedNotice,
  errorMessage,
}) {
  const busy = isRunning || isSubmitting;

  const renderVerdictBadge = () => {
    if (!execution) return null;

    if (execution.verdict === 'passed') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Тест пройден
        </span>
      );
    }

    if (execution.verdict === 'mismatch') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 border border-amber-500/30">
          <AlertTriangle className="h-3.5 w-3.5" />
          Вывод не совпадает
        </span>
      );
    }

    if (execution.verdict === 'compile_error') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-400 border border-rose-500/30">
          <XCircle className="h-3.5 w-3.5" />
          Ошибка компиляции
        </span>
      );
    }

    if (execution.verdict === 'runtime_error') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-400 border border-rose-500/30">
          <XCircle className="h-3.5 w-3.5" />
          Ошибка выполнения
        </span>
      );
    }

    return null;
  };

  return (
    <div className="flex h-full flex-col bg-[#11151d]">
      {/* Заголовок консоли */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#232b3a] bg-[#141923] px-4 py-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-300 uppercase">
            <Terminal className="h-3.5 w-3.5 text-sky-400" />
            Консоль вывода
          </span>
          {!busy && renderVerdictBadge()}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          {submittedNotice && !busy && (
            <span className="text-sky-300 font-medium">{submittedNotice}</span>
          )}
          {execution && !busy && typeof execution.durationMs === 'number' && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
              <Clock className="h-3 w-3" />
              {execution.durationMs} мс
            </span>
          )}
        </div>
      </div>

      {/* Тело консоли */}
      <div className="flex-1 overflow-auto p-4 font-mono text-[13px]">
        {busy ? (
          <div className="flex h-full min-h-[72px] items-center gap-2.5 text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
            <span className="font-sans text-sm">
              {isSubmitting
                ? 'Проверка и отправка решения...'
                : 'Компиляция и выполнение C# кода...'}
            </span>
          </div>
        ) : errorMessage ? (
          <div className="rounded-lg border border-rose-500/30 bg-rose-950/25 p-3 text-rose-300 font-sans text-sm">
            {errorMessage}
          </div>
        ) : !execution ? (
          <div className="flex h-full min-h-[72px] items-center text-slate-500 font-sans text-sm">
            Нажмите <span className="mx-1.5 rounded bg-[#1b2230] px-1.5 py-0.5 font-mono text-xs text-slate-300 border border-[#2a3448]">Запустить код</span> или <span className="mx-1.5 rounded bg-[#1b2230] px-1.5 py-0.5 font-mono text-xs text-slate-300 border border-[#2a3448]">Ctrl+Enter</span>, чтобы увидеть результат работы программы.
          </div>
        ) : (
          <div className="space-y-3">
            {/* Ошибки компиляции или выполнения */}
            {execution.stderr && (
              <div className="space-y-1.5">
                <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                  {execution.verdict === 'compile_error'
                    ? 'Ошибки компиляции (stderr)'
                    : 'Ошибки выполнения (stderr)'}
                </div>
                <pre className="whitespace-pre-wrap break-words rounded-lg border border-rose-500/25 bg-rose-950/20 p-3 text-rose-200 leading-5">
                  {execution.stderr}
                </pre>
              </div>
            )}

            {/* При несовпадении — наглядное сравнение Фактический vs Ожидаемый */}
            {execution.verdict === 'mismatch' &&
            execution.expectedOutput !== undefined ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    Ваш вывод (stdout)
                  </div>
                  <pre className="min-h-[56px] whitespace-pre-wrap break-words rounded-lg border border-amber-500/25 bg-[#0c0f15] p-3 text-slate-100 leading-5">
                    {execution.stdout ? (
                      execution.stdout
                    ) : (
                      <span className="italic text-slate-500">(пустой вывод)</span>
                    )}
                  </pre>
                </div>

                <div className="space-y-1.5">
                  <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Ожидаемый вывод
                  </div>
                  <pre className="min-h-[56px] whitespace-pre-wrap break-words rounded-lg border border-emerald-500/25 bg-[#0c0f15] p-3 text-emerald-200 leading-5">
                    {normalizeOutput(execution.expectedOutput) || (
                      <span className="italic text-slate-500">(пустой вывод)</span>
                    )}
                  </pre>
                </div>
              </div>
            ) : (
              /* Обычный вывод stdout */
              (!execution.stderr || execution.stdout) && (
                <div className="space-y-1.5">
                  <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Вывод консоли (stdout)
                  </div>
                  <pre className="min-h-[48px] whitespace-pre-wrap break-words rounded-lg border border-[#232b3a] bg-[#0c0f15] p-3 text-slate-100 leading-5">
                    {execution.stdout ? (
                      execution.stdout
                    ) : (
                      <span className="italic text-slate-500">(пустой вывод)</span>
                    )}
                  </pre>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
