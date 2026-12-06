import { useCallback, useEffect, useRef, useState } from 'react';

/** Countdown timer driven by wall-clock time so tab throttling cannot drift it. */
export interface Countdown {
  remainingMs: number;
  running: boolean;
  reset: (durationMs?: number) => void;
}

export function useCountdown(durationMs: number, running: boolean, onExpire: () => void): Countdown {
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const deadlineRef = useRef<number | null>(null);
  const remainingRef = useRef(durationMs);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    remainingRef.current = durationMs;
    expiredRef.current = false;
    deadlineRef.current = running ? Date.now() + durationMs : null;
    setRemainingMs(durationMs);
    // Only re-arm when the configured duration changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationMs]);

  useEffect(() => {
    if (!running) {
      deadlineRef.current = null;
      return;
    }
    if (deadlineRef.current === null) {
      deadlineRef.current = Date.now() + remainingRef.current;
    }

    const tick = () => {
      if (deadlineRef.current === null) return;
      const left = Math.max(0, deadlineRef.current - Date.now());
      remainingRef.current = left;
      setRemainingMs(left);
      if (left <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current();
      }
    };

    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [running]);

  const reset = useCallback(
    (nextDuration = durationMs) => {
      remainingRef.current = nextDuration;
      expiredRef.current = false;
      setRemainingMs(nextDuration);
      deadlineRef.current = running ? Date.now() + nextDuration : null;
    },
    [durationMs, running],
  );

  return {
    remainingMs,
    running,
    reset,
  };
}
