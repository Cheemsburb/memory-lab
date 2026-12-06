import { useState } from 'react';
import { DIGITS, equationGapCount, generateEquationPuzzle, isEquationSolved } from '../lib/equation';
import type { AttemptRecord } from '../lib/session';
import { useCountdown } from '../hooks/useCountdown';
import { ProgressHeader } from '../components/ProgressHeader';
import { Modal } from '../components/Modal';
import type { AssessmentProps } from './types';

interface LevelState {
  level: number;
  values: Array<number | null>;
  selectedGap: number | null;
  startedAt: number;
  feedback: { correct: boolean; expected: string } | null;
}

function createLevel(level: number, seed: number): LevelState {
  const puzzle = generateEquationPuzzle(level, seed + level * 7919);
  return { level, values: puzzle.digits, selectedGap: 0, startedAt: Date.now(), feedback: null };
}

export function EquationAssessment({ plan, seed, onAttempt, onComplete, onExit, liveScore }: AssessmentProps) {
  const [state, setState] = useState<LevelState>(() => createLevel(1, seed));
  const [exitOpen, setExitOpen] = useState(false);
  const puzzle = generateEquationPuzzle(state.level, seed + state.level * 7919);

  const advance = () => setState((current) => createLevel(current.level + 1, seed));

  const countdown = useCountdown(plan.durationMs, state.feedback === null, () => onComplete('time'));

  const usedDigits = new Set(state.values.filter((value): value is number => value !== null));
  const complete = state.values.every((value) => value !== null);

  const placeDigit = (digit: number) => {
    if (state.feedback) return;
    setState((current) => {
      if (current.feedback) return current;
      const next = [...current.values];
      const existing = next.indexOf(digit);
      if (existing !== -1) next[existing] = null;
      const target = current.selectedGap ?? next.findIndex((value) => value === null);
      if (target === -1) return current;
      next[target] = digit;
      return { ...current, values: next, selectedGap: null };
    });
  };

  const handleGapClick = (index: number) => {
    if (state.feedback) return;
    setState((current) => {
      if (current.feedback) return current;
      if (current.values[index] === null) {
        return { ...current, selectedGap: index };
      }
      const next = [...current.values];
      next[index] = null;
      return { ...current, values: next, selectedGap: index };
    });
  };

  const lock = () => {
    if (!complete || state.feedback) return;
    const correct = isEquationSolved(puzzle, state.values);
    const record: AttemptRecord = {
      assessment: 'equation',
      level: state.level,
      correct,
      responseMs: Date.now() - state.startedAt,
      given: state.values.join(' '),
      expected: puzzle.solution.join(' '),
    };
    onAttempt(record);
    setState((current) => ({
      ...current,
      feedback: { correct, expected: `${puzzle.solution.join(' ')} = ${puzzle.target}` },
    }));
    window.setTimeout(advance, correct ? 700 : 1600);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <ProgressHeader
        title="Equation Gaps"
        subtitle="Fill every gap with a digit 1–9. Each digit may be used once."
        levelLabel={`Level ${state.level} · ${equationGapCount(state.level)} gaps`}
        progressLabel={`Target ${puzzle.target}`}
        remainingMs={countdown.remainingMs}
        totalMs={plan.durationMs}
        answered={liveScore.answered}
        correct={liveScore.correct}
        onExit={() => setExitOpen(true)}
      />

      <div className="card mt-4 p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-3 sm:gap-x-3">
          {puzzle.digits.map((_, index) => (
            <div key={index} className="flex items-center gap-x-2 sm:gap-x-3">
              <Gap
                value={state.values[index]}
                selected={state.selectedGap === index && !state.feedback}
                disabled={state.feedback !== null}
                state={
                  state.feedback === null
                    ? 'idle'
                    : state.values[index] === puzzle.solution[index]
                      ? 'correct'
                      : 'review'
                }
                onClick={() => handleGapClick(index)}
                label={`Gap ${index + 1}`}
              />
              {index < puzzle.operators.length ? (
                <span className="tabular text-2xl font-semibold text-slate-400 sm:text-3xl">
                  {puzzle.operators[index]}
                </span>
              ) : null}
            </div>
          ))}
          <span className="tabular ml-1 text-2xl font-semibold text-slate-400 sm:text-3xl">=</span>
          <span className="tabular rounded-xl bg-indigo-600 px-3 py-1.5 text-2xl font-extrabold text-white sm:px-4 sm:text-3xl">
            {puzzle.target}
          </span>
        </div>

        <div className="mt-8">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Digits 1–9</span>
            <span className="text-xs text-slate-400">{usedDigits.size}/9 used</span>
          </div>
          <div className="grid grid-cols-9 gap-1.5 sm:gap-2">
            {DIGITS.map((digit) => {
              const used = usedDigits.has(digit);
              return (
                <button
                  key={digit}
                  type="button"
                  disabled={state.feedback !== null}
                  onClick={() => placeDigit(digit)}
                  className={`tabular grid h-11 place-items-center rounded-lg border text-base font-bold transition active:scale-[0.97] sm:h-14 sm:rounded-xl sm:text-lg ${
                    used
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50'
                  }`}
                >
                  {digit}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-h-[1.25rem] text-sm text-slate-500" role="status" aria-live="polite">
            {state.feedback
              ? state.feedback.correct
                ? 'Correct — advancing…'
                : `Not quite. One valid answer: ${state.feedback.expected}`
              : complete
                ? 'All gaps filled. Lock in your answer to advance.'
                : 'Select a gap, then choose a digit.'}
          </p>
          <button
            type="button"
            onClick={lock}
            disabled={!complete || state.feedback !== null}
            className="btn-primary px-6 py-3"
          >
            Lock answer
          </button>
        </div>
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

function Gap({
  value,
  selected,
  disabled,
  state,
  onClick,
  label,
}: {
  value: number | null;
  selected: boolean;
  disabled: boolean;
  state: 'idle' | 'correct' | 'review';
  onClick: () => void;
  label: string;
}) {
  const base =
    'tabular grid h-14 w-14 place-items-center rounded-xl border-2 text-2xl font-bold transition sm:h-16 sm:w-16 sm:text-3xl';
  const tone =
    state === 'correct'
      ? 'border-emerald-400 bg-emerald-50 text-emerald-600'
      : state === 'review'
        ? 'border-amber-300 bg-amber-50 text-amber-700'
        : selected
          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-4 ring-indigo-100'
          : value !== null
            ? 'border-slate-300 bg-white text-slate-900'
            : 'border-dashed border-slate-300 bg-slate-50 text-slate-300';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={selected}
      className={`${base} ${tone} ${disabled ? 'cursor-default' : 'hover:border-indigo-400'}`}
    >
      {value ?? '_'}
    </button>
  );
}
