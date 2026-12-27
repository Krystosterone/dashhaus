# AGENTS.md

Dashhaus is React + TypeScript skins for a custom Home Assistant dashboard, developed and shown in Storybook: a component library, not a runnable app. Orb (`src/skins/orb/`) and Field (`src/skins/field/`) draw the same entity models and Home Assistant hooks from `packages/core/`; a skin never forks them.

The rules live in `spec/` and in the checks, which say what is missing when they fail. This file holds only what neither can tell you in time.

## Design review

No check sees whether the cards look like one family. On every visual change, that is yours to check:

1. Start with the `design` skill, `.agents/skills/design/SKILL.md`. Read the skin's spec (`spec/orb.md`, `spec/field.md`) and `spec/skins.md` → Rules every skin keeps before you edit.
2. Find every card that draws the part you change: `npm run --silent studio -- impact orb/shared/Stepper`, with your target. Compare the siblings, not only the card you were asked about, at matching widths, themes and states.
3. Open the card's All states, Sizes, Footprints, Compact, Worst case and Details stories at every width and footprint. For a change across a skin, open its Foundations → Worst case too.
4. Look for a height that changes with the card's state. The unit tests miss it.

Where guidance disagrees, the first of these wins:

1. The skin's spec, and `spec/skins.md` → Rules every skin keeps. They own the rules.
2. This repository's own skills (`.agents/skills/THIRD_PARTY.md` says which are ours). They hold steps and point to the rules.
3. General design skills. They advise and never replace a rule. Never import a DESIGN.md or another style guide.

## Where to look

| To | Read or run |
| --- | --- |
| Change how a card or part looks | `spec/orb.md` or `spec/field.md` |
| Change what a card says or does | `spec/cards.md` for the shared words and the card's decisions, then `verify/every-card.test.tsx` for what every card does and the card's own tests for the rest |
| Add a card, or draw a domain in another skin | `npm run new-card` (usage: `scripts/new-card/index.js`), then the Next steps it prints. Never copy the nearest card |
| Start a skin, or run a study | `spec/skins.md` |
| Write or name a story | `spec/storybook.md` |
| Name something new | `spec/vocabulary.md` |
| Touch Home Assistant data, a mapper or an action | the `home-assistant-integration` skill, `spec/home-assistant.md` |
| Change `@dashhaus/core`, or revisit a declined idea | `spec/core.md` (→ Decided against) |
| Change what an outside skin relies on, or the scaffolder | `spec/contract.md`, `spec/build-a-skin.md` |
| Change Lovelace YAML, a layout or the deploy CLI | `spec/deploy.md` |
| Change the site, or a way in for users | `spec/release.md` → The site, `spec/journeys.md` |
| Change packages, CI or a release | `spec/release.md` |
| Speed up a slow check | the `test-speed` skill: measure first, keep the same coverage |

## Verifying changes

- `npm run check`: typecheck, lint and unit tests, less the slow ones that nothing you changed affects (CI runs them all). Run it before every change is finished.
- `npm run test-storybook`: every story renders and passes axe in Chromium. `DASHHAUS_CHROMIUM=<path>` names another Chromium.
- `npm run change -- <breaking|feature|fix|internal> "<what a consumer notices>"`: the note a change to what ships carries (the `release-notes` skill). CI fails without it.
- `npm run design:check`: measures the design patterns and compares them with the saved references, after a visual change.
- `npm run build:docs`: after a change in `docs/` or in the scaffolder's templates.
- `npm run release:check`: after a change to a package's manifest, bin, exports or a module's filename.
- `npm run build:ha`: after a change to a skin's `lovelace/`.
- Use the pinned npm (`corepack enable npm`). If another one ran, `git checkout package-lock.json`.

## Working here

- Fix a boundary error at its source: what two skins share moves to `packages/core/`. Don't weaken a rule or a test to pass. A design rule that changes takes its spec and its `styles/rules.test.ts` with it.
- When a shared part or the framework changes, change the generators' templates too (`scripts/new-card/templates/`, `packages/create-dashhaus-skin/src/templates/`), so new cards start from the current rules.
- When a person choosing or deploying a skin would notice a change, update the site in the same change.
- Don't add another test runner or linter.
- Open work is a GitHub issue. A decision, made or declined, goes in the spec, skill or code that owns it, never here. Add a line here only for a mistake that no check catches.

## Words that trap

`spec/vocabulary.md` has them all.

- **Card**, never widget: one model drawn on a dashboard. Alone, it never means the **Lovelace card**, the custom element that draws a whole dashboard from YAML.
- **Tile** (Orb) and **module** (Field): the card ready for a dashboard, with its details wired in.
- **Severity** ranks a warning, once, in core; a card's `level` is its severity. A **declared level** is a value a part sets.
- **Place** is placement in a layout. A column of an **area** is an area; people's docs say room.
- **Picture**, never image or thumbnail: an entity's own `entity_picture`.
