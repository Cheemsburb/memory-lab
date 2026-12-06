import type { SessionMode } from '../lib/session';

export interface AssessmentBrief {
  title: string;
  tagline: string;
  objective: string;
  howToPlay: string[];
  example: {
    caption: string;
    lines: string[];
  };
}

export const ASSESSMENT_BRIEFS: Record<SessionMode, AssessmentBrief> = {
  full: {
    title: 'Full mock session',
    tagline: 'All three assessments in sequence.',
    objective:
      'Work through equation gaps, then tube branches, then three rounds of dot recall — the same order and pacing as the real session.',
    howToPlay: [
      'Complete each assessment before the next begins; there is no going back.',
      'Watch the countdown and timer bar — time carries into the next level automatically.',
      'Keep browser Back/Forward/Refresh out of the loop and stay on this tab.',
    ],
    example: {
      caption: 'Session order',
      lines: ['1 · Equation Gaps — 6 min', '2 · Tube Branches — 6 min', '3 · Dot Recall — 3 × 4 min'],
    },
  },
  equation: {
    title: 'Equation Gaps',
    tagline: 'Fill missing digits so the equation reaches its target.',
    objective:
      'Each equation has blank gaps. Fill every gap with a digit from 1–9 so the expression evaluates to the given target.',
    howToPlay: [
      'Tap a gap to select it, then tap a digit on the 1–9 keypad to place it.',
      'Tap a filled gap or press a used digit to clear it. Digits 1–9 may be used only once each.',
      'Respect order of operations: multiply before you add or subtract.',
      'Press Lock answer once every gap is filled — it advances and cannot be undone.',
    ],
    example: {
      caption: 'Target 17 · digits 1–9, each once',
      lines: ['__ + __ × __ = 17', 'One valid answer: 5 + 4 × 3 = 17'],
    },
  },
  tubes: {
    title: 'Tube Branches',
    tagline: 'Find the branch that turns the top row into the bottom row.',
    objective:
      'Four symbols enter the top of the tube. Each branch reorders them, and the output appears at the bottom. Pick the branch that produces the shown result.',
    howToPlay: [
      'Read a branch like 3, 2, 4, 1 as: position 1 gets top symbol 3, position 2 gets symbol 2, and so on.',
      'At higher levels the branch is chained: the first sequence feeds the second.',
      'Select one of the three branches, then press Lock answer to advance.',
    ],
    example: {
      caption: 'Top order 1 2 3 4 · branch 3,2,4,1',
      lines: ['Bottom becomes: 3 2 4 1', 'Chained [3,2,4,1] → [2,1,3,4] gives 4 2 1 3'],
    },
  },
  dots: {
    title: 'Dot Recall',
    tagline: 'Remember highlighted dots across interleaved visual checks.',
    objective:
      'A scattered field of dots is shown. One dot lights up at a time, separated by a fast visual check. After the last step, click every dot that was highlighted.',
    howToPlay: [
      'Watch the highlighted dot, then answer the visual check that follows it.',
      'Steps alternate 2–5 times per trial; each round uses a different check (mirror, rotation, add/subtract).',
      'When the recall prompt appears, click every dot that lit up, then submit — extra or missing dots count as errors.',
      'Three rounds total, each opening with a worked example of its rule. Answers lock on submit.',
    ],
    example: {
      caption: 'Round 1 · Mirror symmetry check',
      lines: [
        'Two patterns either side of a dashed axis — is B the exact reflection of A?',
        'Recall: click the dots that were highlighted this trial',
      ],
    },
  },
};
