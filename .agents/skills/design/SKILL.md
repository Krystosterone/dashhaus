---
name: design
description: "Coordinates visual changes and reviews across Dashhaus skins. Use when designing or refining cards, parts and dashboards. Don't use for headless logic or documentation-only edits."
---

# Design

Where guidance disagrees, the first of these wins: the skin's spec with `spec/skins.md` → Rules every skin keeps, then this repository's skills, then `impeccable`, which advises and never replaces a rule.
Read both specs first. The skin's owns its rules, and its IDs (`ORB-D01`, `FIELD-D01`) name the decisions. Identify the primary task and the shared pattern.

## Skills by step

| Step | Skill |
| --- | --- |
| Shape a new surface | `impeccable` (`shape`), within the spec |
| Glow, warnings or who leads the screen | `attention-budget` |
| Compact rows | `row-identity` |
| Motion, touch and worst-case data | No skill: `spec/orb.md` → Motion and touch rules, or `spec/field.md` → Design rules → Motion |
| Review a finished card's story | `impeccable` (`critique`, `audit`, `polish`) |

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
