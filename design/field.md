# Field design constitution

Field is a small instrument. Printed words name things, keys are pressed, faders are slid, and one dark screen reports. A person who has used one module can read the next one without learning it.

This page is the short form of [the Field spec](../spec/field.md), which holds the full rules and wins where the two differ. The patterns named here are in [patterns.json](patterns.json).

## Priorities

This order is a proposal for review. The skin spec remains authoritative.

1. **Truth.** The screen never invents a value. No reading is blank segments with the reason in words, never `0`.
2. **Safety.** An alarm is found first, from across the room and without colour. One stray press never unlocks or disarms.
3. **One part, one meaning.** A key is pressed, a fader or dial is set, a screen is read. No part borrows another's look.
4. **Fixed places.** The same information is in the same place on every module, whatever its state.
5. **Plain words.** A key prints what it does. A warning's word is the last thing on its line to be cut.
6. **Economy.** Colour, light and movement are spent only where they carry meaning.
7. **Instrument character.** Alloy, print and segments give the skin its feel where nothing above is weakened.

## The language

| What you see | What it means | Example |
| --- | --- | --- |
| Raised flat-topped key | Press it | `UNLOCK` across the row |
| Key that stays down | The current choice in a group | The mode a thermostat is in |
| Flat plate with a glyph | Nothing to press: a reading | A thermometer beside today's strip |
| Lit LED | It is on | The dot on a lamp's key |
| Fader with an orange thumb | Sets the first parameter | Brightness, or the lower limit |
| Fader with a blue thumb | Sets the second parameter | Warmth, or the upper limit |
| Fader with no thumb | No level is reported | A lamp that is off |
| Dark screen | Read it | `080%`, `LOCK`, `21.4°` |
| Dim word on the screen | A known resting state | `SHUT`, `OFF` |
| Blank segments | The value is not known | `---` beside `NO READING YET` |
| Outlined sign before words | Look when convenient | `BATTERY LOW` |
| Inverted words | Act soon | `JAMMED` |
| Inverted screen | Act now | `84% O₂`, `ALARM` |

## Reading a small module

- A player key shows its command, even without a caption. A play triangle beside Pause gives conflicting instructions. The screen keeps the player pictogram.
- A blank reading needs a visible reason. Buffering takes priority over the track title. A missing temperature takes priority over a second copy of the target.
- Coincident limits split the handle into two halves. Drawing the upper thumb on top hides the lower limit.
- One area heading can name the room for several cards. Keep distinct information such as a warning or a timestamp.
- A phone alert can use two lines. An ellipsis after the oxygen number loses the unit and the count.

## Fixed measures

- A standard module is 160 px tall: header, screen and a 44 px control row. A compact row is 64 px. State, entity type and a missing area never change the height.
- Keys, glyphs and faders share the same 44 px row, so controls and readings line up.
- Outside an alarm, a word on the screen takes four places at most, and its type never steps down to fit a fifth.
- Nothing printed is smaller than 10 px.
- A press answers in 120 ms. An alarm flashes once a second for ten seconds, then holds.

## Strong examples

**A locked door.** The screen reads `LOCK` beside a lit padlock, the LED is lit, and the wide key prints `UNLOCK`. Three parts agree on the state and only one says what a press does. A key that printed `LOCKED` would leave the person to guess.

**A heat pump with a range.** One slot carries an orange thumb at 19° and a blue thumb at 24°. The colours separate the two limits; the words `KEEP 19–24°` say what they do. Neither colour means hot or cold.

**A lamp that is off.** The screen says `OFF` in dim ink and the fader keeps its legend, slot and dots with no thumb. The slot still accepts a slide. A thumb left at the old level would claim something the lamp never reported.

**A jammed lock and low oxygen.** The jam inverts one word and leaves `JAM` on a dark screen. Low oxygen inverts the whole screen and rules the plate's edge. In greyscale, the order in which a person finds them does not change.

**An alarm below the fold.** The nursery module stays in the nursery. The line under the page title says `ALARM`, `NOVA` and `CRITICAL O₂ 79%`, and a press opens its Details. When it clears, the line goes.

## Tradeoffs we accept

| We choose | We give up | Because |
| --- | --- | --- |
| Four places on the screen | Natural words such as `UNLOCKED` | A column of screens reads in one sweep; the meta line says the full word |
| Orange as a parameter's name and as the LED | A single meaning for the hue | The shapes and places differ: a thumb on a slot, a pictogram on the screen, a dot on a key |
| No warning colour | The familiar red | Inversion works in both finishes and without colour vision |
| An alert line that moves the page down | A completely still layout | It appears only for urgent and alarm, the two levels worth the shift |
| Glyphs alone on a narrow row of keys | The printed verbs | A whole glyph is clearer than `STAR…`; the spoken label keeps the verb |
| A flash that stops after ten seconds | Constant movement for an alarm | The inversion holds, and endless flashing in a nursery harms more than it helps |
| Upper-case print | Some reading speed in long names | It matches printed labels on hardware; the accessible name keeps its own case. A very long name still clips, in the panel too |

The first and second rows ask a new person to learn something. They are acceptable while the meta line and the legend explain the short form in words on a standard module. A compact row has no meta line. Its spoken label and its panel hold the full word, and when its screen is blank its plate prints the reason in place of the area.

## Decisions

| Decision | Pattern | In one line |
| --- | --- | --- |
| FIELD-D01 | `field-led-key` | The LED says on; the key says what a press does |
| FIELD-D02 | `field-parameter-fader` | Thumb colour names a parameter, never a condition |
| FIELD-D03 | `field-fixed-screen` | The screen keeps its places and never guesses |
| FIELD-D04 | `field-flat-reading` | A reading has a flat glyph where a control has a key |
| FIELD-D05 | `field-severity-inversion` | Severity is how much of the screen inverts |
| FIELD-D06 | `field-alert-line` | Pressing problems are named under the title |
| FIELD-D07 | `field-guarded-question` | The panel asks; the screen keeps the true state |

A decision keeps its number when its wording improves. A decision that is replaced keeps its number too, and the new one takes the next.
