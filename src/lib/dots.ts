import { randomSeed, Rng } from './rng';

export type Axis = 'vertical' | 'horizontal' | 'diagonal';
export type TransformAnswer = 'rotation' | 'rotated-mirrored';
export type SetAnswer = 'add' | 'subtract' | 'neither';
export type TaskAnswer = boolean | TransformAnswer | SetAnswer;

/** A cell in a square grid, stored as [row, column]. */
export type Cell = readonly [number, number];

export interface DotNode {
  id: number;
  /** Normalised position in [0, 1] from the top-left of the field. */
  x: number;
  y: number;
}

export interface MirrorTask {
  kind: 'mirror';
  axis: Axis;
  grid: number;
  base: Cell[];
  candidate: Cell[];
  answer: boolean;
  prompt: string;
}

export interface TransformTask {
  kind: 'transform';
  grid: number;
  base: Cell[];
  transformed: Cell[];
  answer: TransformAnswer;
  prompt: string;
}

export interface SetTask {
  kind: 'sets';
  grid: number;
  source: Cell[];
  target: Cell[];
  answer: SetAnswer;
  prompt: string;
}

export type InterveningTask = MirrorTask | TransformTask | SetTask;

export interface DotTrial {
  id: string;
  round: number;
  trial: number;
  /** Number of dot presentations, and therefore intervening checks. */
  steps: number;
  /** The scattered field, including non-target distractors. */
  dots: DotNode[];
  /** Indices into `dots`, in the order their presentations appear. */
  targets: number[];
  tasks: InterveningTask[];
}

export interface DotRoundConfig {
  round: number;
  taskKind: InterveningTask['kind'];
  title: string;
  rule: string;
  minSteps: number;
  maxSteps: number;
  minExtra: number;
  maxExtra: number;
}

export interface RecallGrade {
  correct: boolean;
  hits: number;
  misses: number;
  falseAlarms: number;
  given: string;
  expected: string;
}

/** Padding from the field edge, as a fraction of the field side. */
export const DOT_PADDING = 0.09;
/** Clickable diameter, deliberately larger than the visible dot. */
export const DOT_HIT = 0.12;
/** Hard lower bound on centre-to-centre distance, so hit areas never overlap. */
export const DOT_MIN_DISTANCE = 0.13;
const DOT_PREFERRED_DISTANCE = 0.16;

const MIRROR_GRID = 6;
const TRANSFORM_GRID = 6;
const SET_GRID = 5;
const DIRECTIONS: readonly Cell[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const cellKey = (cell: Cell): string => `${cell[0]},${cell[1]}`;

export function dotRoundConfig(round: number): DotRoundConfig {
  if (round <= 1) {
    return {
      round: 1,
      taskKind: 'mirror',
      title: 'Mirror symmetry',
      rule: 'Two patterns sit either side of a dashed axis. Decide whether one is the exact reflection of the other. The axis may be vertical, horizontal or diagonal.',
      minSteps: 2,
      maxSteps: 3,
      minExtra: 4,
      maxExtra: 6,
    };
  }
  if (round === 2) {
    return {
      round: 2,
      taskKind: 'transform',
      title: 'Rotation vs mirror',
      rule: 'A shape is shown with a transformed copy. Decide whether the copy was only rotated in the plane, or whether it was also flipped (mirrored).',
      minSteps: 3,
      maxSteps: 4,
      minExtra: 3,
      maxExtra: 5,
    };
  }
  return {
    round: 3,
    taskKind: 'sets',
    title: 'Add or subtract',
    rule: 'A source pattern and a target pattern are shown. Decide whether the target is built by adding elements, by removing elements, or by neither.',
    minSteps: 4,
    maxSteps: 5,
    minExtra: 3,
    maxExtra: 5,
  };
}

function allCells(grid: number): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < grid; row += 1) {
    for (let column = 0; column < grid; column += 1) {
      cells.push([row, column]);
    }
  }
  return cells;
}

export function normalizeCells(cells: readonly Cell[]): Cell[] {
  if (cells.length === 0) return [];
  const minRow = Math.min(...cells.map(([row]) => row));
  const minColumn = Math.min(...cells.map(([, column]) => column));
  return cells.map(([row, column]) => [row - minRow, column - minColumn] as const);
}

export function reflectCells(cells: readonly Cell[], axis: Axis, grid: number): Cell[] {
  return cells.map(([row, column]) => {
    if (axis === 'vertical') return [row, grid - 1 - column] as const;
    if (axis === 'horizontal') return [grid - 1 - row, column] as const;
    return [column, row] as const;
  });
}

