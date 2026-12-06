import {
  reflectCells,
  rotateCells,
  type Axis,
  type Cell,
  type MirrorTask,
  type SetTask,
  type TransformTask,
} from '../lib/dots';

const cellKey = (cell: Cell): string => `${cell[0]},${cell[1]}`;

interface CellsGridProps {
  cells: readonly Cell[];
  grid: number;
  sizeClass: string;
  filledClass?: string;
  axis?: Axis;
  label: string;
}

function AxisOverlay({ axis }: { axis: Axis }) {
  if (axis === 'diagonal') {
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden
      >
        <line
          x1="0"
          y1="0"
          x2="100"
          y2="100"
          stroke="rgb(251 191 36)"
          strokeWidth="1.6"
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  if (axis === 'horizontal') {
    return (
      <span
        className="pointer-events-none absolute inset-x-0 top-1/2 border-t-2 border-dashed border-amber-400"
        aria-hidden
      />
    );
  }
  return (
    <span
      className="pointer-events-none absolute inset-y-0 left-1/2 border-l-2 border-dashed border-amber-400"
      aria-hidden
    />
  );
}

function CellsGrid({ cells, grid, sizeClass, filledClass = 'bg-indigo-500', axis, label }: CellsGridProps) {
  const filled = new Set(cells.map(cellKey));
  return (
    <div
      className={`${sizeClass} relative grid gap-[3px] rounded-lg bg-slate-100 p-[3px]`}
      style={{ gridTemplateColumns: `repeat(${grid}, minmax(0, 1fr))` }}
      role="img"
      aria-label={label}
    >
      {Array.from({ length: grid * grid }, (_, index) => {
        const row = Math.floor(index / grid);
        const column = index % grid;
        return (
          <span
            key={`${row},${column}`}
            className={`aspect-square rounded-[2px] ${filled.has(`${row},${column}`) ? filledClass : 'bg-white'}`}
          />
        );
      })}
      {axis ? <AxisOverlay axis={axis} /> : null}
    </div>
  );
}

const AXIS_LABEL: Record<Axis, string> = {
  vertical: 'vertical axis',
  horizontal: 'horizontal axis',
  diagonal: 'diagonal axis',
};

export function MirrorFigure({ task }: { task: MirrorTask }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center justify-center gap-3 sm:gap-4">
        <div className="flex flex-col items-center gap-1.5">
          <CellsGrid
            cells={task.base}
            grid={task.grid}
            sizeClass="w-24 sm:w-28"
            axis={task.axis}
            label={`Pattern A with the ${AXIS_LABEL[task.axis]}`}
          />
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">A</span>
        </div>
        <span className="pb-4 text-lg font-bold text-slate-400" aria-hidden>
          →
        </span>
        <div className="flex flex-col items-center gap-1.5">
          <CellsGrid
            cells={task.candidate}
            grid={task.grid}
            sizeClass="w-24 sm:w-28"
            filledClass="bg-slate-700"
            label="Pattern B"
          />
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">B</span>
        </div>
      </div>
      <span className="chip bg-amber-50 text-amber-700">Reflect across the {AXIS_LABEL[task.axis]}</span>
    </div>
  );
}

export function TransformFigure({ task }: { task: TransformTask }) {
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4">
      <div className="flex flex-col items-center gap-1.5">
        <CellsGrid
          cells={task.base}
          grid={task.grid}
          sizeClass="w-24 sm:w-28"
          label="Original shape"
        />
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Original
        </span>
      </div>
      <span className="pb-4 text-lg font-bold text-slate-400" aria-hidden>
        →
      </span>
      <div className="flex flex-col items-center gap-1.5">
        <CellsGrid
          cells={task.transformed}
          grid={task.grid}
          sizeClass="w-24 sm:w-28"
          filledClass="bg-slate-700"
          label="Transformed shape"
        />
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Transformed
        </span>
      </div>
    </div>
  );
}

export function SetFigure({ task }: { task: SetTask }) {
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4">
      <div className="flex flex-col items-center gap-1.5">
        <CellsGrid
          cells={task.source}
          grid={task.grid}
          sizeClass="w-24 sm:w-28"
          label="Source pattern"
        />
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Source
        </span>
      </div>
      <span className="pb-4 text-lg font-bold text-slate-400" aria-hidden>
        →
      </span>
      <div className="flex flex-col items-center gap-1.5">
        <CellsGrid
          cells={task.target}
          grid={task.grid}
          sizeClass="w-24 sm:w-28"
          filledClass="bg-slate-700"
          label="Target pattern"
        />
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Target
        </span>
      </div>
    </div>
  );
}

const MIRROR_EXAMPLE_BASE: Cell[] = [
  [1, 1],
  [2, 1],
  [2, 2],
  [4, 0],
  [4, 1],
];
const TRANSFORM_EXAMPLE_BASE: Cell[] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [2, 1],
  [3, 1],
];
const SET_EXAMPLE_SOURCE: Cell[] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
  [2, 1],
  [3, 1],
];
const SET_EXAMPLE_TARGET: Cell[] = [...SET_EXAMPLE_SOURCE, [2, 0], [3, 0]];

/** Static worked example shown before each round starts. */
export function RoundExample({ round }: { round: number }) {
  if (round <= 1) {
    return (
      <div className="space-y-3">
        <MirrorFigure
          task={{
            kind: 'mirror',
            axis: 'vertical',
            grid: 6,
            base: MIRROR_EXAMPLE_BASE,
            candidate: reflectCells(MIRROR_EXAMPLE_BASE, 'vertical', 6),
            answer: true,
            prompt: '',
          }}
        />
        <p className="text-center text-xs font-medium text-emerald-600">
          B is the exact reflection of A → answer <strong>Yes</strong>
        </p>
      </div>
    );
  }
  if (round === 2) {
    return (
      <div className="space-y-3">
        <TransformFigure
          task={{
            kind: 'transform',
            grid: 6,
            base: TRANSFORM_EXAMPLE_BASE,
            transformed: rotateCells(TRANSFORM_EXAMPLE_BASE, 1),
            answer: 'rotation',
            prompt: '',
          }}
        />
        <p className="text-center text-xs font-medium text-emerald-600">
          The copy is only turned in the plane → <strong>Pure rotation</strong>
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <SetFigure
        task={{
          kind: 'sets',
          grid: 5,
          source: SET_EXAMPLE_SOURCE,
          target: SET_EXAMPLE_TARGET,
          answer: 'add',
          prompt: '',
        }}
      />
      <p className="text-center text-xs font-medium text-emerald-600">
        Target adds two cells and keeps them all → <strong>Add elements</strong>
      </p>
    </div>
  );
}
