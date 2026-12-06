import { describe, expect, it } from 'vitest';
import { dotRoundConfig, generateDotTrial, gradeRecall } from './dots';

describe('dotRoundConfig', () => {
  it('escalates grid size, dot count and recall mode by round', () => {
    expect(dotRoundConfig(1)).toEqual({ cols: 3, rows: 3, recallMode: 'set', minDots: 2, maxDots: 3 });
    expect(dotRoundConfig(2)).toEqual({ cols: 4, rows: 4, recallMode: 'order', minDots: 3, maxDots: 4 });
    expect(dotRoundConfig(3)).toEqual({ cols: 4, rows: 4, recallMode: 'order', minDots: 4, maxDots: 5 });
  });
});

describe('generateDotTrial', () => {
  it('creates unique dots and one intervening task per dot', () => {
    for (let seed = 1; seed <= 80; seed += 1) {
      const config = dotRoundConfig(3);
      const trial = generateDotTrial({
        round: 3,
        trial: 1,
        seed,
        ...config,
      });
      expect(trial.dots.length).toBeGreaterThanOrEqual(config.minDots);
      expect(trial.dots.length).toBeLessThanOrEqual(config.maxDots);
      expect(new Set(trial.dots).size).toBe(trial.dots.length);
      trial.dots.forEach((hole) => {
        expect(hole).toBeGreaterThanOrEqual(0);
        expect(hole).toBeLessThan(config.cols * config.rows);
      });
      expect(trial.tasks).toHaveLength(trial.dots.length);
      trial.tasks.forEach((task) => {
        if (task.kind === 'arithmetic') {
          expect(typeof task.answer).toBe('boolean');
          expect(task.statement).toContain('=');
        }
        if (task.kind === 'symbols') {
          expect(task.answer).toBe(task.left === task.right);
        }
        if (task.kind === 'sequence') {
          const increasing = task.values.every(
            (value, index) => index === 0 || task.values[index - 1] < value,
          );
          expect(task.answer).toBe(increasing);
        }
      });
    }
  });

  it('is deterministic for a given seed', () => {
    const config = dotRoundConfig(2);
    expect(
      generateDotTrial({ round: 2, trial: 3, seed: 99, ...config }),
    ).toEqual(generateDotTrial({ round: 2, trial: 3, seed: 99, ...config }));
  });
});

describe('gradeRecall', () => {
  const base = {
    id: 't',
    round: 1,
    trial: 1,
    cols: 3,
    rows: 3,
    tasks: [],
  };

  it('grades set-based recall regardless of selection order', () => {
    const trial = { ...base, dots: [1, 5, 8], recallMode: 'set' as const };
    expect(gradeRecall(trial, [8, 1, 5]).correct).toBe(true);
    expect(gradeRecall(trial, [1, 5]).correct).toBe(false);
    expect(gradeRecall(trial, [1, 5, 7]).correct).toBe(false);
    expect(gradeRecall(trial, [8, 1, 5]).expected).toBe('2 → 6 → 9');
  });

  it('grades ordered recall strictly', () => {
    const trial = { ...base, dots: [1, 5, 8], recallMode: 'order' as const };
    expect(gradeRecall(trial, [1, 5, 8]).correct).toBe(true);
    expect(gradeRecall(trial, [8, 5, 1]).correct).toBe(false);
  });
});
