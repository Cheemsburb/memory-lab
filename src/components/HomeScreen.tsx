import { useState } from 'react';
import { buildPlan, planTotalDuration, type SessionMode } from '../lib/session';
import { formatPlanLength } from '../lib/format';
import { useSession } from '../state/SessionContext';
import { ASSESSMENT_BRIEFS } from './assessmentMeta';

const MODES: SessionMode[] = ['full', 'equation', 'tubes', 'dots'];

export function HomeScreen() {
  const { choose } = useSession();
  const [quick, setQuick] = useState(false);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">
      <header className="animate-fade-in">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
          Practice simulator
        </div>
        <h1 className="mt-3 max-w-2xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Reasoning &amp; working-memory practice lab
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
          Train the three assessment formats used in P&amp;G&rsquo;s interactive reasoning guide:
          equation gap-filling, tube-branch sequencing and interleaved dot recall. Every attempt is
          timed, locked on submit, and scored at the end.
        </p>
      </header>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="card animate-pop-in p-5 sm:p-6" aria-labelledby="modes-heading">
          <h2 id="modes-heading" className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Choose a session
          </h2>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 p-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">Quick practice timers</p>
              <p className="text-xs text-slate-500">
                Short rounds for testing — applies to whichever session you pick below.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={quick}
              onClick={() => setQuick((value) => !value)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                quick ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  quick ? 'left-[1.375rem]' : 'left-0.5'
                }`}
              />
              <span className="sr-only">Toggle quick practice timers</span>
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {MODES.map((mode) => {
              const meta = ASSESSMENT_BRIEFS[mode];
              const isFull = mode === 'full';
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => choose(mode, quick)}
                  className={`group relative flex flex-col rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-soft ${
                    isFull
                      ? 'border-indigo-200 bg-gradient-to-br from-indigo-50 to-white'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">{meta.title}</span>
                    <span className="text-xs font-semibold text-slate-400">
                      {formatPlanLength(planTotalDuration(buildPlan(mode, quick)))}
                    </span>
                  </div>
                  <span className="mt-1 text-sm leading-snug text-slate-500">{meta.tagline}</span>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                    Start
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="transition group-hover:translate-x-0.5">
                      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  {isFull ? (
                    <span className="absolute -top-2 right-3 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      Mock
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            <span className="chip bg-white text-slate-600">How it runs</span>
            <span>
              Answers lock on submit and you always move forward. A full mock is about 24 minutes;
              quick timers trim it to a few minutes.
            </span>
          </div>
        </section>

        <aside className="card animate-pop-in p-5 sm:p-6" aria-labelledby="rules-heading">
          <h2 id="rules-heading" className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Session rules
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-600">
            <Rule title="One-way progression">
              Once you submit a level it locks. You advance forward and never return to an earlier
              question.
            </Rule>
            <Rule title="In-app navigation only">
              Don&rsquo;t use browser Back, Forward or Refresh mid-session. Use the in-app buttons.
            </Rule>
            <Rule title="Timed rounds">
              Each assessment shows a countdown clock and a timer bar. Running out moves you on.
            </Rule>
            <Rule title="Scored at the end">
              You&rsquo;ll see accuracy, levels completed, average response time and a per-assessment
              breakdown.
            </Rule>
          </ul>
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
            <strong className="font-semibold">Independent practice.</strong> This is an unofficial
            simulator for practice. It is not affiliated with, endorsed by, or a substitute for any
            employer&rsquo;s real assessment.
          </div>
        </aside>
      </div>
    </div>
  );
}

function Rule({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-indigo-100 text-indigo-600">
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
          <path d="M5 12l4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span>
        <strong className="font-semibold text-slate-900">{title}.</strong> {children}
      </span>
    </li>
  );
}
