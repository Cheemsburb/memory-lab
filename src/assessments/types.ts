import type { AttemptRecord, AssessmentPlan } from '../lib/session';

export interface AssessmentProps {
  plan: AssessmentPlan;
  seed: number;
  onAttempt: (record: AttemptRecord) => void;
  onComplete: (reason: 'time' | 'levels') => void;
  onExit: () => void;
  liveScore: { answered: number; correct: number; attention: number };
}
