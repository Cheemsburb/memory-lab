import { randomSeed, Rng } from './rng';

export type Permutation = [number, number, number, number];

export interface TubeOption {
  id: string;
  /** One sequence for a single branch, two for a chained branch. */
  stages: Permutation[];
  /** Final arrangement of top-row indices produced by these stages. */
  result: number[];
  correct: boolean;
}

export interface TubePuzzle {
  id: string;
  level: number;
  seed: number;
  stageCount: 1 | 2;
  top: number[];
  bottom: number[];
  options: TubeOption[];
  correctOptionId: string;
}

export const TOP_ORDER = [1, 2, 3, 4];

/**
 * A branch sequence such as [3, 2, 4, 1] means: bottom position 1 receives
 * top-row symbol 3, bottom position 2 receives top-row symbol 2, and so on.
 */
export function applyPermutation(input: readonly number[], permutation: readonly number[]): number[] {
  return permutation.map((index) => input[index - 1]);
}

export function applyStages(input: readonly number[], stages: readonly (readonly number[])[]): number[] {
  return stages.reduce<number[]>((row, stage) => applyPermutation(row, stage), [...input]);
}

export function isPermutationOfFour(values: readonly number[]): boolean {
  if (values.length !== 4) return false;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.every((value, index) => value === index + 1);
}

function randomPermutation(rng: Rng): Permutation {
  return rng.shuffle(TOP_ORDER) as Permutation;
}

function resultKey(values: readonly number[]): string {
  return values.join('-');
}

export function generateTubePuzzle(level: number, seed: number = randomSeed()): TubePuzzle {
  const safeLevel = Math.max(1, Math.floor(level));
  const rng = new Rng(seed);
  const stageCount: 1 | 2 = safeLevel >= 4 ? 2 : 1;

  let correctStages: Permutation[] = [];
  do {
    correctStages = Array.from({ length: stageCount }, () => randomPermutation(rng));
  } while (resultKey(applyStages(TOP_ORDER, correctStages)) === resultKey(TOP_ORDER));

  const bottom = applyStages(TOP_ORDER, correctStages);
  const options: TubeOption[] = [
    {
      id: 'correct',
      stages: correctStages,
      result: bottom,
      correct: true,
    },
  ];

  const seenResults = new Set<string>([resultKey(bottom)]);
  let guard = 0;
  while (options.length < 3 && guard < 500) {
    guard += 1;
    const stages = Array.from({ length: stageCount }, () => randomPermutation(rng));
    const result = applyStages(TOP_ORDER, stages);
    const key = resultKey(result);
    if (seenResults.has(key)) continue;
    seenResults.add(key);
    options.push({
      id: `option-${options.length}`,
      stages,
      result,
      correct: false,
    });
  }

  // The loop is effectively guaranteed to fill three options, but keep a
  // defensive fallback so a puzzle always has a correct answer plus distractors.
  while (options.length < 3) {
    const result = rng.shuffle(TOP_ORDER);
    const key = resultKey(result);
    if (seenResults.has(key)) continue;
    seenResults.add(key);
    options.push({
      id: `option-${options.length}`,
      stages: [result as Permutation],
      result,
      correct: false,
    });
  }

  const shuffledOptions = rng.shuffle(options);
  const correctOption = shuffledOptions.find((option) => option.correct)!;

  return {
    id: `tube-${seed}-${safeLevel}`,
    level: safeLevel,
    seed,
    stageCount,
    top: [...TOP_ORDER],
    bottom,
    options: shuffledOptions,
    correctOptionId: correctOption.id,
  };
}
