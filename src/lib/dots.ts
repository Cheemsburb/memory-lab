import { randomSeed, Rng } from './rng';
import { SYMBOL_IDS, type SymbolId } from './symbols';

export type RecallMode = 'set' | 'order';

export type InterveningTask =
  | {
      kind: 'arithmetic';
      prompt: string;
      statement: string;
      answer: boolean;
      hint: string;
    }
  | {
      kind: 'symbols';
      prompt: string;
      left: SymbolId;
      right: SymbolId;
      answer: boolean;
      hint: string;
    }
  | {
      kind: 'sequence';
      prompt: string;
      values: number[];
      answer: boolean;
      hint: string;
    };

export interface DotTrial {
  id: string;
  round: number;
  trial: number;
  cols: number;
  rows: number;
  dots: number[];
  tasks: InterveningTask[];
  recallMode: RecallMode;
}

export interface DotRoundConfig {
  cols: number;
  rows: number;
  recallMode: RecallMode;
  minDots: number;
  maxDots: number;
}

export function dotRoundConfig(round: number): DotRoundConfig {
  if (round <= 1) {
    return { cols: 3, rows: 3, recallMode: 'set', minDots: 2, maxDots: 3 };
  }
  if (round === 2) {
    return { cols: 4, rows: 4, recallMode: 'order', minDots: 3, maxDots: 4 };
  }
  return { cols: 4, rows: 4, recallMode: 'order', minDots: 4, maxDots: 5 };
}

function arithmeticTask(rng: Rng): InterveningTask {
  const operator = rng.pick(['+', '-', '×'] as const);
  let left = rng.int(2, 9);
  let right = rng.int(2, 9);
  if (operator === '-' && right > left) [left, right] = [right, left];
  const actual =
    operator === '+' ? left + right : operator === '-' ? left - right : left * right;
  const truthful = rng.chance(0.5);
  const delta = rng.int(1, 3) * (rng.chance(0.5) ? 1 : -1);
  const shown = truthful ? actual : Math.max(0, actual + delta);
  return {
    kind: 'arithmetic',
    prompt: 'Is this equation correct?',
    statement: `${left} ${operator} ${right} = ${shown}`,
    answer: shown === actual,
    hint: `${left} ${operator} ${right} evaluates to ${actual}`,
  };
}

function symbolTask(rng: Rng): InterveningTask {
  const left = rng.pick(SYMBOL_IDS);
  const same = rng.chance(0.5);
  let right: SymbolId = left;
  if (!same) {
    const alternatives = SYMBOL_IDS.filter((symbol) => symbol !== left);
    right = rng.pick(alternatives);
  }
  return {
    kind: 'symbols',
    prompt: 'Are these two shapes the same?',
    left,
    right,
    answer: same,
    hint: same ? 'They match exactly.' : 'The shapes are different.',
  };
}

function sequenceTask(rng: Rng): InterveningTask {
  const values = rng.shuffle([rng.int(1, 4), rng.int(5, 7), rng.int(8, 10)]);
  const increasing = values.every((value, index) => index === 0 || values[index - 1] < value);
  const ordered = rng.chance(0.5);
  if (ordered && !increasing) values.sort((a, b) => a - b);
  const isIncreasing = values.every((value, index) => index === 0 || values[index - 1] < value);
  return {
    kind: 'sequence',
    prompt: 'Are these numbers in increasing order?',
    values,
    answer: isIncreasing,
    hint: isIncreasing ? 'Each number is larger than the last.' : 'The order is not strictly increasing.',
  };
}

export function generateInterveningTask(rng: Rng): InterveningTask {
  const roll = rng.int(0, 2);
  if (roll === 0) return arithmeticTask(rng);
  if (roll === 1) return symbolTask(rng);
  return sequenceTask(rng);
}

export interface DotTrialParams {
  round: number;
  trial: number;
  seed?: number;
  cols: number;
  rows: number;
  minDots: number;
  maxDots: number;
  recallMode: RecallMode;
}

export function generateDotTrial(params: DotTrialParams): DotTrial {
  const { round, trial, cols, rows, minDots, maxDots, recallMode } = params;
  const seed = params.seed ?? randomSeed();
  const rng = new Rng(seed);
  const dotCount = rng.int(minDots, maxDots);
  const holeCount = cols * rows;
  const dots = rng.shuffle(Array.from({ length: holeCount }, (_, index) => index)).slice(0, dotCount);
  const tasks = Array.from({ length: dotCount }, () => generateInterveningTask(rng));

  return {
    id: `dot-${seed}-${round}-${trial}`,
    round,
    trial,
    cols,
    rows,
    dots,
    tasks,
    recallMode,
  };
}

export function gradeRecall(
  trial: DotTrial,
  selection: readonly number[],
): { correct: boolean; expected: string } {
  const expected = trial.recallMode === 'order' ? [...trial.dots] : [...trial.dots].sort((a, b) => a - b);
  const given =
    trial.recallMode === 'order' ? [...selection] : [...selection].sort((a, b) => a - b);
  const correct =
    given.length === expected.length && given.every((value, index) => value === expected[index]);
  return { correct, expected: expected.map((hole) => hole + 1).join(' → ') };
}
