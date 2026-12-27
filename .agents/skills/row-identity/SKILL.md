---
name: row-identity
description: Give dense same-shaped compact controls their own identity — domain icon, primary and secondary text, and one explicit state/action cue, with colour as reinforcement only. Use when building or editing a card's compact footprint, reviewing the Controls column, or when rows look indistinguishable at a glance.
---

# Row Identity

A column of same-shaped rows is unreadable when the shell carries what each row's content should.

The rules are `spec/orb.md`'s and it wins: ORB-D11 (icon, identity, one cue, the area line), ORB-D04 (when a warning takes the cue) and "Compact cards without a control". Read them first. This skill is how to apply and check them.

## Apply

1. **Keep the shell.** Use the 60 px `hd--compact` grid in `card.css`: the orb is both the control and the domain icon, and there is no separate icon slot.
2. **Fill the row** from this table, and find the nearest domain for a new one.

   | Domain | Icon | Primary | Secondary | State/action cue |
   | --- | --- | --- | --- | --- |
   | Climate | thermostat | room/control name | current temperature + action ("21.5° · Heating") | mode + setpoint in the stepper or range slot |
   | Cover | window/curtain | room/cover name | room or cover class | position/travel in the slot; open / closed / travelling |
   | Valve | ball valve, its lever along or across the pipe | valve name | room or valve class | position/travel in the slot; open / closed / travelling |
   | Light | bulb | room/light name | room | on/off + brightness in the bar slot |

3. **Remove what repeats:** a badge that restates the row's colour, or a state said twice.
4. **Order rows by domain** (Climate, Covers, Lights) where it helps, without changing their height.

No source requires an outer shape per row or a limit on the number of rows, so do not invent one.

## Verify

- `npm run typecheck`.
- Storybook: the card at the compact footprint at every width, including under 320 px; Orb → Foundations → Compact rows, control on and off.
- With colour ignored, every row shows a distinct icon, concise primary and secondary text, and a visible cue. Record which rows fail before you change any.
