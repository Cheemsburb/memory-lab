interface TimerBarProps {
  remainingMs: number;
  totalMs: number;
  label?: string;
}

export function TimerBar({ remainingMs, totalMs, label }: TimerBarProps) {
  const ratio = totalMs <= 0 ? 0 : Math.max(0, Math.min(1, remainingMs / totalMs));
  const urgent = ratio <= 0.2;
  const warning = ratio <= 0.45;

  return (
    <div className="w-full">
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        aria-label={label ?? 'Time remaining'}
      >
        <div
          className={`h-full rounded-full transition-[width,background-color] duration-300 ease-linear ${
            urgent ? 'bg-rose-500' : warning ? 'bg-amber-500' : 'bg-indigo-500'
          }`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}
