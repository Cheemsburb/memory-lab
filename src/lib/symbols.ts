export const SYMBOL_IDS = ['square', 'triangle', 'cross', 'circle'] as const;

export type SymbolId = (typeof SYMBOL_IDS)[number];

export const SYMBOL_NAMES: Record<SymbolId, string> = {
  square: 'Square',
  triangle: 'Triangle',
  cross: 'Cross',
  circle: 'Circle',
};

export const SYMBOL_SOFT_CLASS: Record<SymbolId, string> = {
  square: 'bg-indigo-50 text-indigo-500',
  triangle: 'bg-emerald-50 text-emerald-500',
  cross: 'bg-rose-50 text-rose-500',
  circle: 'bg-sky-50 text-sky-500',
};
