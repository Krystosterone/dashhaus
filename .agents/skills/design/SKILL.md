---
name: design
description: "Coordinates visual changes and reviews across Dashhaus skins. Use when designing or refining cards, parts and dashboards. Don't use for headless logic or documentation-only edits."
---

# Design

Read Hard rules and Design review in the full AGENTS.md. Use the specialist skills there.
Read the skin spec and its design/<skin>.md when available. Identify the primary task and the shared pattern.

## Workflow

1. Run `npm run design`. Compare the pattern across cards at matching widths, themes and states.
2. **Maintain** by following its contract and reference. **Evolve** by rendering alternatives against the same data.
   For a new convention, show the trade-offs and get a decision before replacing a reference.
3. Change the shared part and its consumers together. Record changed decisions with their reasons and counterexamples.
4. Inspect the component, its family and a dashboard. Test each changed action through cancellation and failure where supported.
5. Run `npm run design:check`. Give independent reviewers the same evidence without your rationale.
   Choose relevant roles from the report. Resolve findings against the spec and reproduce measurable misses as tests.
6. Show before and after evidence, intentional differences and remaining gaps. Report skipped checks explicitly.

## Recovery

If a reference is missing, compare the nearest siblings and mark the candidate for review.
If rendering fails, fix the failing story before drawing conclusions.
