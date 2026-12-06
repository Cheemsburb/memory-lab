import type { ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose?: () => void;
  actions?: ReactNode;
  tone?: 'default' | 'warn';
  dismissLabel?: string;
  labelledBy?: string;
}

export function Modal({
  open,
  title,
  children,
  onClose,
  actions,
  tone = 'default',
  dismissLabel = 'Dismiss',
  labelledBy = 'modal-title',
}: ModalProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="animate-slide-up w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 p-5">
          <div
            className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${
              tone === 'warn' ? 'bg-amber-100 text-amber-600' : 'bg-indigo-100 text-indigo-600'
            }`}
          >
            {tone === 'warn' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 9v4m0 4h.01M10.3 3.9 2.4 18a1.7 1.7 0 0 0 1.5 2.5h16.2A1.7 1.7 0 0 0 21.6 18L13.7 3.9a1.7 1.7 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8h.01M11 12h1v4h1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 id={labelledBy} className="text-base font-semibold text-slate-900">
              {title}
            </h3>
            <div className="mt-1 text-sm leading-relaxed text-slate-600">{children}</div>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 bg-slate-50/70 p-4 sm:flex-row sm:justify-end">
          {onClose ? (
            <button type="button" onClick={onClose} className="btn-secondary">
              {dismissLabel}
            </button>
          ) : null}
          {actions}
        </div>
      </div>
    </div>
  );
}
