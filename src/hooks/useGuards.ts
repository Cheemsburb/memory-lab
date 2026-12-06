import { useEffect } from 'react';

interface BeforeUnloadOptions {
  active: boolean;
  message?: string;
}

/**
 * Warns before a refresh/close while a session is active. In-app navigation is
 * the only supported way to move through an assessment.
 */
export function useBeforeUnload({ active, message }: BeforeUnloadOptions) {
  useEffect(() => {
    if (!active) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message ?? '';
      return message ?? '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [active, message]);
}

/** Tracks a keypress guard so browser back/forward cannot silently unwind progress. */
export function useNavigationGuard(active: boolean, onAttempt: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = () => {
      window.history.pushState({ guard: true }, '', window.location.href);
      onAttempt();
    };
    window.history.pushState({ guard: true }, '', window.location.href);
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, [active, onAttempt]);
}
