import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DOT_HIT,
  describeAnswer,
  dotRoundConfig,
  generateDotTrial,
  gradeRecall,
  isTaskCorrect,
  type DotTrial,
  type InterveningTask,
  type RecallGrade,
  type TaskAnswer,
} from '../lib/dots';
import { useCountdown } from '../hooks/useCountdown';
import { ProgressHeader } from '../components/ProgressHeader';
import { Modal } from '../components/Modal';
import { MirrorFigure, RoundExample, SetFigure, TransformFigure } from '../components/DotTaskFigures';
import type { AssessmentProps } from './types';

const DOT_VISIBLE_MS = 900;
const DOT_GAP_MS = 250;
const TASK_FEEDBACK_MS = 420;
const RECALL_FEEDBACK_MS = 1400;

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
  taskGiven: TaskAnswer | null;
  recallResult: RecallGrade | null;
  trialStartedAt: number;
}

function buildTrial(round: number, trialNumber: number, seed: number): TrialState {
  const trial = generateDotTrial({
    round,
    trial: trialNumber,
    seed: seed + round * 104729 + trialNumber * 1297,
  });
  return {
    round,
    trialNumber,
    trial,
    step: 0,
    phase: 'dot',
    selection: [],
    taskStartedAt: Date.now(),
    taskResult: null,
    taskGiven: null,
    recallResult: null,
    trialStartedAt: Date.now(),
  };
}

