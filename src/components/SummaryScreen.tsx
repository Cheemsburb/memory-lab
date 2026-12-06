import { formatMillis, formatPercent } from '../lib/format';
import { assessmentTitle, type AssessmentStat, type SessionSummary } from '../lib/session';
import { useSession } from '../state/SessionContext';

export function SummaryScreen({ summary }: { summary: SessionSummary }) {
  const { restart } = useSession();
  const minutes = Math.max(1, Math.round(summary.elapsedMs / 60_000));

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-12">
      <div className="animate-fade-in">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
          Session complete
        </div>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Your practice summary
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {summary.quick ? 'Quick practice' : 'Full mock session'} · {minutes} min elapsed
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Accuracy" value={formatPercent(summary.accuracy)} accent />
        <Stat label="Levels completed" value={String(summary.levelsCompleted)} />
        <Stat label="Avg response" value={formatMillis(summary.avgResponseMs)} />
        <Stat label="Correct" value={`${summary.correct}/${summary.attempts}`} />
      </div>

      <div className="mt-6 space-y-3">
        {summary.perAssessment.map((stat) => (
          <AssessmentRow key={stat.id} stat={stat} />
        ))}
      </div>

      <div className="card mt-6 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          How to read this
        </h2>
        <div className="mt-3 grid gap-3 text-sm leading-relaxed text-slate-600 sm:grid-cols-3">
          <p>
            <strong className="font-semibold text-slate-900">Accuracy</strong> is correct answers
            divided by attempted levels or rounds — speed only matters once answers are right.
          </p>
          <p>
            <strong className="font-semibold text-slate-900">Avg response</strong> is the mean time
            between a level appearing and your locked answer.
          </p>
          <p>
            <strong className="font-semibold text-slate-900">Attention checks</strong> inside the
            dot round measure interference control, not memory.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={restart} className="btn-primary px-6 py-3">
          Practice again
        </button>
        <p className="self-center text-xs text-slate-400">
          Every run generates fresh puzzles — answers are never reused.
        </p>
      </div>
    </div>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`card p-4 ${accent ? 'ring-1 ring-indigo-100' : ''}`}>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      <div className={`tabular mt-1 text-2xl font-extrabold ${accent ? 'text-indigo-600' : 'text-slate-900'}`}>
        {value}
      </div>
    </div>
  );
}

function AssessmentRow({ stat }: { stat: AssessmentStat }) {
  const pct = Math.round(stat.accuracy * 100);
  const tone =
    stat.accuracy >= 0.8 ? 'bg-emerald-500' : stat.accuracy >= 0.5 ? 'bg-amber-500' : 'bg-rose-500';

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{assessmentTitle(stat.id)}</h3>
          <span className="chip bg-slate-100 text-slate-500">{stat.levelsCompleted} completed</span>
        </div>
        <div className="tabular text-sm font-semibold text-slate-700">
          {stat.correct}/{stat.attempts} correct · {formatPercent(stat.accuracy)}
        </div>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>Avg response {formatMillis(stat.avgResponseMs)}</span>
        {stat.attentionAttempts > 0 ? (
          <span>
            Attention checks {stat.attentionCorrect}/{stat.attentionAttempts} correct
          </span>
        ) : null}
      </div>
    </div>
  );
}
