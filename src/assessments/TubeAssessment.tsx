import { useState } from 'react';
import { generateTubePuzzle, type TubePuzzle } from '../lib/tubes';
import { SYMBOL_IDS, type SymbolId } from '../lib/symbols';
import type { AttemptRecord } from '../lib/session';
import { useCountdown } from '../hooks/useCountdown';
import { ProgressHeader } from '../components/ProgressHeader';
import { Modal } from '../components/Modal';
import { SymbolToken } from '../components/SymbolIcon';
import type { AssessmentProps } from './types';

interface LevelState {
  level: number;
  selectedOptionId: string | null;
  startedAt: number;
  feedback: { correct: boolean; expected: string } | null;
}

function createLevel(level: number): LevelState {
  return { level, selectedOptionId: null, startedAt: Date.now(), feedback: null };
}

const symbolFor = (index: number): SymbolId => SYMBOL_IDS[index - 1];

export function TubeAssessment({ plan, seed, onAttempt, onComplete, onExit, liveScore }: AssessmentProps) {
  const [state, setState] = useState<LevelState>(() => createLevel(1));
  const [exitOpen, setExitOpen] = useState(false);
  const puzzle = generateTubePuzzle(state.level, seed + state.level * 6571);

  const advance = () => setState((current) => createLevel(current.level + 1));
  const countdown = useCountdown(plan.durationMs, state.feedback === null, () => onComplete('time'));

  const lock = () => {
    if (!state.selectedOptionId || state.feedback) return;
    const chosen = puzzle.options.find((option) => option.id === state.selectedOptionId);
    if (!chosen) return;
    const correctOption = puzzle.options.find((option) => option.correct)!;
    const correct = chosen.correct;
    const record: AttemptRecord = {
      assessment: 'tubes',
      level: state.level,
      correct,
      responseMs: Date.now() - state.startedAt,
      given: chosen.stages.map((stage) => stage.join(',')).join(' → '),
      expected: correctOption.stages.map((stage) => stage.join(',')).join(' → '),
    };
    onAttempt(record);
    setState((current) => ({
      ...current,
      feedback: {
        correct,
        expected: correctOption.stages.map((stage) => stage.join(', ')).join('  →  '),
      },
    }));
    window.setTimeout(advance, correct ? 700 : 2000);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <ProgressHeader
        title="Tube Branches"
        subtitle="Choose the branch that turns the top row into the bottom row."
        levelLabel={`Level ${state.level} · ${puzzle.stageCount === 1 ? 'single branch' : 'chained branch'}`}
        progressLabel={puzzle.stageCount === 1 ? '1 stage' : '2 stages'}
        remainingMs={countdown.remainingMs}
        totalMs={plan.durationMs}
        answered={liveScore.answered}
        correct={liveScore.correct}
        onExit={() => setExitOpen(true)}
      />

      <div className="card mt-4 p-4 sm:p-6">
        <TubeDiagram puzzle={puzzle} />

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Candidate branches
            </span>
            <span className="text-xs text-slate-400">Pick exactly one</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {puzzle.options.map((option, index) => {
              const selected = state.selectedOptionId === option.id;
              const reveal = state.feedback !== null;
              const tone = reveal
                ? option.correct
                  ? 'border-emerald-400 bg-emerald-50'
                  : selected
                    ? 'border-rose-300 bg-rose-50'
                    : 'border-slate-200 bg-white opacity-60'
                : selected
                  ? 'border-indigo-500 bg-indigo-50 ring-4 ring-indigo-100'
                  : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/50';
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={state.feedback !== null}
                  onClick={() => setState((current) => ({ ...current, selectedOptionId: option.id }))}
                  aria-pressed={selected}
                  className={`flex flex-col items-center gap-1 rounded-xl border-2 px-3 py-3 text-center transition ${tone}`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Branch {String.fromCharCode(65 + index)}
                  </span>
                  <span className="tabular text-lg font-bold text-slate-900">
                    {option.stages.map((stage) => stage.join(', ')).join('  →  ')}
                  </span>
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
                : `Incorrect. The right branch was ${state.feedback.expected}.`
              : state.selectedOptionId
                ? 'Branch selected. Lock in your answer to advance.'
                : 'Select a branch to continue.'}
          </p>
          <button
            type="button"
            onClick={lock}
            disabled={!state.selectedOptionId || state.feedback !== null}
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

function TubeDiagram({ puzzle }: { puzzle: TubePuzzle }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <span>Top row (input)</span>
        <span className="tabular">order 1 · 2 · 3 · 4</span>
      </div>
      <div className="mt-2 flex justify-center gap-2">
        {puzzle.top.map((index) => (
          <SymbolToken key={index} symbol={symbolFor(index)} index={index} />
        ))}
      </div>

      <div className="relative my-3 flex justify-center">
        <div className="h-8 w-px bg-slate-300" aria-hidden />
        <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 border-t border-dashed border-slate-300" aria-hidden />
        <div className="relative z-10 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-500 shadow-sm">
          branch transformation
        </div>
      </div>

      <div className="mt-2 flex justify-center gap-2">
        {puzzle.bottom.map((index, position) => (
          <SymbolToken key={`${index}-${position}`} symbol={symbolFor(index)} />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <span>Bottom row (output to match)</span>
        <span>which top-row symbols, in what order?</span>
      </div>

      <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-400">
        Each number names the top-row symbol that lands in that bottom position.
        {puzzle.stageCount === 2 ? ' Two stages chain: the first output feeds the second.' : ''}
      </p>
    </div>
  );
}
