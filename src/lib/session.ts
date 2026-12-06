export type AssessmentId = 'equation' | 'tubes' | 'dots';
export type SessionMode = AssessmentId | 'full';

export interface AssessmentPlan {
  id: AssessmentId;
  /** Per-round duration for dots, total duration otherwise. */
  durationMs: number;
  /** Planned levels for equation/tubes, per round for dots. */
  levelsPlanned: number;
  rounds?: number;
}

export interface SessionPlan {
  mode: SessionMode;
  quick: boolean;
  title: string;
  subtitle: string;
  assessmentPlans: AssessmentPlan[];
}

export interface AttemptRecord {
  assessment: AssessmentId;
  /** 'primary' is a scored level/recall; 'attention' is an interleaved check. */
  kind?: 'primary' | 'attention';
  level: number;
  round?: number;
  correct: boolean;
  responseMs: number;
  given?: string;
  expected?: string;
}

export interface AssessmentStat {
  id: AssessmentId;
  attempts: number;
  correct: number;
  accuracy: number;
  avgResponseMs: number;
  levelsCompleted: number;
  attentionAttempts: number;
  attentionCorrect: number;
}

export interface SessionSummary {
  mode: SessionMode;
  quick: boolean;
  attempts: number;
  correct: number;
  accuracy: number;
  avgResponseMs: number;
  levelsCompleted: number;
  elapsedMs: number;
  perAssessment: AssessmentStat[];
}

const ASSESSMENT_META: Record<AssessmentId, { title: string; subtitle: string }> = {
  equation: {
    title: 'Equation Gaps',
    subtitle: 'Fill the gaps with digits 1–9 so each equation hits its target.',
  },
  tubes: {
    title: 'Tube Branches',
    subtitle: 'Trace which permutation turns the top row into the bottom row.',
  },
  dots: {
    title: 'Dot Recall',
    subtitle: 'Remember dot positions while answering interleaved attention checks.',
  },
};

const FULL_DURATIONS = {
  equation: 6 * 60_000,
  tubes: 6 * 60_000,
  dotsRound: 4 * 60_000,
};

const QUICK_DURATIONS = {
  equation: 2 * 60_000,
  tubes: 2 * 60_000,
  dotsRound: 60_000,
};

export function buildPlan(mode: SessionMode, quick: boolean): SessionPlan {
  const durations = quick ? QUICK_DURATIONS : FULL_DURATIONS;
  const plans: AssessmentPlan[] = [];

  if (mode === 'equation' || mode === 'full') {
    plans.push({
      id: 'equation',
      durationMs: durations.equation,
      levelsPlanned: quick ? 6 : 18,
    });
  }
  if (mode === 'tubes' || mode === 'full') {
    plans.push({
      id: 'tubes',
      durationMs: durations.tubes,
      levelsPlanned: quick ? 6 : 16,
    });
  }
  if (mode === 'dots' || mode === 'full') {
    plans.push({
      id: 'dots',
      durationMs: durations.dotsRound,
      levelsPlanned: quick ? 5 : 6,
      rounds: 3,
    });
  }

  if (mode === 'full') {
    return {
      mode,
      quick,
      title: quick ? 'Quick mock session' : 'Full mock session',
      subtitle: 'Three assessments back to back, in the real order.',
      assessmentPlans: plans,
    };
  }

  const target = ASSESSMENT_META[mode as AssessmentId];
  return {
    mode,
    quick,
    title: target.title,
    subtitle: target.subtitle,
    assessmentPlans: plans,
  };
}

export function planTotalDuration(plan: SessionPlan): number {
  return plan.assessmentPlans.reduce(
    (total, assessment) => total + assessment.durationMs * (assessment.rounds ?? 1),
    0,
  );
}

export function summarize(
  records: readonly AttemptRecord[],
  plan: SessionPlan,
  elapsedMs: number,
): SessionSummary {
  const isPrimary = (record: AttemptRecord) => (record.kind ?? 'primary') === 'primary';

  const perAssessment = plan.assessmentPlans.map<AssessmentStat>((assessmentPlan) => {
    const all = records.filter((record) => record.assessment === assessmentPlan.id);
    const items = all.filter(isPrimary);
    const attention = all.filter((record) => record.kind === 'attention');
    const correct = items.filter((record) => record.correct).length;
    const totalMs = items.reduce((sum, record) => sum + record.responseMs, 0);
    return {
      id: assessmentPlan.id,
      attempts: items.length,
      correct,
      accuracy: items.length === 0 ? 0 : correct / items.length,
      avgResponseMs: items.length === 0 ? 0 : totalMs / items.length,
      levelsCompleted: items.length,
      attentionAttempts: attention.length,
      attentionCorrect: attention.filter((record) => record.correct).length,
    };
  });

  const primary = records.filter(isPrimary);
  const attempts = primary.length;
  const correct = primary.filter((record) => record.correct).length;
  const totalMs = primary.reduce((sum, record) => sum + record.responseMs, 0);

  return {
    mode: plan.mode,
    quick: plan.quick,
    attempts,
    correct,
    accuracy: attempts === 0 ? 0 : correct / attempts,
    avgResponseMs: attempts === 0 ? 0 : totalMs / attempts,
    levelsCompleted: attempts,
    elapsedMs,
    perAssessment,
  };
}

export function assessmentTitle(id: AssessmentId): string {
  return ASSESSMENT_META[id].title;
}