/** Rotate a cell set clockwise by quarter turns, then normalise to the origin. */
export function rotateCells(cells: readonly Cell[], quarterTurns: number): Cell[] {
  let result = normalizeCells(cells);
  const turns = ((quarterTurns % 4) + 4) % 4;
  for (let turn = 0; turn < turns; turn += 1) {
    result = normalizeCells(result.map(([row, column]) => [column, -row] as const));
  }
  return result;
}

/** Rotation-invariant signature used to compare shapes. */
export function canonicalForm(cells: readonly Cell[]): string {
  let best = '';
  let current = normalizeCells(cells);
  for (let turn = 0; turn < 4; turn += 1) {
    const signature = [...current]
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .map(cellKey)
      .join('|');
    if (best === '' || signature < best) best = signature;
    current = rotateCells(current, 1);
  }
  return best;
}

function sameSet(a: readonly Cell[], b: readonly Cell[]): boolean {
  const left = new Set(a.map(cellKey));
  const right = new Set(b.map(cellKey));
  return left.size === right.size && [...left].every((key) => right.has(key));
}

export function generateDotField(rng: Rng, count: number): DotNode[] {
  const dots: DotNode[] = [];
  const span = 1 - 2 * DOT_PADDING;

  for (let index = 0; index < count; index += 1) {
    let placed = false;
    let minDistance = DOT_PREFERRED_DISTANCE;

    for (let relax = 0; relax < 6 && !placed; relax += 1) {
      for (let attempt = 0; attempt < 200 && !placed; attempt += 1) {
        const x = DOT_PADDING + rng.next() * span;
        const y = DOT_PADDING + rng.next() * span;
        if (dots.every((dot) => Math.hypot(dot.x - x, dot.y - y) >= minDistance)) {
          dots.push({ id: index, x, y });
          placed = true;
        }
      }
      minDistance = Math.max(DOT_MIN_DISTANCE, minDistance * 0.94);
    }

    if (!placed) {
      const scan = 16;
      for (let row = 0; row <= scan && !placed; row += 1) {
        for (let column = 0; column <= scan && !placed; column += 1) {
          const x = DOT_PADDING + (column / scan) * span;
          const y = DOT_PADDING + (row / scan) * span;
          if (dots.every((dot) => Math.hypot(dot.x - x, dot.y - y) >= DOT_MIN_DISTANCE)) {
            dots.push({ id: index, x, y });
            placed = true;
          }
        }
      }
    }
  }

  return dots;
}

function mirrorTask(rng: Rng): MirrorTask {
  const axis = rng.pick(['vertical', 'horizontal', 'diagonal'] as const);
  const pool = allCells(MIRROR_GRID);
  const base = rng.shuffle(pool).slice(0, rng.int(4, 6));
  const reflected = reflectCells(base, axis, MIRROR_GRID);
  const answer = rng.chance(0.5);

  let candidate = reflected;
  if (!answer) {
    const occupied = new Set(reflected.map(cellKey));
    const free = pool.filter((cell) => !occupied.has(cellKey(cell)));
    const removed = cellKey(rng.pick(reflected));
    candidate = [
      ...reflected.filter((cell) => cellKey(cell) !== removed),
      rng.pick(free),
    ];
  }

  return {
    kind: 'mirror',
    axis,
    grid: MIRROR_GRID,
    base,
    candidate,
    answer,
    prompt:
      axis === 'diagonal'
        ? 'Do these patterns mirror each other across the diagonal axis?'
        : `Do these patterns mirror each other across the ${axis} axis?`,
  };
}

function growShape(rng: Rng, size: number): Cell[] {
  const cells: Cell[] = [[0, 0]];
  const occupied = new Set([cellKey([0, 0])]);

  while (cells.length < size) {
    const frontier = new Map<string, Cell>();
    for (const [row, column] of cells) {
      for (const [dr, dc] of DIRECTIONS) {
        const next: Cell = [row + dr, column + dc];
        const key = cellKey(next);
        if (!occupied.has(key)) frontier.set(key, next);
      }
    }
    const next = rng.pick([...frontier.values()]);
    occupied.add(cellKey(next));
    cells.push(next);
  }

  return normalizeCells(cells);
}

function isChiral(shape: readonly Cell[]): boolean {
  const mirrored = normalizeCells(shape.map(([row, column]) => [row, -column] as const));
  return canonicalForm(shape) !== canonicalForm(mirrored);
}

const FALLBACK_CHIRAL: Cell[] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
];

function hasRotationalSymmetry(shape: readonly Cell[]): boolean {
  for (let turn = 1; turn < 4; turn += 1) {
    if (sameSet(rotateCells(shape, turn), shape)) return true;
  }
  return false;
}

