import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from 'react';
import {
  buildPlan,
  summarize,
  type AttemptRecord,
  type SessionMode,
  type SessionPlan,
  type SessionSummary,
} from '../lib/session';

/**
 * Session flow is a one-way state machine:
 *   home -> briefing -> active -> summary
 * There is no transition back to an earlier question, and the "visited" level
 * counter only ever increases.
 */
export type SessionPhase = 'home' | 'briefing' | 'active' | 'summary';

interface SessionState {
  phase: SessionPhase;
  plan: SessionPlan | null;
  startedAt: number | null;
  endedAt: number | null;
  records: AttemptRecord[];
  summary: SessionSummary | null;
}

type Action =
  | { type: 'choose'; mode: SessionMode; quick: boolean }
  | { type: 'begin' }
  | { type: 'record'; record: AttemptRecord }
  | { type: 'finish'; endedAt: number }
  | { type: 'abort' }
  | { type: 'restart' };

const initialState: SessionState = {
  phase: 'home',
  plan: null,
  startedAt: null,
  endedAt: null,
  records: [],
  summary: null,
};

function reducer(state: SessionState, action: Action): SessionState {
  switch (action.type) {
    case 'choose':
      return {
        ...initialState,
        phase: 'briefing',
        plan: buildPlan(action.mode, action.quick),
      };
    case 'begin':
      if (!state.plan) return state;
      return { ...state, phase: 'active', startedAt: Date.now(), endedAt: null, records: [] };
    case 'record':
      if (state.phase !== 'active') return state;
      return { ...state, records: [...state.records, action.record] };
    case 'finish':
      if (!state.plan) return state;
      return {
        ...state,
        phase: 'summary',
        endedAt: action.endedAt,
        summary: summarize(
          state.records,
          state.plan,
          (action.endedAt ?? Date.now()) - (state.startedAt ?? action.endedAt ?? Date.now()),
        ),
      };
    case 'abort':
      return initialState;
    case 'restart':
      return initialState;
    default:
      return state;
  }
}

interface SessionContextValue {
  state: SessionState;
  choose: (mode: SessionMode, quick: boolean) => void;
  begin: () => void;
  record: (record: AttemptRecord) => void;
  finish: () => void;
  abort: () => void;
  restart: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const choose = useCallback((mode: SessionMode, quick: boolean) => {
    dispatch({ type: 'choose', mode, quick });
  }, []);
  const begin = useCallback(() => dispatch({ type: 'begin' }), []);
  const record = useCallback((rec: AttemptRecord) => dispatch({ type: 'record', record: rec }), []);
  const finish = useCallback(() => dispatch({ type: 'finish', endedAt: Date.now() }), []);
  const abort = useCallback(() => dispatch({ type: 'abort' }), []);
  const restart = useCallback(() => dispatch({ type: 'restart' }), []);

  const value = useMemo(
    () => ({ state, choose, begin, record, finish, abort, restart }),
    [state, choose, begin, record, finish, abort, restart],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside SessionProvider');
  return context;
}
