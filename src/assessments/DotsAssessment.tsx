import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  dotRoundConfig,
  generateDotTrial,
  gradeRecall,
  type DotTrial,
  type InterveningTask,
} from '../lib/dots';
import { useCountdown } from '../hooks/useCountdown';
import { ProgressHeader } from '../components/ProgressHeader';
import { Modal } from '../components/Modal';
import { SymbolIcon } from '../components/SymbolIcon';
import type { AssessmentProps } from './types';

const DOT_VISIBLE_MS = 850;
const DOT_GAP_MS = 220;
const TASK_FEEDBACK_MS = 420;
const RECALL_FEEDBACK_MS = 1200;

type Phase = 'dot' | 'gap' | 'task' | 'recall' | 'feedback';

interface TrialState {
  round: number;
  trialNumber: number;
  trial: DotTrial;
  step: number;
  phase: Phase;
  selection: number[];
  taskStartedAt: number;
  taskResult: boolean | null;
  recallResult: { correct: boolean; expected: string } | null;
  trialStartedAt: number;
}

function buildTrial(round: number, trialNumber: number, seed: number): TrialState {
  const config = dotRoundConfig(round);
  const trial = generateDotTrial({ round, trial: trialNumber, seed: seed + round * 104729 + trialNumber * 1297, ...config });
  return {
    round,
    trialNumber,
    trial,
    step: 0,
    phase: 'dot',
    selection: [],
    taskStartedAt: Date.now(),
    taskResult: null,
    recallResult: null,
    trialStartedAt: Date.now(),
  };
}