export function DotsAssessment({ plan, seed, onAttempt, onComplete, onExit, liveScore }: AssessmentProps) {
  const totalRounds = plan.rounds ?? 3;
  const [round, setRound] = useState(1);
  const [stage, setStage] = useState<'intro' | 'trial'>('intro');
  const [state, setState] = useState<TrialState>(() => buildTrial(1, 1, seed));
  const [exitOpen, setExitOpen] = useState(false);
  const doneRef = useRef(false);

  const config = useMemo(() => dotRoundConfig(round), [round]);

  const finishRound = useCallback(
    (reason: 'time' | 'levels') => {
      if (doneRef.current) return;
      if (round >= totalRounds) {
        doneRef.current = true;
        onComplete(reason);
        return;
      }
      setRound(round + 1);
      setStage('intro');
      setState(buildTrial(round + 1, 1, seed));
    },
    [round, totalRounds, onComplete, seed],
  );

  const countdown = useCountdown(plan.durationMs, stage === 'trial', () => finishRound('time'));

  const beginRound = () => {
    countdown.reset(plan.durationMs);
    setStage('trial');
  };

  const endOfTrial = useCallback(() => {
    if (state.trialNumber >= plan.levelsPlanned) {
      finishRound('levels');
      return;
    }
    setState(buildTrial(state.round, state.trialNumber + 1, seed));
  }, [state.trialNumber, state.round, plan.levelsPlanned, finishRound, seed]);

  const advanceAfterTask = useCallback(() => {
    setState((current) => {
      const isLastStep = current.step >= current.trial.steps - 1;
      if (isLastStep) {
        return {
          ...current,
          phase: 'recall',
          selection: [],
          recallResult: null,
          taskResult: null,
          taskGiven: null,
        };
      }
      return { ...current, step: current.step + 1, phase: 'dot', taskResult: null, taskGiven: null };
    });
  }, []);

  // Exactly one timer per timed phase so state can never stall behind a stale timer.
  useEffect(() => {
    if (stage !== 'trial') return undefined;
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
            taskGiven: null,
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
  }, [stage, state.phase, state.step, state.taskResult, state.trialNumber, advanceAfterTask, endOfTrial]);

  const answerTask = (answer: TaskAnswer) => {
    if (state.phase !== 'task' || state.taskResult !== null) return;
    const task = state.trial.tasks[state.step];
    const correct = isTaskCorrect(task, answer);
    onAttempt({
      assessment: 'dots',
      kind: 'attention',
      round: state.round,
      level: state.trialNumber,
      correct,
      responseMs: Date.now() - state.taskStartedAt,
      given: describeAnswer(task, answer),
      expected: describeAnswer(task, task.answer),
    });
    setState((current) => ({ ...current, taskResult: correct, taskGiven: answer }));
  };

  const toggleDot = (index: number) => {
    if (state.phase !== 'recall') return;
    setState((current) => {
      if (current.phase !== 'recall') return current;
      if (current.selection.includes(index)) {
        return { ...current, selection: current.selection.filter((value) => value !== index) };
      }
      if (current.selection.length >= current.trial.targets.length) return current;
      return { ...current, selection: [...current.selection, index] };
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
      given: grade.given,
      expected: grade.expected,
    });
    setState((current) => ({ ...current, phase: 'feedback', recallResult: grade }));
  };

  const remainingMs = stage === 'intro' ? plan.durationMs : countdown.remainingMs;

  if (stage === 'intro') {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-6">
        <ProgressHeader
          title="Dot Recall"
          subtitle="Remember the highlighted dots while you clear each round's visual checks."
          levelLabel={`Round ${round} of ${totalRounds} · Instructions`}
          progressLabel={config.title}
          remainingMs={remainingMs}
          totalMs={plan.durationMs}
          answered={liveScore.answered}
          correct={liveScore.correct}
          attention={liveScore.attention}
          onExit={() => setExitOpen(true)}
        />

        <RoundIntro
          round={round}
          totalRounds={totalRounds}
          title={config.title}
          rule={config.rule}
          onBegin={beginRound}
        />

        <ExitModal open={exitOpen} onClose={() => setExitOpen(false)} onExit={onExit} />
      </div>
    );
  }

  const task = state.trial.tasks[state.step] ?? state.trial.tasks[0];
  const activeDot = state.phase === 'dot' ? state.trial.targets[state.step] : null;
  const inRecall = state.phase === 'recall' || state.phase === 'feedback';

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6">
      <ProgressHeader
        title="Dot Recall"
        subtitle="Watch each dot, answer the check, then recall where the dots were."
        levelLabel={`Round ${round} of ${totalRounds} · Trial ${state.trialNumber} of ${plan.levelsPlanned}`}
        progressLabel={config.title}
        remainingMs={remainingMs}
        totalMs={plan.durationMs}
        answered={liveScore.answered}
        correct={liveScore.correct}
        attention={liveScore.attention}
        onExit={() => setExitOpen(true)}
      />

      <div className="card mt-4 p-4 sm:p-6">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <span>
            {state.trial.dots.length} dots on the field · {state.trial.steps} alternating steps
          </span>
          <span>
            {inRecall
              ? 'Recall phase'
              : state.phase === 'task'
                ? `Check ${state.step + 1} of ${state.trial.steps}`
                : `Dot ${Math.min(state.step + 1, state.trial.steps)} of ${state.trial.steps}`}
          </span>
        </div>

        <StepTrack steps={state.trial.steps} current={state.step} done={inRecall} />

        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          <div className="flex flex-col gap-3">
            <DotField
              trial={state.trial}
              phase={state.phase}
              activeDot={activeDot}
              selection={state.selection}
              onToggle={toggleDot}
            />
            {inRecall ? (
              <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">
                    Selected {state.selection.length}/{state.trial.targets.length}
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
                  disabled={state.phase !== 'recall' || state.selection.length !== state.trial.targets.length}
                  className="btn-primary px-6 py-3"
                >
                  Submit recall
                </button>
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <TaskPanel
              phase={state.phase}
              task={task}
              taskResult={state.taskResult}
              taskGiven={state.taskGiven}
              targetCount={state.trial.targets.length}
              recallResult={state.recallResult}
              onAnswer={answerTask}
            />
          </div>
        </div>
      </div>

      <ExitModal open={exitOpen} onClose={() => setExitOpen(false)} onExit={onExit} />
    </div>
  );
}

function StepTrack({ steps, current, done }: { steps: number; current: number; done: boolean }) {
  return (
    <div className="mt-3 flex gap-1.5" aria-label={`Step ${Math.min(current + 1, steps)} of ${steps}`}>
      {Array.from({ length: steps }, (_, index) => (
        <span
          key={index}
          className={`h-1.5 flex-1 rounded-full ${
            done || index < current ? 'bg-indigo-500' : index === current ? 'bg-indigo-300' : 'bg-slate-200'
          }`}
        />
      ))}
    </div>
  );
}

