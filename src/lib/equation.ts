import { randomSeed, Rng } from './rng';

export type Operator = '+' | '-' | '×';

export const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export interface EquationPuzzle {
  id: string;
  level: number;
  seed: number;
  gapCount: number;
  /** Operand slots, null means the player must fill it. */
  digits: Array<number | null>;
  operators: Operator[];
  target: number;
  /** The assignment the puzzle was built from (one valid answer). */
  solution: number[];
}

/**
 * Evaluate an expression with standard precedence: multiplication first,
 * then addition/subtraction from left to right.
 */
export function evaluateEquation(values: readonly number[], operators: readonly Operator[]): number {
  if (values.length !== operators.length + 1) {
    throw new Error('Equation shape mismatch');
  }
  if (values.length === 0) return 0;

  let total = 0;
  let term = values[0];

  for (let i = 0; i < operators.length; i += 1) {
    const operator = operators[i];
    const next = values[i + 1];
    if (operator === '×') {
      term *= next;
    } else {
      total += term;
      term = operator === '+' ? next : -next;
    }
  }

  return total + term;
}

/** Strict left-to-right evaluation, used to reject puzzles where precedence does not matter. */
export function evaluateLeftToRight(values: readonly number[], operators: readonly Operator[]): number {
  let result = values[0] ?? 0;
  for (let i = 0; i < operators.length; i += 1) {
    const next = values[i + 1];
    if (operators[i] === '×') result *= next;
    else if (operators[i] === '+') result += next;
    else result -= next;
  }
  return result;
}

export function isEquationSolved(
  puzzle: EquationPuzzle,
  values: readonly (number | null)[],
): boolean {
  if (values.some((value) => value === null)) return false;
  return evaluateEquation(values as number[], puzzle.operators) === puzzle.target;
}

/** Count how many distinct digit assignments satisfy the puzzle. */
export function countEquationSolutions(puzzle: EquationPuzzle): number {
  let count = 0;
  const used = new Set<number>();
  const assignment: number[] = [];

  const walk = (index: number) => {
    if (index === puzzle.gapCount) {
      if (evaluateEquation(assignment, puzzle.operators) === puzzle.target) {
        count += 1;
      }
      return;
    }
    for (const digit of DIGITS) {
      if (used.has(digit)) continue;
      used.add(digit);
      assignment.push(digit);
      walk(index + 1);
      assignment.pop();
      used.delete(digit);
    }
  };

  walk(0);
  return count;
}

export function equationGapCount(level: number): number {
  if (level <= 2) return 2;
  if (level <= 5) return 3;
  if (level <= 9) return 4;
  return 5;
}

function chooseOperators(rng: Rng, gapCount: number, level: number): Operator[] {
  if (gapCount === 2) {
    const pool: Operator[] = level <= 1 ? ['+', '-'] : ['+', '-', '×'];
    return [rng.pick(pool)];
  }

  // Guarantee at least one multiplication and one additive term so that
  // order of operations genuinely changes the result.
  const operators: Operator[] = ['×', rng.chance(0.6) ? '+' : '-'];
  while (operators.length < gapCount - 1) {
    operators.push(rng.pick(['+', '-', '×'] as Operator[]));
  }
  return rng.shuffle(operators);
}

function makePuzzle(
  level: number,
  seed: number,
  digits: number[],
  operators: Operator[],
  target: number,
): EquationPuzzle {
  return {
    id: `eq-${seed}-${level}`,
    level,
    seed,
    gapCount: digits.length,
    digits: digits.map(() => null),
    operators,
    target,
    solution: [...digits],
  };
}

function fallbackPuzzle(level: number, seed: number): EquationPuzzle {
  const candidates: Array<{ digits: number[]; operators: Operator[] }> = [
    { digits: [7, 3], operators: ['×'] },
    { digits: [2, 3, 4], operators: ['+', '×'] },
    { digits: [2, 3, 4, 5], operators: ['+', '×', '-'] },
    { digits: [2, 3, 4, 5, 6], operators: ['+', '×', '-', '+'] },
  ];
  const gapCount = equationGapCount(level);
  const choice =
    candidates.find((candidate) => candidate.digits.length === gapCount) ?? candidates[1];
  const target = evaluateEquation(choice.digits, choice.operators);
  return makePuzzle(level, seed, choice.digits, choice.operators, target);
}

export function generateEquationPuzzle(level: number, seed: number = randomSeed()): EquationPuzzle {
  const safeLevel = Math.max(1, Math.floor(level));
  const gapCount = equationGapCount(safeLevel);
  const rng = new Rng(seed);

  for (let attempt = 0; attempt < 600; attempt += 1) {
    const digits = rng.shuffle(DIGITS).slice(0, gapCount);
    const operators = chooseOperators(rng, gapCount, safeLevel);
    const target = evaluateEquation(digits, operators);
    if (!Number.isInteger(target)) continue;
    if (target < 1 || target > 140) continue;
    if (gapCount >= 3 && target === evaluateLeftToRight(digits, operators)) continue;
    return makePuzzle(safeLevel, seed, digits, operators, target);
  }

  return fallbackPuzzle(safeLevel, seed);
}
