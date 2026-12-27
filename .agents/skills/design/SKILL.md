---
name: design
description: "Coordinates visual changes and reviews across Dashhaus skins. Use when designing or refining cards, parts and dashboards. Don't use for headless logic or documentation-only edits."
---

# Design

Read Hard rules and Design review in the full AGENTS.md. Use the specialist skills there.
Read the skin spec: it owns the rules, and its IDs (`ORB-D01`) name the decisions. Field's decisions are still in `design/field.md`. Identify the primary task and the shared pattern.

## Workflow

1. Open Studio with `npm run studio`. Use the commands in `design/README.md`.
   For a shared part or stylesheet, run `npm run studio -- impact orb/shared/Stepper` with the actual target.
   Include page and bundle uses from the evidence, even when no card uses the part.
2. **Maintain** by following its contract and reference. **Evolve** by rendering alternatives against the same data.
   For a new convention, show the trade-offs and get a decision before replacing a reference.
3. Change the shared part and its consumers together. Record changed decisions with their reasons and counterexamples.
4. Inspect the component, its family and a dashboard. Test each changed action through cancellation and failure where supported.
5. Run `npm run design:check`. Use Studio's `compare` with the shared target or sibling cards at matching widths and states.
   Use `inspect` for one card. Check both themes. Confirm that the examples show the changed behaviour.
6. Give each independent reviewer one generated task and the same examples. Withhold your rationale and automated findings.
   Run Studio's `reconcile` with the report and both replies. Report missing or skipped reviews as gaps.
   Resolve findings against the spec and reproduce measurable misses as tests.
7. Show before and after evidence, intentional differences and remaining gaps. Report skipped checks explicitly.

## Recovery

If a reference is missing, compare the nearest siblings and mark the candidate for review.
If rendering fails, fix the failing story before drawing conclusions.