function DotField({
  trial,
  phase,
  activeDot,
  selection,
  onToggle,
}: {
  trial: DotTrial;
  phase: Phase;
  activeDot: number | null;
  selection: number[];
  onToggle: (index: number) => void;
}) {
  const targetSet = new Set(trial.targets);
  const revealed = phase === 'feedback';

  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-2xl bg-gradient-to-br from-sky-600 via-sky-700 to-indigo-800 shadow-inner ring-1 ring-inset ring-white/10"
      role="group"
      aria-label="Scattered dot field"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_120%_at_30%_10%,rgba(255,255,255,0.18),transparent_60%)]" />
      {trial.dots.map((dot, index) => {
        const isActive = activeDot === index;
        const selectedIndex = selection.indexOf(index);
        const isSelected = selectedIndex >= 0;
        const isTarget = targetSet.has(index);
        const interactive = phase === 'recall';

        let ring = '';
        let fill = 'bg-white/80';
        if (isActive) {
          ring = 'ring-4 ring-amber-300 shadow-[0_0_0_8px_rgba(252,211,77,0.25)]';
          fill = 'bg-white';
        } else if (revealed) {
          if (isSelected && isTarget) {
            ring = 'ring-4 ring-emerald-400';
            fill = 'bg-emerald-300';
          } else if (isSelected) {
            ring = 'ring-4 ring-rose-400';
            fill = 'bg-rose-300';
          } else if (isTarget) {
            ring = 'ring-4 ring-amber-300';
            fill = 'bg-amber-200';
          }
        } else if (isSelected) {
          ring = 'ring-4 ring-indigo-200';
          fill = 'bg-indigo-200';
        } else if (interactive) {
          ring = 'ring-2 ring-white/50';
          fill = 'bg-white';
        }

        return (
          <button
            key={dot.id}
            type="button"
            disabled={!interactive}
            onClick={() => onToggle(index)}
            aria-pressed={isSelected}
            aria-label={`Dot ${index + 1}${isSelected ? ', selected' : ''}`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition duration-200 ${
              interactive ? 'cursor-pointer' : 'cursor-default'
            } ${isActive ? 'z-10' : ''}`}
            style={{
              left: `${dot.x * 100}%`,
              top: `${dot.y * 100}%`,
              width: `${DOT_HIT * 100}%`,
              height: `${DOT_HIT * 100}%`,
            }}
          >
            <span
              className={`absolute inset-[28%] rounded-full transition duration-200 ${fill} ${ring} ${
                isActive ? 'scale-125' : ''
              }`}
            />
            {revealed && isSelected && isTarget ? (
              <span className="absolute inset-0 grid place-items-center text-[11px] font-bold text-emerald-900">
                ✓
              </span>
            ) : null}
            {revealed && isSelected && !isTarget ? (
              <span className="absolute inset-0 grid place-items-center text-[11px] font-bold text-rose-900">
                ✕
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function TaskPanel({
  phase,
  task,
  taskResult,
  taskGiven,
  targetCount,
  recallResult,
  onAnswer,
}: {
  phase: Phase;
  task: InterveningTask;
  taskResult: boolean | null;
  taskGiven: TaskAnswer | null;
  targetCount: number;
  recallResult: RecallGrade | null;
  onAnswer: (answer: TaskAnswer) => void;
}) {
  if (phase === 'recall') {
    return (
      <div className="text-center">
        <p className="text-sm font-semibold text-slate-800">
          Recall the {targetCount} highlighted dots
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Tap every dot that lit up this trial, then submit. Extra or missing dots count as errors.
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
          {recallResult?.hits ?? 0} of {targetCount} found
          {(recallResult?.falseAlarms ?? 0) > 0
            ? ` · ${recallResult?.falseAlarms} false ${recallResult?.falseAlarms === 1 ? 'pick' : 'picks'}`
            : ''}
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
        Memorise the highlighted dot…
      </div>
    );
  }

  return (
    <div>
      <p className="text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
        {task.kind === 'mirror'
          ? 'Mirror symmetry check'
          : task.kind === 'transform'
            ? 'Rotation or mirror check'
            : 'Add or subtract check'}
      </p>
      <TaskBody task={task} />
      <div className={`mt-3 grid gap-2 ${task.kind === 'sets' ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {optionsFor(task).map((option) => {
          const chosen = taskGiven === option.value;
          const tone = !chosen
            ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
            : taskResult
              ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
              : 'border-rose-400 bg-rose-50 text-rose-700';
          return (
            <button
              key={String(option.value)}
              type="button"
              onClick={() => onAnswer(option.value)}
              disabled={taskResult !== null}
              className={`btn border px-2 text-sm ${tone}`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {taskResult !== null ? (
        <p className={`mt-2 text-center text-[11px] font-semibold ${taskResult ? 'text-emerald-600' : 'text-rose-600'}`}>
          {taskResult ? 'Correct' : `Incorrect — ${describeAnswer(task, task.answer).toLowerCase()}`}
        </p>
      ) : null}
    </div>
  );
}

function optionsFor(task: InterveningTask): { label: string; value: TaskAnswer }[] {
  if (task.kind === 'mirror') {
    return [
      { label: 'Yes', value: true },
      { label: 'No', value: false },
    ];
  }
  if (task.kind === 'transform') {
    return [
      { label: 'Pure rotation', value: 'rotation' },
      { label: 'Rotated + mirrored', value: 'rotated-mirrored' },
    ];
  }
  return [
    { label: 'Add elements', value: 'add' },
    { label: 'Subtract elements', value: 'subtract' },
    { label: 'Neither', value: 'neither' },
  ];
}

function TaskBody({ task }: { task: InterveningTask }) {
  return (
    <div className="mt-2">
      <p className="mb-3 text-center text-sm text-slate-500">{task.prompt}</p>
      {task.kind === 'mirror' ? <MirrorFigure task={task} /> : null}
      {task.kind === 'transform' ? <TransformFigure task={task} /> : null}
      {task.kind === 'sets' ? <SetFigure task={task} /> : null}
    </div>
  );
}

function RoundIntro({
  round,
  totalRounds,
  title,
  rule,
  onBegin,
}: {
  round: number;
  totalRounds: number;
  title: string;
  rule: string;
  onBegin: () => void;
}) {
  return (
    <div className="card animate-pop-in mt-4 overflow-hidden">
      <div className="border-b border-slate-100 bg-gradient-to-br from-sky-50 via-white to-white p-5 sm:p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
          Round {round} of {totalRounds}
        </div>
        <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{rule}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {Array.from({ length: totalRounds }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 w-10 rounded-full ${
                index < round - 1 ? 'bg-sky-600' : index === round - 1 ? 'bg-sky-400' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Worked example
        </h3>
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <RoundExample round={round} />
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <IntroFact label="Dot steps" value="2–5 per trial" />
          <IntroFact label="Answers" value="lock on submit" />
          <IntroFact label="Recall" value="click the dots" />
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
          <strong className="font-semibold">One-way progression.</strong> Do not use browser Back,
          Forward or Refresh during this session — progress is held in memory and a refresh ends the
          attempt. Every answer locks the moment you submit it.
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
        <p className="text-xs text-slate-400">The round clock starts when you begin.</p>
        <button type="button" onClick={onBegin} className="btn-primary px-6 py-3">
          Begin round {round}
        </button>
      </div>
    </div>
  );
}

function IntroFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="text-sm font-semibold text-slate-800">{value}</div>
    </div>
  );
}

function ExitModal({ open, onClose, onExit }: { open: boolean; onClose: () => void; onExit: () => void }) {
  return (
    <Modal
      open={open}
      title="End this session?"
      tone="warn"
      onClose={onClose}
      actions={
        <button
          type="button"
          className="btn bg-rose-600 text-white hover:bg-rose-700"
          onClick={() => {
            onClose();
            onExit();
          }}
        >
          End session
        </button>
      }
    >
      Your progress and score will be discarded. This cannot be undone.
    </Modal>
  );
}
