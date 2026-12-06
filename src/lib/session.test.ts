import { describe, expect, it } from 'vitest';
import { buildPlan, planTotalDuration, summarize, type AttemptRecord } from './session';

describe('buildPlan', () => {
  it('builds a 24 minute full session from the three assessments', () => {
    const plan = buildPlan('full', false);
    expect(plan.assessmentPlans.map((item) => item.id)).toEqual(['equation', 'tubes', 'dots']);
    expect(planTotalDuration(plan)).toBe(24 * 60_000);
  });

  it('builds short, configurable quick plans', () => {
    const plan = buildPlan('full', true);
    expect(planTotalDuration(plan)).toBe(7 * 60_000);
    expect(planTotalDuration(buildPlan('equation', true))).toBe(2 * 60_000);
    expect(buildPlan('dots', false).assessmentPlans[0].rounds).toBe(3);
  });
});

describe('summarize', () => {
  it('aggregates accuracy, response times and per-assessment stats', () => {
    const plan = buildPlan('full', true);
    const records: AttemptRecord[] = [
      { assessment: 'equation', level: 1, correct: true, responseMs: 4000 },
      { assessment: 'equation', level: 2, correct: false, responseMs: 6000 },
      { assessment: 'tubes', level: 1, correct: true, responseMs: 3000 },
      { assessment: 'dots', round: 1, level: 1, correct: true, responseMs: 9000 },
    ];
    const summary = summarize(records, plan, 60_000);
    expect(summary.attempts).toBe(4);
    expect(summary.correct).toBe(3);
    expect(summary.accuracy).toBe(0.75);
    expect(summary.avgResponseMs).toBe(5500);
    expect(summary.perAssessment.map((item) => item.attempts)).toEqual([2, 1, 1]);
    expect(summary.perAssessment[0].accuracy).toBe(0.5);
    expect(summary.perAssessment[0].avgResponseMs).toBe(5000);
  });

  it('handles an empty session without dividing by zero', () => {
    const summary = summarize([], buildPlan('full', false), 0);
    expect(summary.accuracy).toBe(0);
    expect(summary.avgResponseMs).toBe(0);
    expect(summary.perAssessment.every((item) => item.attempts === 0)).toBe(true);
  });

  it('tracks dot recall accuracy separately from interleaved task accuracy', () => {
    const plan = buildPlan('dots', true);
    const records: AttemptRecord[] = [
      { assessment: 'dots', kind: 'attention', round: 1, level: 1, correct: true, responseMs: 1200 },
      { assessment: 'dots', kind: 'attention', round: 1, level: 1, correct: false, responseMs: 1800 },
      { assessment: 'dots', kind: 'primary', round: 1, level: 1, correct: true, responseMs: 8000 },
      { assessment: 'dots', kind: 'primary', round: 1, level: 2, correct: false, responseMs: 6000 },
    ];
    const summary = summarize(records, plan, 30_000);
    const dots = summary.perAssessment[0];

    expect(summary.attempts).toBe(2);
    expect(summary.accuracy).toBe(0.5);
    expect(dots.attentionAttempts).toBe(2);
    expect(dots.attentionCorrect).toBe(1);
    expect(dots.avgResponseMs).toBe(7000);
  });
});
