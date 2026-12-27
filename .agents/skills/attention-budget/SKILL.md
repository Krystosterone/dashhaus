---
name: attention-budget
description: Decide how much attention each card on a dashboard may claim — who glows, who is subordinate, and how urgent states are marked. Use when building or editing a card's glow/colour treatment, composing or reviewing a dashboard, or changing the damping rules in layout.css / card.css.
---

# Attention Budget

One dashboard screen has one attention budget. If everything glows, nothing is seen.

The rules are `spec/orb.md`'s and it wins: Dashboards → "Composing for a glance" (who leads, damping, compact cards), ORB-D07 (what may glow) and ORB-D04 (how a warning is marked). Read them first. This skill is how to apply and check them.

## Apply

1. **Name the card's claim.** Energy (light, heating, cooling, daylight) may glow. Any other "on" is a state: a tint and no glow. A reading has neither.
2. **Ask for glow with `paint(role, glow)`** (`src/skins/orb/shared/ui.tsx`), the only way a card may. A card with a level paints 0; the frame doesn't strip a glow for it (`src/skins/orb/cards/alerts.test.tsx` fails a seed with both).
3. **Take the level from core.** Pass `<name>Severity` to `CardFrame`'s `level`; a card never ranks its own. A selector reads `data-level` by its value (`[data-level="urgent"]`), never by its presence, since Orb writes advisory too.
4. **Leave damping to the dashboard.** `layout.css` sets `--glow-damp` from position (`--glow-damp-later`, 0.5) and urgency (`--glow-damp-under-alert`, 1, a no-op today). A card never sets them.
5. **Give every important state a cue without colour:** text, icon, position or state motion. Never add brightness for importance.

## Changing the damping

The values are this product's heuristic, not an external standard: no source fixes a maximum for simultaneous glow, and Apple's `relevanceScore`, "up to three" Live Activities and 2-second cap are not glow formulas. Change them only after the scan-task comparison, which has not been run:

- **Who and where:** household members who didn't set the dashboard up, within subjects, on a phone and a wall panel.
- **What:** Orb → Foundations → Attention's layouts, the hero above and below the problem, the urgency factor at 1 against 0.5. The same task on Field.
- **Measure:** time to find the urgent card, misses, and false alarms on advisory.
- **It also decides** whether urgency reaches the whole `.dash` rather than its container.

## Verify

- `npm run typecheck`; `src/skins/orb/styles/rules.test.ts` pins `layout.css`'s selectors and values.
- `npm run test-storybook`: its glow census (`.storybook/glow-census.ts`) holds every glowing card to the budget. jsdom can't evaluate the `:has` cascade, so a green unit run alone proves nothing about damping. Change `GLOW_BUDGET` there with `layout.css`.
- Storybook: the card's story at every width and footprint, Orb → Foundations → Attention (every case, and its greyscale twin), Orb → Dashboards → Lovelace card → One-track row, and Orb → Foundations → Worst case.
- Dashboard stories: one card reads as the primary claim per screen, urgent states read urgent, and every state still reads with colour ignored.
