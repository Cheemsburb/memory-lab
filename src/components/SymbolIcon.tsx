import type { SymbolId } from '../lib/symbols';
import { SYMBOL_NAMES, SYMBOL_SOFT_CLASS } from '../lib/symbols';

interface SymbolIconProps {
  symbol: SymbolId;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function SymbolIcon({ symbol, size = 24, strokeWidth = 2.1, className = '' }: SymbolIconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };

  if (symbol === 'square') {
    return (
      <svg {...common}>
        <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
      </svg>
    );
  }
  if (symbol === 'triangle') {
    return (
      <svg {...common}>
        <path d="M12 3.6 21 20H3z" />
      </svg>
    );
  }
  if (symbol === 'cross') {
    return (
      <svg {...common}>
        <path d="M5 5l14 14M19 5 5 19" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8.5" />
    </svg>
  );
}

export function SymbolToken({
  symbol,
  index,
  size = 'md',
  dimmed = false,
}: {
  symbol: SymbolId;
  index?: number;
  size?: 'sm' | 'md' | 'lg';
  dimmed?: boolean;
}) {
  const box = size === 'lg' ? 'h-14 w-14' : size === 'sm' ? 'h-9 w-9' : 'h-12 w-12';
  const icon = size === 'lg' ? 26 : size === 'sm' ? 17 : 21;
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`grid ${box} place-items-center rounded-xl border border-slate-200 bg-white shadow-sm transition ${
          dimmed ? 'opacity-40' : ''
        }`}
      >
        <span className={SYMBOL_SOFT_CLASS[symbol].split(' ')[1]}>
          <SymbolIcon symbol={symbol} size={icon} />
        </span>
      </div>
      {index !== undefined ? (
        <span className="tabular text-[11px] font-semibold text-slate-400">{index}</span>
      ) : null}
      <span className="sr-only">{SYMBOL_NAMES[symbol]}</span>
    </div>
  );
}
