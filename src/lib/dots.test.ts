import { describe, expect, it } from 'vitest';
import {
  DOT_MIN_DISTANCE,
  DOT_PADDING,
  canonicalForm,
  dotRoundConfig,
  generateDotField,
  generateDotTrial,
  gradeRecall,
  isTaskCorrect,
} from './dots';
import { Rng } from './rng';

describe('dotRoundConfig', () => {
  it('maps each round to one distinct intervening task and step range', () => {
    expect(dotRoundConfig(1)).toMatchObject({ taskKind: 'mirror', minSteps: 2, maxSteps: 3 });
    expect(dotRoundConfig(2)).toMatchObject({ taskKind: 'transform' });
    expect(dotRoundConfig(3)).toMatchObject({ taskKind: 'sets' });
    for (const round of [1, 2, 3]) {
      const config = dotRoundConfig(round);
      expect(config.minSteps).toBeGreaterThanOrEqual(2);
      expect(config.maxSteps).toBeLessThanOrEqual(5);
    }
  });
});

describe('generateDotField', () => {
  it('places every dot inside the padding with a collision-free minimum distance', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const dots = generateDotField(new Rng(seed), 14);
      expect(dots).toHaveLength(14);
      dots.forEach((dot) => {
        expect(dot.x).toBeGreaterThanOrEqual(DOT_PADDING - 1e-9);
        expect(dot.x).toBeLessThanOrEqual(1 - DOT_PADDING + 1e-9);
        expect(dot.y).toBeGreaterThanOrEqual(DOT_PADDING - 1e-9);
        expect(dot.y).toBeLessThanOrEqual(1 - DOT_PADDING + 1e-9);
      });
      for (let a = 0; a < dots.length; a += 1) {
        for (let b = a + 1; b < dots.length; b += 1) {
          expect(Math.hypot(dots[a].x - dots[b].x, dots[a].y - dots[b].y)).toBeGreaterThanOrEqual(
            DOT_MIN_DISTANCE - 1e-9,
          );
        }
      }
    }
  });
});

describe('generateDotTrial', () => {
  it('alternates 2–5 dot/task steps with matching tasks and unique targets', () => {
    for (let round = 1; round <= 3; round += 1) {
      for (let seed = 1; seed <= 40; seed += 1) {
        const trial = generateDotTrial({ round, trial: 1, seed });
        expect(trial.steps).toBeGreaterThanOrEqual(2);
        expect(trial.steps).toBeLessThanOrEqual(5);
        expect(new Set(trial.targets).size).toBe(trial.targets.length);
        expect(trial.targets).toHaveLength(trial.steps);
        expect(trial.tasks).toHaveLength(trial.steps);
        trial.targets.forEach((index) => {
          expect(index).toBeGreaterThanOrEqual(0);
          expect(index).toBeLessThan(trial.dots.length);
        });
        trial.tasks.forEach((task) => {
          expect(task.kind).toBe(dotRoundConfig(round).taskKind);
          expect(isTaskCorrect(task, task.answer)).toBe(true);
        });
      }
    }
  });

  it('is deterministic for a given seed', () => {
    expect(generateDotTrial({ round: 2, trial: 3, seed: 99 })).toEqual(
      generateDotTrial({ round: 2, trial: 3, seed: 99 }),
    );
  });

  it('builds mirror tasks whose stated answer matches the actual reflection', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const trial = generateDotTrial({ round: 1, trial: 1, seed });
      trial.tasks.forEach((task) => {
        if (task.kind !== 'mirror') return;
        const expected = task.base.map(([row, column]) => {
          if (task.axis === 'vertical') return [row, task.grid - 1 - column] as const;
          if (task.axis === 'horizontal') return [task.grid - 1 - row, column] as const;
          return [column, row] as const;
        });
        const baseSet = new Set(expected.map(([r, c]) => `${r},${c}`));
        const candidateSet = new Set(task.candidate.map(([r, c]) => `${r},${c}`));
        const equal =
          baseSet.size === candidateSet.size && [...baseSet].every((key) => candidateSet.has(key));
        expect(task.answer).toBe(equal);
      });
    }
  });

  it('builds transform tasks whose answer matches actual rotation/mirror geometry', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const trial = generateDotTrial({ round: 2, trial: 1, seed });
      trial.tasks.forEach((task) => {
        if (task.kind !== 'transform') return;
        const same = canonicalForm(task.base) === canonicalForm(task.transformed);
        expect(task.answer).toBe(same ? 'rotation' : 'rotated-mirrored');
      });
    }
  });

  it('builds add/subtract tasks whose answer matches set containment', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const trial = generateDotTrial({ round: 3, trial: 1, seed });
      trial.tasks.forEach((task) => {
        if (task.kind !== 'sets') return;
        const source = new Set(task.source.map(([r, c]) => `${r},${c}`));
        const target = new Set(task.target.map(([r, c]) => `${r},${c}`));
        const onlyAdds = [...source].every((key) => target.has(key)) && target.size > source.size;
        const onlyRemoves = [...target].every((key) => source.has(key)) && target.size < source.size;
        if (task.answer === 'add') expect(onlyAdds).toBe(true);
        else if (task.answer === 'subtract') expect(onlyRemoves).toBe(true);
        else {
          expect(onlyAdds).toBe(false);
          expect(onlyRemoves).toBe(false);
        }
      });
    }
  });
});

describe('gradeRecall', () => {
  const base = {
    id: 't',
    round: 1,
    trial: 1,
    steps: 3,
    dots: [
      { id: 0, x: 0.2, y: 0.2 },
      { id: 1, x: 0.5, y: 0.5 },
      { id: 2, x: 0.8, y: 0.8 },
      { id: 3, x: 0.3, y: 0.7 },
    ],
    targets: [0, 2, 3],
    tasks: [],
  };

  it('accepts an exact set regardless of click order', () => {
    const grade = gradeRecall(base, [3, 0, 2]);
    expect(grade.correct).toBe(true);
    expect(grade.hits).toBe(3);
    expect(grade.falseAlarms).toBe(0);
  });

  it('rejects misses and false alarms', () => {
    expect(gradeRecall(base, [0, 2, 1]).correct).toBe(false);
    expect(gradeRecall(base, [0, 2, 3, 1]).correct).toBe(false);
    expect(gradeRecall(base, [0, 2]).misses).toBe(1);
  });
});
