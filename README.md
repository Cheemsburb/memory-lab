# Reasoning Practice Lab

A clean, responsive practice simulator for three reasoning and working-memory
assessment formats:

1. **Equation Gaps** — fill blank gaps with digits 1–9 so the equation reaches
   its target, respecting order of operations.
2. **Tube Branches** — pick the permutation branch that turns the top row of
   four symbols into the shown bottom row (single and chained stages).
3. **Dot Recall** — remember highlighted dots on a scattered field across three
   rounds of interleaved visual checks (mirror symmetry, rotation vs mirror,
   add/subtract).

Practice any assessment on its own or run a full ~24-minute mock session
(6 min + 6 min + 3 × 4 min). A quick-practice mode shortens everything to about
seven minutes.

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # generator/unit tests (vitest)
npm run build    # typecheck + production bundle
```

## Design notes

### One-way progression
The session is a small state machine (`src/state/SessionContext.tsx`) with the
phases `home → briefing → active → summary`. There is no transition backward to
an earlier question: each level is rendered from a monotonically increasing
counter, and submitted answers are appended to an append-only attempt log.

### In-app navigation only
`useBeforeUnload` blocks refresh/close while a session is active, and
`useNavigationGuard` pushes a history sentinel so browser Back/Forward cannot
unwind progress — attempting it opens an in-app warning modal instead.

### Deterministic, always-solvable puzzles
Every generator is a pure function of `(level, seed)` built on a seeded
mulberry32 PRNG (`src/lib/rng.ts`):

- `generateEquationPuzzle` evaluates candidate expressions with real operator
  precedence, rejects degenerate puzzles where precedence does not change the
  result, and stores one valid assignment. Correctness is checked
  **mathematically** (`evaluateEquation`) rather than by string comparison, so
  every valid digit combination is accepted.
- `generateTubePuzzle` composes one or two permutations, keeps the true answer,
  and adds two distractors that produce genuinely different outputs.
- `generateDotTrial` scatters dots across a continuous field using rejection
  sampling with a minimum centre-to-centre distance and edge padding, so dots
  never overlap or clip. Each trial alternates 2–5 dot presentations with the
  round's visual check (mirror symmetry, rotation vs mirrored, add/subtract).

The test suite asserts these invariants across many levels and seeds
(`src/lib/*.test.ts`).

### Timers
`useCountdown` is wall-clock based, so background-tab throttling cannot make
the numeric clock and the visual timer bar drift apart. Time expiry advances the
assessment the same way a submitted answer does — forward only.

### Scoring
The summary reports accuracy, levels completed, average response time and a
per-assessment breakdown. In the dot assessment, interleaved attention checks
are tracked separately from the scored memory recall.

## Structure

```
src/
  app/App.tsx               session shell, assessment sequencing, nav guard
  state/SessionContext.tsx  reducer-driven one-way session state machine
  lib/                      pure puzzle logic + tests (equation, tubes, dots, session, rng)
  assessments/              Equation / Tube / Dots assessment components
  components/               header, timer bar, modal, summary, screens
  hooks/                    countdown + navigation guards
```
