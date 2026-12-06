import { describe, expect, it } from 'vitest';
import {
  applyPermutation,
  applyStages,
  generateTubePuzzle,
  isPermutationOfFour,
  TOP_ORDER,
} from './tubes';

describe('permutation helpers', () => {
  it('maps bottom positions to top-row indices', () => {
    expect(applyPermutation(TOP_ORDER, [3, 2, 4, 1])).toEqual([3, 2, 4, 1]);
    expect(applyPermutation([3, 2, 4, 1], [3, 2, 4, 1])).toEqual([4, 2, 1, 3]);
  });

  it('composes stages in order', () => {
    const first = [2, 1, 4, 3];
    const second = [1, 2, 3, 4];
    expect(applyStages(TOP_ORDER, [first, second])).toEqual([2, 1, 4, 3]);
  });

  it('validates a four-element permutation', () => {
    expect(isPermutationOfFour([4, 1, 3, 2])).toBe(true);
    expect(isPermutationOfFour([4, 1, 3, 3])).toBe(false);
    expect(isPermutationOfFour([1, 2, 3])).toBe(false);
  });
});

describe('generateTubePuzzle', () => {
  it.each([1, 3, 4, 7, 12])('builds a valid puzzle for level %i', (level) => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const puzzle = generateTubePuzzle(level, seed);
      expect(puzzle.top).toEqual(TOP_ORDER);
      expect(puzzle.bottom).not.toEqual(TOP_ORDER);
      expect(puzzle.options).toHaveLength(3);
      expect(puzzle.stageCount).toBe(level >= 4 ? 2 : 1);

      const correct = puzzle.options.filter((option) => option.correct);
      expect(correct).toHaveLength(1);
      expect(correct[0].id).toBe(puzzle.correctOptionId);
      expect(applyStages(puzzle.top, correct[0].stages)).toEqual(puzzle.bottom);

      // Every option is a genuine permutation and only one yields the bottom row.
      const results = puzzle.options.map((option) => {
        expect(option.stages).toHaveLength(puzzle.stageCount);
        option.stages.forEach((stage) => expect(isPermutationOfFour(stage)).toBe(true));
        expect(applyStages(puzzle.top, option.stages)).toEqual(option.result);
        return option.result.join('-');
      });
      expect(new Set(results).size).toBe(3);
      results.forEach((result, index) => {
        if (puzzle.options[index].correct) return;
        expect(result).not.toBe(puzzle.bottom.join('-'));
      });
    }
  });

  it('is deterministic for a given seed', () => {
    expect(generateTubePuzzle(5, 777)).toEqual(generateTubePuzzle(5, 777));
  });
});