function chiralShape(rng: Rng, size: number): Cell[] {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const shape = growShape(rng, size);
    if (isChiral(shape) && !hasRotationalSymmetry(shape)) return shape;
  }
  return FALLBACK_CHIRAL;
}

function transformTask(rng: Rng): TransformTask {
  const base = chiralShape(rng, rng.int(5, 6));
  const mirrored = normalizeCells(base.map(([row, column]) => [row, -column] as const));
  const answer: TransformAnswer = rng.chance(0.5) ? 'rotation' : 'rotated-mirrored';
  const transformed =
    answer === 'rotation'
      ? rotateCells(base, rng.int(1, 3))
      : rotateCells(mirrored, rng.int(0, 3));

  return {
    kind: 'transform',
    grid: TRANSFORM_GRID,
    base,
    transformed,
    answer,
    prompt: 'Is the copy a pure rotation, or was it rotated and mirrored?',
  };
}

function setTask(rng: Rng): SetTask {
  const pool = allCells(SET_GRID);
  const source = rng.shuffle(pool).slice(0, rng.int(6, 9));
  const sourceKeys = new Set(source.map(cellKey));
  const outside = pool.filter((cell) => !sourceKeys.has(cellKey(cell)));
  const answer = rng.pick(['add', 'subtract', 'neither'] as const);

  let target: Cell[];
  if (answer === 'add') {
    target = [...source, ...rng.shuffle(outside).slice(0, rng.int(2, 4))];
  } else if (answer === 'subtract') {
    const removeCount = rng.int(2, Math.min(4, Math.max(2, source.length - 4)));
    const removed = new Set(rng.shuffle(source).slice(0, removeCount).map(cellKey));
    target = source.filter((cell) => !removed.has(cellKey(cell)));
  } else {
    const removed = new Set(rng.shuffle(source).slice(0, rng.int(1, 2)).map(cellKey));
    const kept = source.filter((cell) => !removed.has(cellKey(cell)));
    target = [...kept, ...rng.shuffle(outside).slice(0, rng.int(2, 3))];
  }

  return {
    kind: 'sets',
    grid: SET_GRID,
    source,
    target,
    answer,
    prompt: 'How does the source become the target?',
  };
}

export function generateInterveningTask(rng: Rng, kind: InterveningTask['kind']): InterveningTask {
  if (kind === 'mirror') return mirrorTask(rng);
  if (kind === 'transform') return transformTask(rng);
  return setTask(rng);
}

export interface DotTrialParams {
  round: number;
  trial: number;
  seed?: number;
  /** Optionally force the number of alternations (2–5 in normal play). */
  steps?: number;
}

export function generateDotTrial(params: DotTrialParams): DotTrial {
  const config = dotRoundConfig(params.round);
  const seed = params.seed ?? randomSeed();
  const rng = new Rng(seed);
  const steps = params.steps ?? rng.int(config.minSteps, config.maxSteps);
  const extra = rng.int(config.minExtra, config.maxExtra);
  const dots = generateDotField(rng, steps + extra);
  const targets = rng.shuffle(Array.from({ length: dots.length }, (_, index) => index)).slice(0, steps);
  const tasks = targets.map(() => generateInterveningTask(rng, config.taskKind));

  return {
    id: `dot-${seed}-${params.round}-${params.trial}`,
    round: params.round,
    trial: params.trial,
    steps,
    dots,
    targets,
    tasks,
  };
}

export function isTaskCorrect(task: InterveningTask, answer: TaskAnswer): boolean {
  return task.answer === answer;
}

export function describeAnswer(task: InterveningTask, answer: TaskAnswer): string {
  if (task.kind === 'mirror') return answer === true ? 'Yes, mirrored' : 'No';
  if (task.kind === 'transform') {
    return answer === 'rotation' ? 'Pure rotation' : 'Rotated + mirrored';
  }
  if (answer === 'add') return 'Add elements';
  if (answer === 'subtract') return 'Subtract elements';
  return 'Neither';
}

export function gradeRecall(trial: DotTrial, selection: readonly number[]): RecallGrade {
  const targets = new Set(trial.targets);
  const selected = new Set(selection);
  const hits = trial.targets.filter((index) => selected.has(index)).length;
  const misses = trial.targets.length - hits;
  const falseAlarms = selection.filter((index) => !targets.has(index)).length;

  return {
    correct: hits === trial.targets.length && falseAlarms === 0,
    hits,
    misses,
    falseAlarms,
    given: `${selection.length} selected · ${hits} correct`,
    expected: `${trial.targets.length} targets`,
  };
}
