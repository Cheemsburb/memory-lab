import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from '../state/SessionContext';
import { useBeforeUnload, useNavigationGuard } from '../hooks/useGuards';
import { randomSeed } from '../lib/rng';
import type { AttemptRecord, AssessmentId } from '../lib/session';
import { HomeScreen } from '../components/HomeScreen';
import { BriefingScreen } from '../components/BriefingScreen';
import { SummaryScreen } from '../components/SummaryScreen';
import { Modal } from '../components/Modal';
import { EquationAssessment } from '../assessments/EquationAssessment';
import { TubeAssessment } from '../assessments/TubeAssessment';
import { DotsAssessment } from '../assessments/DotsAssessment';
import type { AssessmentProps } from '../assessments/types';

const ASSESSMENT_COMPONENTS: Record<AssessmentId, (props: AssessmentProps) => JSX.Element> = {
  equation: EquationAssessment,
  tubes: TubeAssessment,
  dots: DotsAssessment,
};

export function App() {
  const { state, record, finish, abort } = useSession();
  const [assessmentIndex, setAssessmentIndex] = useState(0);
  const [seed, setSeed] = useState(() => randomSeed());
  const [interstitial, setInterstitial] = useState<null | 'between'>(null);
  const [navWarningOpen, setNavWarningOpen] = useState(false);

  const plan = state.plan;
  const activeAssessment = plan?.assessmentPlans[assessmentIndex];

  useBeforeUnload({ active: state.phase === 'active' });
  const handleNavAttempt = useCallback(() => setNavWarningOpen(true), []);
  useNavigationGuard(state.phase === 'active', handleNavAttempt);

  useEffect(() => {
    if (state.phase === 'active') {
      setAssessmentIndex(0);
      setSeed(randomSeed());
      setInterstitial(null);
    }
  }, [state.phase]);

  const liveScore = useMemo(() => {
    const primary = state.records.filter((item) => (item.kind ?? 'primary') === 'primary');
    return {
      answered: primary.length,
      correct: primary.filter((item) => item.correct).length,
      attention: state.records.length - primary.length,
    };
  }, [state.records]);

  const handleAttempt = useCallback((attempt: AttemptRecord) => record(attempt), [record]);

  const handleComplete = useCallback(() => {
    if (!plan) return;
    if (assessmentIndex < plan.assessmentPlans.length - 1) {
      setInterstitial('between');
      return;
    }
    finish();
  }, [plan, assessmentIndex, finish]);

  const startNextAssessment = () => {
    setInterstitial(null);
    setAssessmentIndex((index) => index + 1);
    setSeed(randomSeed());
  };

  if (state.phase === 'home') {
    return <HomeScreen />;
  }

  if (state.phase === 'briefing' && plan) {
    return <BriefingScreen plan={plan} />;
  }

  if (state.phase === 'summary' && state.summary) {
    return <SummaryScreen summary={state.summary} />;
  }

  if (state.phase === 'active' && plan && activeAssessment) {
    const Component = ASSESSMENT_COMPONENTS[activeAssessment.id];

    return (
      <>
        {interstitial === 'between' ? (
          <BetweenAssessmentScreen
            onContinue={startNextAssessment}
            completedIndex={assessmentIndex}
            plan={plan}
            onFinish={finish}
          />
        ) : (
          <Component
            key={`${activeAssessment.id}-${seed}`}
            plan={activeAssessment}
            seed={seed}
            onAttempt={handleAttempt}
            onComplete={handleComplete}
            onExit={abort}
            liveScore={liveScore}
          />
        )}

        <Modal
          open={navWarningOpen}
          title="Use the in-app controls"
          tone="warn"
          dismissLabel="Got it"
          onClose={() => setNavWarningOpen(false)}
        >
          Browser Back, Forward and Refresh are disabled during an active session. Answers already
          locked cannot be revisited — keep using the buttons inside the page.
        </Modal>
      </>
    );
  }

  return <HomeScreen />;
}

function BetweenAssessmentScreen({
  plan,
  completedIndex,
  onContinue,
  onFinish,
}: {
  plan: NonNullable<ReturnType<typeof useSession>['state']['plan']>;
  completedIndex: number;
  onContinue: () => void;
  onFinish: () => void;
}) {
  const completed = plan.assessmentPlans[completedIndex];
  const next = plan.assessmentPlans[completedIndex + 1];
  const isLast = completedIndex >= plan.assessmentPlans.length - 1;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl items-center px-4 py-10">
      <div className="card animate-pop-in w-full p-6 sm:p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Section complete
        </div>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
          {isLast ? 'All sections finished' : 'Nice work — take a breath'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          You completed the timed portion of{' '}
          <strong className="font-semibold text-slate-900">{titleFor(completed.id)}</strong>.
          {next ? (
            <>
              {' '}
              Next up is <strong className="font-semibold text-slate-900">{titleFor(next.id)}</strong>{' '}
              — the clock restarts for that section.
            </>
          ) : null}
        </p>

        <div className="mt-5 flex gap-2">
          {plan.assessmentPlans.map((assessment, index) => (
            <div
              key={assessment.id}
              className={`h-1.5 flex-1 rounded-full ${
                index <= completedIndex ? 'bg-indigo-500' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onFinish} className="btn-secondary">
            End &amp; see summary
          </button>
          {next ? (
            <button type="button" onClick={onContinue} className="btn-primary px-6 py-3">
              Start {titleFor(next.id)}
            </button>
          ) : (
            <button type="button" onClick={onFinish} className="btn-primary px-6 py-3">
              View summary
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function titleFor(id: AssessmentId): string {
  if (id === 'equation') return 'Equation Gaps';
  if (id === 'tubes') return 'Tube Branches';
  return 'Dot Recall';
}
