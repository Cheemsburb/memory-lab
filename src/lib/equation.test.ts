import { describe, expect, it } from 'vitest';
import {
  countEquationSolutions,
  DIGITS,
  equationGapCount,
  evaluateEquation,
  evaluateLeftToRight,
  generateEquationPuzzle,
  isEquationSolved,
} from './equation';

describe('evaluateEquation', () => {
  it('applies multiplication before addition', () => {
    expect(evaluateEquation([2, 3, 4], ['+', '×'])).toBe(14);
    expect(evaluateEquation([2, 3, 4], ['×', '+'])).toBe(10);
  });

  it('applies multiplication before subtraction', () => {
    expect(evaluateEquation([9, 2, 3], ['-', '×'])).toBe(3);
    expect(evaluateEquation([9, 2, 3], ['×', '-'])).toBe(15);
  });

  it('handles mixed chains with left-to-right additive grouping', () => {
    expect(evaluateEquation([8, 2, 3, 4], ['-', '×', '+'])).toBe(6);
    expect(evaluateEquation([6, 2, 3, 4], ['+', '×', '-'])).toBe(8);
  });

  it('rejects malformed shapes', () => {
    expect(() => evaluateEquation([1, 2], ['+', '+'])).toThrow();
  });
});

describe('evaluateLeftToRight', () => {
  it('differs from precedence evaluation when relevant', () => {
    expect(evaluateLeftToRight([2, 3, 4], ['+', '×'])).toBe(20);
    expect(evaluateEquation([2, 3, 4], ['+', '×'])).toBe(14);
  });
});

describe('generateEquationPuzzle', () => {
  it.each([1, 2, 4, 6, 9, 10, 14])('builds a solvable level %i puzzle', (level) => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const puzzle = generateEquationPuzzle(level, seed);
      expect(puzzle.gapCount).toBe(equationGapCount(level));
      expect(puzzle.digits).toHaveLength(puzzle.gapCount);
      expect(puzzle.operators).toHaveLength(puzzle.gapCount - 1);
      expect(new Set(puzzle.solution).size).toBe(puzzle.solution.length);
      puzzle.solution.forEach((digit) => expect(DIGITS).toContain(digit));
      expect(evaluateEquation(puzzle.solution, puzzle.operators)).toBe(puzzle.target);
      expect(isEquationSolved(puzzle, puzzle.digits)).toBe(false);
      expect(countEquationSolutions(puzzle)).toBeGreaterThan(0);
    }
  });

  it('is deterministic for a given seed', () => {
    const a = generateEquationPuzzle(6, 1234);
    const b = generateEquationPuzzle(6, 1234);
    expect(b).toEqual(a);
    const c = generateEquationPuzzle(6, 1235);
    expect(c.solution).not.toEqual(a.solution);
  });

  it('requires order of operations to matter on multi-op levels', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const puzzle = generateEquationPuzzle(5, seed);
      expect(puzzle.target).not.toBe(evaluateLeftToRight(puzzle.solution, puzzle.operators));
    }
  });
});
