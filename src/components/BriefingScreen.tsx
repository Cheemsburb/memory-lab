import { useEffect, useState } from 'react';
import { formatPlanLength } from '../lib/format';
import { planTotalDuration, type SessionPlan } from '../lib/session';
import { useSession } from '../state/SessionContext';
import { ASSESSMENT_BRIEFS } from './assessmentMeta';

export function BriefingScreen({ plan }: { plan: SessionPlan }) {
  const { begin, abort } = useSession();
  const [acknowledged, setAcknowledged] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  const briefs = plan.assessmentPlans.map((assessment) => ({
    id: assessment.id,
    brief: ASSESSMENT_BRIEFS[assessment.id],
    plan: assessment,
  }));
  const primaryBrief = plan.mode === 'full' ? ASSESSMENT_BRIEFS.full : ASSESSMENT_BRIEFS[plan.mode];

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      begin();
      return;
    }
    const timer = window.setTimeout(() => setCountdown((value) => (value === null ? null : value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, begin]);

  const total = planTotalDuration(plan);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <button type="button" onClick={abort} className="btn-ghost -ml-2 mb-4 px-2 text-xs">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Back to modes
      </button>

      <div className="card animate-pop-in overflow-hidden">
        <div className="border-b border-slate-100 bg-gradient-to-br from-indigo-50 via-white to-white p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
            {plan.quick ? 'Quick practice' : 'Guided session'}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {plan.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{primaryBrief.objective}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="chip bg-indigo-600 text-white">{formatPlanLength(total)}</span>
            {plan.assessmentPlans.map((assessment) => (
              <span key={assessment.id} className="chip bg-white text-slate-600 ring-1 ring-slate-200">
                {ASSESSMENT_BRIEFS[assessment.id].title}
                {assessment.rounds ? ` · ${assessment.rounds} rounds` : ''}
              </span>
            ))}
          </div>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-2">
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">How to play</h2>
            <ol className="mt-3 space-y-2.5">
              {primaryBrief.howToPlay.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-snug text-slate-600">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-600">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              {primaryBrief.example.caption}
            </h2>
            <div className="mt-3 space-y-2">
              {primaryBrief.example.lines.map((line) => (
                <div
                  key={line}
                  className="tabular rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700"
                >
                  {line}
                </div>
              ))}
            </div>
            {briefs.length > 1 ? (
              <div className="mt-4 space-y-2">
                {briefs.map(({ id, brief }) => (
                  <details key={id} className="group rounded-lg border border-slate-200 px-3 py-2">
                    <summary className="cursor-pointer list-none text-sm font-semibold text-slate-700">
                      <span className="mr-1.5 inline-block text-slate-400 transition group-open:rotate-90">▸</span>
                      {brief.title} mechanics
                    </summary>
                    <p className="mt-2 text-xs leading-relaxed text-slate-500">{brief.objective}</p>
                  </details>
                ))}
              </div>
            ) : null}
          </section>
        </div>

        <div className="border-t border-slate-100 bg-amber-50/70 px-6 py-4">
          <div className="flex gap-3">
            <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-600">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 9v4m0 4h.01M10.3 3.9 2.4 18a1.7 1.7 0 0 0 1.5 2.5h16.2A1.7 1.7 0 0 0 21.6 18L13.7 3.9a1.7 1.7 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-900">Stay in this tab</p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                Do not use the browser Back, Forward or Refresh buttons during the session. Progress is held
                in memory and a refresh will end the attempt. Use the in-app navigation only.
              </p>
              <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-amber-900">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-amber-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>I understand — I&rsquo;ll navigate with the in-app controls.</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse items-stretch gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-400">
            Once started, the clock runs and each submitted answer is locked.
          </p>
          <button
            type="button"
            disabled={!acknowledged || countdown !== null}
            onClick={() => setCountdown(3)}
            className="btn-primary px-6 py-3"
          >
            {countdown !== null ? (
              <>
                <span className="tabular text-lg font-bold">{countdown}</span>
                Starting…
              </>
            ) : (
              'Start session'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