export function DotsAssessment({ plan, seed, onAttempt, onComplete, onExit, liveScore }: AssessmentProps) {
  const totalRounds = plan.rounds ?? 3;
  const [state, setState] = useState<TrialState>(() => buildTrial(1, 1, seed));
  const [exitOpen, setExitOpen] = useState(false);
  const doneRef = useRef(false);

  const config = useMemo(() => dotRoundConfig(state.round), [state.round]);
  const countdownRef = useRef<{ reset: (ms?: number) => void } | null>(null);

  const finishRound = useCallback(
    (reason: 'time' | 'levels') => {
      if (doneRef.current) return;
      if (state.round >= totalRounds) {
        doneRef.current = true;
        onComplete(reason);
        return;
      }
      setState(buildTrial(state.round + 1, 1, seed));
      countdownRef.current?.reset(plan.durationMs);
    },
    [state.round, totalRounds, onComplete, seed, plan.durationMs],
  );

  const countdown = useCountdown(plan.durationMs, true, () => finishRound('time'));
  countdownRef.current = countdown;

  const endOfTrial = useCallback(() => {
    if (state.trialNumber >= plan.levelsPlanned) {
      finishRound('levels');
      return;
    }
    setState((current) => buildTrial(current.round, current.trialNumber + 1, seed));
  }, [state.trialNumber, plan.levelsPlanned, finishRound, seed]);

  const advanceAfterTask = useCallback(() => {
    setState((current) => {
      const isLastStep = current.step >= current.trial.dots.length - 1;
      if (isLastStep) {
        return {
          ...current,
          phase: 'recall',
          selection: [],
          recallResult: null,
          taskResult: null,
          trialStartedAt: Date.now(),
        };
      }
      return { ...current, step: current.step + 1, phase: 'dot', taskResult: null };
    });
  }, []);

  // One timer per timed phase — never two competing timers, so state never stalls.
  useEffect(() => {
    let handle: number | null = null;
    if (state.phase === 'dot') {
      handle = window.setTimeout(
        () => setState((current) => ({ ...current, phase: 'gap' })),
        DOT_VISIBLE_MS,
      );
    } else if (state.phase === 'gap') {
      handle = window.setTimeout(
        () =>
          setState((current) => ({
            ...current,
            phase: 'task',
            taskStartedAt: Date.now(),
            taskResult: null,
          })),
        DOT_GAP_MS,
      );
    } else if (state.phase === 'task' && state.taskResult !== null) {
      handle = window.setTimeout(advanceAfterTask, TASK_FEEDBACK_MS);
    } else if (state.phase === 'feedback') {
      handle = window.setTimeout(endOfTrial, RECALL_FEEDBACK_MS);
    }
    return () => {
      if (handle !== null) window.clearTimeout(handle);
    };
  }, [state.phase, state.step, state.taskResult, state.trialNumber, advanceAfterTask, endOfTrial]);

  const answerTask = (answer: boolean) => {
    if (state.phase !== 'task' || state.taskResult !== null) return;
    const task = state.trial.tasks[state.step];
    const correct = answer === task.answer;
    onAttempt({
      assessment: 'dots',
      kind: 'attention',
      round: state.round,
      level: state.trialNumber,
      correct,
      responseMs: Date.now() - state.taskStartedAt,
    });
    setState((current) => ({ ...current, taskResult: correct }));
  };

  const toggleHole = (hole: number) => {
    if (state.phase !== 'recall') return;
    setState((current) => {
      if (current.phase !== 'recall') return current;
      if (current.selection.includes(hole)) {
        return { ...current, selection: current.selection.filter((value) => value !== hole) };
      }
      if (current.selection.length >= current.trial.dots.length) return current;
      return { ...current, selection: [...current.selection, hole] };
    });
  };

  const lockRecall = () => {
    if (state.phase !== 'recall') return;
    const grade = gradeRecall(state.trial, state.selection);
    onAttempt({
      assessment: 'dots',
      kind: 'primary',
      round: state.round,
      level: state.trialNumber,
      correct: grade.correct,
      responseMs: Date.now() - state.trialStartedAt,
      given: state.selection.map((hole) => hole + 1).join(' '),
      expected: grade.expected,
    });
    setState((current) => ({ ...current, phase: 'feedback', recallResult: grade }));
  };

  const task = state.trial.tasks[state.step] ?? state.trial.tasks[0];
  const activeDot = state.phase === 'dot' ? state.trial.dots[state.step] : null;
  const holeCount = state.trial.cols * state.trial.rows;
  const gridClass = state.trial.cols === 3 ? 'grid-cols-3' : 'grid-cols-4';
  const inRecall = state.phase === 'recall' || state.phase === 'feedback';

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <ProgressHeader
        title="Dot Recall"
        subtitle="Watch each dot, answer the check, then recall where the dots were."
        levelLabel={`Round ${state.round} of ${totalRounds} · Trial ${state.trialNumber}`}
        progressLabel={`${config.recallMode === 'order' ? 'In order' : 'As a set'}`}
        remainingMs={countdown.remainingMs}
        totalMs={plan.durationMs}
        answered={liveScore.answered}
        correct={liveScore.correct}
        attention={liveScore.attention}
        onExit={() => setExitOpen(true)}
      />

      <div className="card mt-4 p-4 sm:p-6">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>
            {state.trial.dots.length} dots · {state.trial.cols}×{state.trial.rows} grid
          </span>
          <span>
            {inRecall
              ? 'Recall phase'
              : `Dot ${Math.min(state.step + 1, state.trial.dots.length)} of ${state.trial.dots.length}`}
          </span>
        </div>

        <div className={`mx-auto mt-3 grid ${gridClass} gap-2 sm:gap-3`} style={{ maxWidth: 340 }}>
          {Array.from({ length: holeCount }, (_, hole) => {
            const isActiveDot = activeDot === hole;
            const selectedIndex = state.selection.indexOf(hole);
            const revealed = state.phase === 'feedback';
            const isTarget = revealed && state.trial.dots.includes(hole);
            return (
              <button
                key={hole}
                type="button"
                disabled={state.phase !== 'recall'}
                onClick={() => toggleHole(hole)}
                aria-label={`Hole ${hole + 1}${selectedIndex >= 0 ? `, selected ${selectedIndex + 1}` : ''}`}
                aria-pressed={selectedIndex >= 0}
                className={`relative aspect-square rounded-full border-2 transition ${
                  isActiveDot
                    ? 'border-indigo-500 bg-indigo-500 shadow-lg shadow-indigo-500/30'
                    : selectedIndex >= 0
                      ? 'border-indigo-400 bg-indigo-100'
                      : isTarget
                        ? 'border-emerald-400 bg-emerald-100'
                        : 'border-slate-300 bg-white'
                } ${state.phase === 'recall' ? 'hover:border-indigo-400 hover:bg-indigo-50' : ''}`}
              >
                {isActiveDot ? (
                  <span className="animate-dot-in absolute inset-2 rounded-full bg-white/90" />
                ) : null}
                {selectedIndex >= 0 && state.phase !== 'feedback' ? (
                  <span className="tabular absolute inset-0 grid place-items-center text-sm font-bold text-indigo-600">
                    {selectedIndex + 1}
                  </span>
                ) : null}
                {isTarget && state.phase === 'feedback' ? (
                  <span className="absolute inset-0 grid place-items-center text-xs font-bold text-emerald-600">
                    {state.trial.dots.indexOf(hole) + 1}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <TaskPanel
            phase={state.phase}
            task={task}
            taskResult={state.taskResult}
            recallMode={state.trial.recallMode}
            dotCount={state.trial.dots.length}
            recallResult={state.recallResult}
            onAnswer={answerTask}
          />
        </div>

        {inRecall ? (
          <div className="mt-4 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">
                Selected {state.selection.length}/{state.trial.dots.length}
              </span>
              <button
                type="button"
                onClick={() => setState((current) => ({ ...current, selection: [] }))}
                disabled={state.phase !== 'recall' || state.selection.length === 0}
                className="btn-ghost px-2 py-1 text-xs"
              >
                Clear
              </button>
            </div>
            <button
              type="button"
              onClick={lockRecall}
              disabled={state.phase !== 'recall' || state.selection.length !== state.trial.dots.length}
              className="btn-primary px-6 py-3"
            >
              Lock recall
            </button>
          </div>
        ) : (
          <p className="mt-4 text-center text-xs text-slate-400">
            Keep watching — the recall prompt comes after the last check.
          </p>
        )}
      </div>

      <Modal
        open={exitOpen}
        title="End this session?"
        tone="warn"
        onClose={() => setExitOpen(false)}
        actions={
          <button
            type="button"
            className="btn bg-rose-600 text-white hover:bg-rose-700"
            onClick={() => {
              setExitOpen(false);
              onExit();
            }}
          >
            End session
          </button>
        }
      >
        Your progress and score will be discarded. This cannot be undone.
      </Modal>
    </div>
  );
}

function TaskPanel({
  phase,
  task,
  taskResult,
  recallMode,
  dotCount,
  recallResult,
  onAnswer,
}: {
  phase: Phase;
  task: InterveningTask;
  taskResult: boolean | null;
  recallMode: 'set' | 'order';
  dotCount: number;
  recallResult: { correct: boolean; expected: string } | null;
  onAnswer: (answer: boolean) => void;
}) {
  if (phase === 'recall') {
    return (
      <div className="text-center">
        <p className="text-sm font-semibold text-slate-800">
          Recall the {dotCount} dots {recallMode === 'order' ? 'in the order they appeared' : '(any order)'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {recallMode === 'order'
            ? 'Tap holes in sequence — the number badge shows your order.'
            : 'Tap every hole a dot appeared in, then lock when the count matches.'}
        </p>
      </div>
    );
  }

  if (phase === 'feedback') {
    return (
      <div className="text-center">
        <p className={`text-sm font-semibold ${recallResult?.correct ? 'text-emerald-600' : 'text-rose-600'}`}>
          {recallResult?.correct ? 'Recall correct' : 'Recall incorrect'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Correct holes: <span className="tabular font-semibold text-slate-700">{recallResult?.expected}</span>
        </p>
        <p className="mt-1 text-[11px] text-slate-400">Loading the next trial…</p>
      </div>
    );
  }

  if (phase === 'dot' || phase === 'gap') {
    return (
      <div className="flex items-center justify-center gap-2 py-2 text-sm font-medium text-slate-500">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-indigo-500" />
        </span>
        Memorise the dot position…
      </div>
    );
  }

  return (
    <div>
      <p className="text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
        Attention check
      </p>
      <TaskBody task={task} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onAnswer(true)}
          disabled={taskResult !== null}
          className={`btn border text-sm ${
            taskResult === true
              ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50'
          }`}
        >
          True
        </button>
        <button
          type="button"
          onClick={() => onAnswer(false)}
          disabled={taskResult !== null}
          className={`btn border text-sm ${
            taskResult === false
              ? 'border-rose-400 bg-rose-50 text-rose-700'
              : 'border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50'
          }`}
        >
          False
        </button>
      </div>
      {taskResult !== null ? (
        <p className={`mt-2 text-center text-[11px] font-semibold ${taskResult ? 'text-emerald-600' : 'text-rose-600'}`}>
          {taskResult ? 'Correct' : 'Incorrect'}
        </p>
      ) : null}
    </div>
  );
}

function TaskBody({ task }: { task: InterveningTask }) {
  if (task.kind === 'arithmetic') {
    return (
      <div className="mt-2 text-center">
        <p className="text-sm text-slate-500">{task.prompt}</p>
        <p className="tabular mt-1 text-2xl font-bold text-slate-900">{task.statement}</p>
      </div>
    );
  }
  if (task.kind === 'symbols') {
    return (
      <div className="mt-2">
        <p className="text-center text-sm text-slate-500">{task.prompt}</p>
        <div className="mt-2 flex items-center justify-center gap-4 text-slate-800">
          <span className="grid h-12 w-12 place-items-center rounded-xl border border-slate-200 bg-white">
            <SymbolIcon symbol={task.left} size={22} />
          </span>
          <span className="text-xs font-semibold text-slate-400">vs</span>
          <span className="grid h-12 w-12 place-items-center rounded-xl border border-slate-200 bg-white">
            <SymbolIcon symbol={task.right} size={22} />
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="mt-2 text-center">
      <p className="text-sm text-slate-500">{task.prompt}</p>
      <div className="mt-2 flex items-center justify-center gap-2">
        {task.values.map((value, index) => (
          <span
            key={index}
            className="tabular grid h-10 w-10 place-items-center rounded-lg border border-slate-200 bg-white text-base font-bold text-slate-800"
          >
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}
