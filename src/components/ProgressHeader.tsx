import { formatClock } from '../lib/format';
import { TimerBar } from './TimerBar';

interface ProgressHeaderProps {
  title: string;
  subtitle?: string;
  levelLabel: string;
  progressLabel?: string;
  remainingMs: number;
  totalMs: number;
  answered: number;
  correct: number;
  attention?: number;
  onExit: () => void;
}

export function ProgressHeader({
  title,
  subtitle,
  levelLabel,
  progressLabel,
  remainingMs,
  totalMs,
  answered,
  correct,
  attention,
  onExit,
}: ProgressHeaderProps) {
  const accent = remainingMs / totalMs <= 0.2 ? 'text-rose-600' : 'text-slate-900';

  return (
    <div className="card flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-base font-semibold text-slate-900">{title}</h2>
            {progressLabel ? (
              <span className="chip bg-indigo-50 text-indigo-600">{progressLabel}</span>
            ) : null}
          </div>
          {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Time
            </div>
            <div className={`tabular text-2xl font-bold leading-none ${accent}`}>
              {formatClock(remainingMs)}
            </div>
          </div>
          <div className="h-9 w-px bg-slate-200" aria-hidden />
          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Score
            </div>
            <div className="tabular text-2xl font-bold leading-none text-slate-900">
              {correct}
              <span className="text-sm font-medium text-slate-400">/{answered}</span>
            </div>
            {attention ? (
              <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                +{attention} checks
              </div>
            ) : null}
          </div>
          <button type="button" onClick={onExit} className="btn-ghost px-2.5 py-2" aria-label="Exit session">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <TimerBar remainingMs={remainingMs} totalMs={totalMs} label="Assessment time remaining" />

      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
        <span className="chip bg-slate-100 text-slate-600">{levelLabel}</span>
        <span className="tabular hidden sm:inline">Move forward only — answers cannot be revisited</span>
      </div>
    </div>
  );
}
