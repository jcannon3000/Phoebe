// Daily reading plans — OFF until there is something written to read.
//
// A plan's content is authored in /admin/plans, not seeded in code, so the
// library starts EMPTY. Turning this on before a plan has been written and
// published would put a "Reading plans" row on Practices that opens onto
// nothing, which is worse than not having the feature.
//
// Flip to true once at least one plan is published. The admin tool itself is
// NOT behind this flag — writing a plan has to be possible before the feature
// is visible, the same way /admin/visio-calendar works ahead of the schedule
// it fills.
//
// Consumers: useRhythmState.ts (forces readingPlanActive/readingPlan to
// nothing — this is what actually hides it from every card, dot and widget),
// plus the two reader pages, which bounce to the dashboard when it's off.
// Same single-gate shape as lib/novenaFlag.ts; see
// reference_retired_practices_2026_09_30 for why the gate is in the hook
// rather than at each call site.
export const READING_PLANS_ENABLED = false;
