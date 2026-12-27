# Orb design constitution

Orb is a quiet home surface. At a glance it says what is happening, what a press will do, and whether anything needs a person. Colour and light support that answer; words, shape and position carry it.

This page is the short form of [the Orb spec](../spec/orb.md), which holds the full rules and wins where the two differ. The patterns named here are in [patterns.json](patterns.json).

## Priorities

This order is a proposal for review. The skin spec remains authoritative.

1. **Truth.** Show what the device last reported, and say when that is unknown. An unavailable lamp shows no brightness, not its last one.
2. **Safety.** One stray press never unlocks a door, opens a gate or disarms an alarm.
3. **Legible state.** Every state reads with colour removed, at the narrowest width the card supports.
4. **Clear action.** What can be pressed looks raised, what can be set looks recessed, and what can only be read has no container.
5. **Calm.** One card leads the screen. The rest stay ready without asking to be looked at.
6. **Rhythm.** Cards share heights and gaps, whatever they contain.
7. **Character.** Tint, bloom and type give warmth where nothing above is weakened.

## The language

| What you see | What it means | Example |
| --- | --- | --- |
| Raised surface | Press it | `Pause` on a vacuum that cleans |
| Recessed groove | Slide or set it | A curtain at `Open · 70%` |
| No container | Read it | `21.4°` with its humidity |
| Tinted orb and switch | The device is active | A pink orb beside a sound that is `On` |
| Glow | Energy is at work | A lit lamp, a heater that runs |
| Outlined marker after words | Look when convenient | `Battery 8%` |
| Solid marker after words | Act soon | `Jammed · may not be locked` |
| Filled warn pill | Act now | `Low oxygen` with `84% O₂` |
| Dashed circle | Unavailable, and nothing else | A shelf strip last seen at 10:42 |
| Inverse button | The one urgent action | `Unlock`, after its question |

## Fixed measures

- A compact card is 60 px tall, a standard card 128 px and a featured card 264 px, with 8 px between them. State, entity type and width never change the height.
- Touch areas are at least 44 px, even where the visible part is slimmer.
- A card adapts to its own width at 260 px and 440 px, not to the screen's width.
- A press answers in 160 ms. Movement uses only transform, opacity, clip-path and colour.

## Comparing controls

- An active switch uses slate unless the device identifies a function. Amber means light or heat. Teal means a cover. A gate never borrows the violet of a sleep control.
- At 400 px and wider, compact controls and standard controls start their names at 72 px. A joined half-row keeps its smaller inset. Narrower rows need the room for the name and warning time.
- A bare shield takes the same space as a reading icon. The view-only mode starts under the name. Only a confirmed armed state earns a green check.
- A resting reading uses 24 px. From 260 px, a plain control state uses 17 px. A slider gives up some travel so Closed reads the same beside arrows or a rail.

The frame aligns readings with the name from 260 px. A forecast, a long network code or a featured headline can use the full width. A compact reading keeps the same figures and units when the whole row opens Details. Switching to plain text changes the width and moves the silent bell. A compact warning ends at the reading inset in both interaction modes. The target stays 44 px high so a press above the text still reaches Details. A title accessory follows the centre of the row. Aligning a silent bell to the name alone places it above the readings.

## Strong examples

**A locked door.** `Locked` is plain text at the left; `Unlock…` is a raised pill at the right. The ellipsis says that a question follows. On a 174 px card the pill keeps its whole verb and `Locked` moves under the name. A single pill that says `Locked` is weaker at every width, because it hides what the press does.

**A sensor with a low battery.** `Battery 8%` takes the line under the name with an outlined marker, and `17.2°` keeps its normal ink. If the figure turned coral, the room would look too cold when only the battery needs attention.

**A leak in a compact row.** `Leak detected` with a solid marker stands where `Wet` was, once. The row keeps its 60 px. A jammed lock in a row keeps its button instead, because the button is what to do about it.

**Two lamps in one column.** Both lamps are lit. The first glows in full and the second at half, so the column has one lead. If a later card reports a jam, it gets a solid marker, not a stronger glow.

**A lamp that is off.** `Off` sits beside an empty groove with a hollow handle, so the lamp can still be set from there. An unavailable lamp loses the groove, because setting it cannot work.

## Tradeoffs we accept

| We choose | We give up | Because |
| --- | --- | --- |
| Fixed heights | Extra detail for a card that has more to say | A state change never moves the card under a finger; Details holds the rest |
| A quiet line in an empty featured card | A fuller picture when nothing plays | Decoration in an empty space would look like content |
| No glow on compact rows | Some warmth in a dense column | Rows are scanned by icon, name and cue, and many small glows cancel each other |
| One warn ink for two levels | A faster colour cue for urgent | Shape survives greyscale, and coral stands apart from the amber of light and heat |
| A question before risky actions | One press of speed | The cost of an extra press is small beside an open door |
| The whole verb before the state on a narrow card | The state in its usual place | A cut verb is a guess; the state still shows under the name |
| Problems stay in their section | A warning at the top of the page | The layout stays where people learned it. On a long wall panel this can leave a problem below the fold |

The last row is a real cost, not a solved problem. The half-strength glow is also a local judgement: no comparison with people has tested it yet.

## Decisions

| Decision | Pattern | In one line |
| --- | --- | --- |
| ORB-D01 | `orb-state-and-verb` | State is text; only the verb is raised |
| ORB-D02 | `orb-level-groove` | A groove fills only while its level is in effect |
| ORB-D03 | `orb-quiet-readout` | A reading has no container |
| ORB-D04 | `orb-warning-marker` | Urgency differs by shape, never by a second ink |
| ORB-D05 | `orb-unavailable-outline` | Dashed means unavailable and nothing else |
| ORB-D06 | `orb-guarded-question` | Risky actions name the thing and the consequence |
| ORB-D07 | `orb-energy-glow` | Glow is energy at work, never a warning |
| ORB-D08 | `orb-directional-control` | Two buttons change one value or move a cover. |
| ORB-D09 | `orb-nursery` | Sleep leads an ordinary check. A vital alert takes precedence. |
| ORB-D10 | `orb-countdown` | Time remaining and the action to take belong together. |
| ORB-D11 | `orb-compact` | A dense dashboard still names each device and its state. |

A decision keeps its number when its wording improves. A decision that is replaced keeps its number too, and the new one takes the next.
