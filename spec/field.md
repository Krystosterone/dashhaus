# Field skin

A second skin, `src/skins/field/`, drawn after Teenage Engineering's EP–133 K.O. II: a flat light-grey body, printed labels, flat-topped keys, a thin fader with a round thumb, and a dark segment-style screen. It sits on the same entity models and Home Assistant hooks as orb (`useHaLight` and the rest); only the drawing differs. Stories are under **Field** in Storybook, in the same groups as orb's except Bundles, which are orb's alone, with a **Finish** toolbar (Auto, Alloy, Black). Foundations → Design rules draws this file with live stories beside its sections (edit it here, not there), Foundations → Palette shows the parts below and what each means, Foundations → Parts each part across its states, and Foundations → Worst case every module on its worst-case seeds side by side, at a narrow, a usual and a wide module and a narrow and a usual row, behind a Demo data / Worst case toggle (check it after any change across the skin); under Dashboards, Examples compose a page per device, Lovelace card is its whole dashboard from YAML, Header is the top of every page and Nav bar its bottom.

This file owns Field's design rules. The skills in `.agents/skills/`, Studio, Storybook and the site use them and never restate them their own way; where another text differs, this file wins. Its Lovelace card, `custom:dashhaus-field`, and its YAML are in [deploy.md](deploy.md#the-field-dashboard).

## What you see, what it means

The site draws this table on Field's page, so its words are for people.

| What you see | What it means | Example |
| --- | --- | --- |
| Raised flat-topped key | Press it | `UNLOCK` across the row |
| Key that stays down | The current choice in a group | The mode a thermostat is in |
| Flat plate with a symbol | Nothing to press: a reading | A thermometer beside today's strip |
| Lit dot on a key | It is on | The dot on a lamp's key |
| Fader with an orange handle | Sets the first value | Brightness, or the lower limit |
| Fader with a blue handle | Sets the second value | Warmth, or the upper limit |
| Fader with no handle | The device reports no level | A lamp that is off |
| Dark screen | Read it | `080%`, `LOCK`, `21.4°` |
| Dim word on the screen | The device is at rest | `SHUT`, `OFF` |
| Dashes on the screen | The value is not known | `---` beside `NO READING YET` |
| Outlined warning sign before words | Look when convenient | `BATTERY LOW` |
| Words in a light block | Act soon | `JAMMED` |
| Whole screen turned light | Act now | `84% O₂`, `ALARM` |

## Design rules

A rule with an ID (`FIELD-D01`) is a decision that Studio draws beside its examples (`design/patterns.json`). The ID follows the rule's bold lead, its own paragraph is the rule in full, and the points under it are the detail. A decision keeps its ID when its wording improves. One that is replaced is never reused: the new decision takes the next number.

The [rules every skin keeps](skins.md#rules-every-skin-keeps) apply. `src/skins/field/styles/rules.test.ts` checks the ones below that CSS can show.

- **Four parts, one meaning each.**
  - **Key** (flat-topped, just raised): press it (`usePress`, shared with orb). A key that can't be pressed lies flat, in dim ink; the chosen key of a group (a mode, a preset) stays down, pressed in, in full ink, so the current choice never reads as out of reach. Its glyph is the domain's (a bulb for a light), so the key is also the row's identity.
  - **A fader sets a value, and its thumb's colour names the parameter.** (FIELD-D02) Slide or set along it. The first parameter is orange and the second is blue, on the thumb and on its pictogram, never a sign for hot, cold or good. The legend stays on one line over the slot, clear of the thumb, and its figure is never cut. Where the device reports no level, there is no thumb, and a tap or a slide still sets one. A volume lights only while it sounds. The fader is 44 px tall at every width.
    - It is a printed legend with a rule out to its end, a thin dark slot, a dotted scale (a dot per stop when it has ten or fewer, else in tens) and a round thumb. A tap jumps the thumb; a drag follows the finger (`useSlider`, shared with orb). The thumb then stays where it was put until Home Assistant reports the value, and goes back when it refuses it, while the legend and the screen say only what is reported (spec/core.md → Interaction primitives).
    - Where what it sets reports no level (a light or a fan while off), it draws no thumb, since any place would claim a level Home Assistant never reported, yet a tap or a slide still sets one there and turns it on.
    - A fader that sets a loudness or an output (a volume) lights only while that output is active and unmuted (cards.md → What every card shows → A level that is a loudness); unlit, its legend gives the reason before the value (`Off · 62%`, `Muted · 45%`, `Paused · 30%`), and setting it never switches the output on.
    - Its legend sits over the slot, so it keeps to one line at every width, as today's does: the rule gives way first, down to its end, then the words end in an ellipsis before their figure, which stays whole (`Humidify… 45%`, `figured`), since on a narrow module nothing else prints the target. It is clear of the thumb under it at every value (the Storybook run and `design:check` measure every module's).
    - A value that moves on by itself (a track's position, `runs`) runs on too: its rail is one linear `transform` animation across the slot, one unit a second, started where it is, held while what it measures is, and switched off while a finger or a key is on it (`held`), so the thumb shows the value under it; it is set once, when let go (`onCommit`), and keys step from where it is now (`current`). Reduced motion keeps it, since it is the value, at about a pixel a second.
    - A fader whose value asks first (a gate's position, a declared level that `asks`) draws where it is slid and is asked once let go (`onCommit`), a press at once, its label saying so as a key's does (`Front gate position: asks first`); while the question stands it shows the value asked and takes no press, and Cancel puts it back where the entity is.
  - **Dial** (a printed legend with its rule, a printed scale round a flat-topped cap with an ink line and a dot in its parameter's colour): turn it, as a rotary encoder. A press or a drag anywhere on it turns it there (`useDial`, shared with orb), sent once when let go; its scale lights in its parameter's colour where the module says (a fan's sweep). It is for a value round a circle, never a level: a level is a fader's.
  - **Screen** (always dark, in both finishes): read it, never press it. A pictogram and a big thin figure on the left, up to two meta lines on the right.
- **Define a primary action once.** `controlRow` uses one key for the compact row, standard module and panel. For groups of keys, use `primaryKey` to supply the same key in both widths. Width and visible captions may change. Include the printed command in the spoken name. Keep its capability, spoken name, press, hold and LED identical. A heat-only thermostat stays lit and cannot switch off, even in compact. Pass the optional fader once, with a different id for each location. When it repeats the target, set `repeatedTarget` so a narrow screen keeps the action. A pending question replaces the panel controls. A bank of distinct actions, such as alarm modes, can have its own layout.
- **Compose readings and Details from shared parts.** Use `readingRow` for a glyph and its companion, normally `Today`. A camera needs its own body for the still. Use `PowerChoices` when both explicit commands are available and the state is uncertain. Start the panel facts with `changeTime` for state changes or `reportTime` for readings. Both give the last contact when offline. Owlet remains online while any of its readings are available.
- **A picture is a window in the screen** (`Picture`, Field's media surface): a camera's still or a player's artwork in the screen's own dark well, clipped to a fixed box, with no bezel and no words on it; the screen's meta lines say how old a still is. Before a frame, with none to keep and while unavailable, it is the screen with the card's pictogram unlit, never dashed. It is data, so it never inverts with an alarm (severity stays in the screen's words), carries no parameter colour, and never sits in a row, whose key or glyph names it. Pressed, it opens the live stream or the panel; the module's name still opens the panel, as on every module, and while unavailable it takes no press or focus. Its lifecycle is core's (core.md → Pictures).
- **A reading has nothing to press.** (FIELD-D04) Its glyph takes the key's 44 px place, so rows stay aligned, on a plate that lies flat: no raise, no LED and no press. Beside it, a standard module that keeps a day's history shows today in the fader's place. A reading's pictogram and meter are neutral, never a parameter colour. Only the name opens its details.
  - Where a control has its key, a reading has its **glyph**: the domain's glyph on a plate that lies flat, as a key that can't be pressed does, so the row keeps its identity in the same place (`Glyph`; not a button, no LED).
  - Where a control has its fader, a reading has **today**: a printed legend with the day's low and high over a strip of screen, one column per hour, in the fader's 44 px (`Today`). Its legend keeps to one line at every width, so the strip never moves: the rule gives way first; the summary leaves off its closing "today" (`Not detected`, not `Not detected today`; core's `shortTodaySummary`), and on a narrow module (under 266 px) the printed word goes too, since the strip in a fader's place is always today's; and a summary still too long shortens its words before its figure (`Dayl… 10h 46m`), or ends in an ellipsis with none, the meter's label saying it whole. The panel, with room, prints the summary whole. Hours not yet come are dark, unless the model knows them (a calendar's plan): from `aheadFrom` on they draw their level in the dim screen ink, the column dimmed as a dark hour's, so a plan never reads as a past, as orb's forecast sticks do.
- **A lit LED says on.** (FIELD-D01) The LED in a key's corner is the one sign that something is on. It sits only on a key whose subject can be on: the device's power, or the colour a lamp shows. It is lit for the model's active set, and the screen's pictogram and figure agree with it. A key that acts once and a chosen mode or preset have no LED. Where the press is not the plain inverse of on and off, the key prints its verb and the LED still shows the state.
  - Lit is `--fd-led-lit`; the screen agrees with a lit pictogram and a bright figure, or `OFF` in the dim screen ink.
  - On is the model's active set (cards.md → What every card shows → One active signal), the same set Orb's accent follows, and the LED, the pictogram and the figure follow it together: a transient state between two active ones (a player buffering between tracks) keeps them lit, so they don't flicker, and a powered on with nothing playing (a TV showing an input) is lit.
  - It follows the entity, never the press: a key that lies flat because nothing can switch the unit (a heat-only thermostat) still lights while it is on, and an unavailable entity's never does.
- **Colour names a parameter**, the way a knob's colour names what it sets on TE's devices. `--fd-param-a`, orange, is a module's first parameter (a light's brightness; climate's single target or lower heat threshold). `--fd-param-b`, blue, is its second (a light's warmth; climate's upper cool threshold). The parameter colour appears on its fader thumb and screen pictogram, not as a heat/cool signal; words and mode geometry carry that meaning. A reading sets nothing, so it has no parameter colour: its pictogram lights in the figure's ink, and its meter and an activity's (climate's runtime) are neutral.
- **The screen speaks in fixed places.** (FIELD-D03) It is dark in both finishes, read and never pressed. Its pictogram and figure are at the left, its meta lines at the right. Figures keep their digit places, with unlit leading places, and start on one line down a column. Outside an alarm, a word takes four places at most, and the figure never shrinks to fit a longer one. A known resting state is a word in dim ink. A value that is not known is blank segments, and the meta line says why; a compact row says it in place of the area.
  - Numbers keep their digit count, and the leading digits are unlit segments (`080%`), drawn by CSS so screen readers hear "80%". A pictogram is always there unlit, and lights up to its level from the bottom; a light's bulb keeps its base lit while on, so 3% still reads lit. A missing reading appears as width-specific blank segments (`---` or `----`), never a plausible number.
  - A word on the screen takes four places at most, no wider than `OPEN`, and the same word in every footprint: a card hand-picks its figures (the lock's `LOCK`, `OPEN`, `JAM`), a state that fits none is `ON` or `OFF` with the model's word on the first meta line, and the figure's type never steps down to fit a fifth place. Only an alarm on a standard module may take five (`ALARM`, `SMOKE`); a row's alarm says how long ago instead (`NOW`, `3m`), or blank segments when it doesn't know.
  - A clock is `HH:MM` on 24 hours; on a 12-hour dashboard (spec/cards.md → Clock words follow the dashboard's hour cycle) it keeps the same four places, its first an unlit segment before 10 (`2:00` beside `12:00`, `Digits` with `clockParts`), as the header's does, and the period is said on the meta line in core's words (`Tomorrow 2:00 PM`), never on the screen and never by stepping the figure's type down.
  - Blank segments mean the screen can't name it (unavailable, no reading yet, a transition, an integration's own state in words), and the meta line always does; a row has no meta line, so its plate says why in place of the area (`Unavailable`, `Locking`, `No reading yet`: the `Blank`'s own label, drawn by `ModuleFrame` for every card), after a warning, a note and the card's own line (a player's title while it buffers), and its panel keeps the area; a figure the device doesn't declare isn't drawn at all (a panel's channel for it goes, a meta line leaves it out), and where the screen's fixed places must still hold one, its blank segments say core's `Not reported`, never a phrase of the card's own (cards.md → What every card says → A blank figure says whether it may never come); a known resting state is never blank, but its figure in the dim ink (`SHUT`, `DOCK`, `FREE`).
  - One hook draws every dim figure: the card passes its module `rest` for a resting state, or for readings that stopped (an Owlet's), and off always rests; `ModuleFrame` sets `data-rest` on the module and its panel, and one rule in `module.css` draws the figure, and the panel's second channel, in `--fd-screen-ink-2`. A card never dims its figure in its own CSS (`styles/rules.test.ts`).
- **A clock runs on by itself**, as a segment display's does (cards.md → What every card shows): worked out once and left to CSS, its places strips of digits on the screen, so nothing re-renders every second. It cuts and never slides (hard cuts, the keyframe stops written to four decimals); it stops at the end of what it measures and holds there; it starts from the fractional position, each place that far into its turn, so it turns when the rule beside it says it should; reduced motion keeps it, since a hard cut is not motion; and a dashboard's `quiet` draws none, neither the clock nor the rule that fills with it (a player's position: Media player below). While a seek is held, the clock and the rule hold at the target, their animations off; once let go they run on from there.
- **Details open in a panel**, never by growing the module: tap the name (it carries a small arrow) or press and hold the key. The panel is the module's plate grown into a dialog: a centred panel on wider screens, a bottom sheet on phones that its header drags down to close (`useSheet`, shared with orb). Its screen is taller and carries a second channel on its right. When a trigger or track does not fit beside the figure, the full text wraps below it. Under the primary controls come capability-specific groups under printed legends, today as a 24-hour meter on a strip of screen, then facts in small print.
- **A setting keeps its legend above the control.** The line points down to a full-width key showing the current value and a chevron. This keeps the same layout as other groups and saves space when options would wrap. A tap opens a UIkit dropdown inside the panel. The chosen key sits down with a check and no LED. Long names wrap in the menu. An on/off setting uses a latching key. Keep direct actions, colour swatches, quick levels and guarded alarm commands visible.
- **Severity is how much of the screen inverts, never a colour.** (FIELD-D05) Advisory inverts nothing: an outlined sign before its words. Urgent inverts only the warning's words and leaves the figure as it is. Alarm inverts the whole screen, adds an ink rule round the plate, and flashes once a second for ten seconds, then holds. Reduced motion or a quiet dashboard holds the inversion without a flash.
  - Field has no warning colour and no glow to raise; its screen is always dark, so a light one is found before anything is read, in both finishes and with colour removed. Each card ranks its warnings (`packages/core/src/entities/severity.ts`), so a door left open never looks like a baby's oxygen alarm.
  - On any line a warning's word is the last thing to give way: what follows it goes first, what set it off or a count to an ellipsis and then out of sight (`WarnWords`: `Triggered`, `Critical O₂`), a time whole (Owlet's `Stopped`), and on a screen the unlit places and the unit before it. Only a row under 280 px or a module under 240 px, with nothing left to give way, may end a word too wide for its line in an ellipsis (cards.md → What every card says).
  - **Note**, a choice rather than a fault (a baby monitor's base station switched off): plain words in place of the area, without the marker (`Module`'s `note`); a warning takes its place.
  - **Advisory**, look when convenient (a low battery, a door left open, the weather's warnings, a reading past a limit the person set): an outlined warning sign before its words, said as "Warning: …" (`Warn`). One about the device rather than its reading is printed on the plate in place of the area, where it has the module's full width in either footprint (`Module`'s `warning`); one about the reading stays on the screen.
  - **Urgent**, act soon, something has stopped working or is about to (a sock off, readings that stopped, an alarm's entry delay): the same words in an inverted block, on the screen's first line, or a row's line, which has no screen lines (`Warn`'s `block`); the figure stays. The block is as tall as the line it replaces, so nothing beside it moves.
  - **Alarm**, act now, safety (a vitals alert, a triggered alarm): the whole screen inverts, with a bezel in the screen's own dark so it stays a screen on the light alloy plate. The figure becomes the alarm (`79% O₂`, `ALARM`) and its first line goes a size up and bold; an ink rule lines the plate's edge; the LED blinks. It flashes once a second (under WCAG's three a second, a hard cut like a segment display's) for the first ten seconds after it started, then holds inverted until it clears; timed from the alarm's start where the card knows it (an alarm's last change, the first vitals alert sensor's), so a module drawn later, a view switched back to or a reconnect, picks the flash up where it would be and never replays it: steady from the start under reduced motion, or on a dashboard set `quiet` (a nursery's panel at night). A screen reader hears it once as it starts. An advisory on the same module steps aside; the panel still lists it.
  - **The alert line names every pressing problem.** (FIELD-D06) It sits on a strip of screen under the dashboard's title, so a problem below the fold still shows on a phone. It lists urgent and alarm warnings only, alarms first and then the newest. Each entry has its boxed level, the module's name and what is wrong, and a press opens that module's details. Three entries show before "+N more". The module itself keeps its place in its area. With nothing pressing, the line is not drawn.
    - `ModuleFrame`'s `alert` feeds `AlertLine`. Each entry is its level, boxed with its glyph and word (an alarm's box inverted, blinking by opacity in phase with its module, so its off beat never looks like an urgent box), then the module's name and what is wrong, a row at least 44 px tall on touch screens. At 380 px or less inside the strip the name takes its own line. The message wraps so the unit, count and location stay visible. Foundations → Alerts shows the ladder.
  - **`data-level`** on the module is core's level, the attribute and values Orb's card writes (cards.md → What every card says). Field writes **urgent** and **alarm**, the levels its plate draws, and omits advisory, which `Warn` draws without a module-level change. Urgent and alarm are the set that outranks in both skins: here they reach the alert line, in Orb they yield the glow of a one-column stack (orb.md → Composing for a glance). Field has no glow to damp; the alert line is its budget.
- **Unavailable** blanks the screen, says `UNAVAILABLE` and when it was last seen on the meta line, and lays every shown control flat; a key keeps its place but drops its state word, since the state isn't known, and stays focusable (`aria-disabled`, `usePress`'s `unavailable`, as orb's orb does), so a hold still opens its details. A plus or minus step at its bound lies flat the same way, so focus never drops off it. It never fabricates a reading or target. Today's legend says `Unavailable`, not since when, as the screen already says when it was last seen; a sensor, a numeric or weather keeps the low and high it read instead. The meter keeps what it drew, the hours it was gone dashed.
- **Type** is Archivo, a geometric sans, set wide (`--fd-wide`), upper-case for printed labels and names, and light for the screen's figure. Names are upper-cased by CSS, so the accessible name keeps its case. A figure in a line of words is whole, with its unit, or gone whole, as a time is: where a line clips, its ellipsis drops the piece (`Battery…`, never `Battery 1…` at 12%; `timed`). A line that says only since when goes whole with its time, since `Since…` says nothing. Nothing printed is smaller than 10 px, so a wall panel's labels read from arm's length: legends, facts and the words under keys at 10 px, the area and the screen's meta lines at 10.5 px. `shared/surface.ts` names Archivo's stylesheet: the Lovelace card links it from the page, and Storybook loads it before a Field story renders (the setup's `fontHref`); without it the stack falls back to the system sans. Punctuation is one rule over core's words: a printed in-progress word and a `Warn` take no closing punctuation (`Checking`, `Waiting for the lock`, `Didn’t go through. Try again`); a hint line is a sentence and keeps its stop (`Unlocking asks first.`).
- **Keys** latch or act once. A latching key (power, a colour) has an LED; a key that acts once (a quick level) has none, so a lit LED only ever means on: the lamp, or the colour it is showing. A key whose action asks first says so after its label, `: asks first` (`Unlock Front door: asks first`), and no other key does (spec/skins.md → Rules every skin keeps): a press opens the panel on the question, and the panel's hint line says once what asks first while no question stands.
- **The panel asks before a guarded action.** (FIELD-D07) It never runs from one press on the module. The panel keeps the screen's current state above the question, prints the question as a legend and its consequence as a sentence, then offers two equal keys: Cancel first, with focus, and the verb. When the entity needs a code, a keypad with its dots on a strip of screen replaces the question. Neither key has an LED or a colour.
- **A key's word is what pressing it does** wherever that isn't the plain inverse of on and off. A plain on/off key (a light, a mode, a sound) may print `On` or `Off`, since its LED makes the latch plain and it is announced as pressed. Any other key prints its verb (`Turn on`, `Turn off`, `Close`, `Open`, `Stop`) and says it in its label, so it isn't also announced as pressed; its LED still says what is on or open, and the screen says the state or mode. A verb is whole or gone whole, never cut (`STAR…`): beside a glyph, a word that doesn't fit goes and the glyph says it alone (a vacuum's `START AGAIN` from 240 to 299 px, beside `RETURN`), and under 240 px a module's row of two or more keys keeps its glyphs and drops its words, so the row reads alike (`Key`'s `fd-key-in`); its label always says the whole verb (`Send Robot vacuum back to its dock`). Only a choice's name, with no glyph to fall back on, still ends in an ellipsis. The Storybook run fails a verb cut beside its glyph, and a word on a narrow module's row of keys.
- **A lamp's own colour is data, not a signal.** The `--fd-lamp-*` tokens appear only as swatches: a square on each colour key, and the lens pictogram on the screen while the lamp shows that colour. The names and the hue each covers are shared with orb (`packages/core/src/entities/light/color.ts`); each skin draws its own swatches.
- **A setting follows the room.** A standard module uses the room line for one current setting when the whole value and separator fit. If a heading already names the room, the setting stands alone. A note or warning has priority. A screen reader hears the explanation for an abbreviated figure once, even when both appear on the screen.
- **Footprints:** `standard` is a 160 px module (header, screen, a 44 px control row); `compact` is a 64 px row (key, name and area, a fixed-width screen). The height never changes with state or entity type, nor with whether the module has an area. Container queries simplify the inside at narrow widths, the same for every card (`module.css`): under 266 px a module keeps its figure and one meta line and its pictogram goes, since the key or glyph below names the device; under 300 px a row's screen narrows and its pictogram goes. At every width, `Screen` omits a first line that repeats the figure's word or a fader's target. It keeps a different explanation (`Paused` beside `HOLD`). A card omits its area when the name or the visible room heading already gives it. A panel keeps its area unless that repeats the name. When its footer gives the last contact, the panel omits the same timestamp from the screen. These rules are `module.css`'s alone: a card's CSS never repeats them (`styles/rules.test.ts`). Every width here is the module's own, as a person sees it; a container query measures the module's content box, 26 px narrower than a standard module and 20 px narrower than a row, so `module.css` writes them less its padding and border (`max-width: 239px` for a 266 px module, `279px` for a 300 px row). The narrow rules start that wide on purpose: they make the room a warning's word needs on a row's line or a module's screen. Foundations → Worst case draws every card on both sides of both. A warning on a module's screen is the last thing on it to give way: under about 325 px its pictogram goes, and under 266 px the figure's unlit places and its unit, both still heard; a row's urgent block drops its outlined sign under 340 px, the inversion still marking it, and a row whose line carries a warning takes the narrow row's screen there, its pictogram gone, so the word keeps its room. Under 340 px a line a row says in place of its area closes its tracking, so `No reading yet` is whole at 300 px and `Unavailable` at every width. Figures start on one line down a column, past a pictogram's place, whatever stands in it: a player's artwork hangs past it rather than push the figure, and a pictogram is drawn centred in its box, on the figure's centre line. A row's screen keeps one geometry for every card, a narrower inset than a module's (5 px) and its figure's segments set closer (`-0.06em`), so a word of four places (`LOCK`, `DOCK`, `NONE`) sits inside the inset, as one of three does, on the narrow row's 80 px screen as on the 104 px one; a card never pads or spaces its own row screen to fit its word, nor sets its figure's size, so the figure never steps down; only text a guest types, not a figure (guest Wi-Fi's code and password), takes a size of its own (`styles/rules.test.ts`, and the Storybook run measures every row).
- **Scoped tokens.** Every custom property starts with `--fd-`, including the easings (`--fd-ease-out`, `--fd-ease-in-out`), so field and orb can share a page. No colour outside `styles/tokens.css`. The page is a plain body, with no pattern.
- **Motion:** presses take `--fd-press` (120 ms) on `transform` and `box-shadow`; a fader jump moves its rail with `transform`, and a fader that runs on by itself (a player's position) moves it with one linear `transform` animation, kept under reduced motion since it is the value; the pictogram fills with `clip-path`; the LED fades its colour; an Owlet sock's heart flashes its colour while readings arrive; an alarm's screen swaps its two inks once a second for ten seconds; a player's position lights a rule along the screen's foot (`clip-path`) and turns its clock's places with hard cuts, each a linear animation started where it is, so nothing re-renders every second (A clock runs on by itself, above; orb's is spec/orb.md → A clock runs on by itself). Reduced motion keeps colour and fill changes and drops the movement, turns the heart's flash into a slow swell, and holds an alarm's screen inverted without flashing. Hover only under `(hover: hover) and (pointer: fine)`.

## Dashboards

A field page is `FieldPage` (`src/skins/field/dashboards/layout.tsx`): its header, the alert line, its areas, then its nav docked at the bottom. The Lovelace card draws the same page from its YAML, so the examples and the real card can't drift apart.

- **The header is print, the clock a screen.** The page's name printed large and upper-case, today's date under it in the area's small print, and, given `showTime`, the time on a strip of screen as tall as a control row, its figure the module screen's (`Header`). It is page furniture, not a module: no plate, no key, nothing to press, the clock the one thing lit. The digits keep their places, a 12-hour clock's first one an unlit segment before 10, so 9:05 and 12:59 are the same width and nothing shifts as the minute turns. Date and time come from `packages/core/src/entities/clock.ts`, shared with orb's header.
- **The alert line sits under the header**, and is the one thing that moves the page: an alarm stays in its module's ordinary place, and the line names it on the first screen.
- **An area is a legend and a grid** (`Area`): its name printed with the fader legend's rule, a note at its end, its modules in columns from its own width: as many 260 px tracks as fit (300 px for rows). A page with one area prints no legend. An area's `columns` is a most, never a count, so a module never narrows below its own width to make a row; its gaps are the footprint's (12 px between modules, 8 px between rows), never set. `Areas` puts areas side by side, one column each, for a hand-composed tablet or wall panel; under 640 px of page they stack. A YAML row is an area: the automatic layout's are Home Assistant's areas, and `rows` titles its own (spec/deploy.md → The format). Where a legend names something else (`Bedtime`), `area` names the room its plates leave off.
- **A width takes tracks the row has.** A module's `width` widens it across that many of its row's tracks where the row is wide enough to have them, and across all of them where it isn't (the shared layout clamps it), so it never makes a track of its own. Its height stays its footprint's; only its screen and fader get longer. `column` starts it in a column while the row has the tracks it was written for.
- **Mix footprints by column, never by row.** A row of one footprint is a grid whose rows are all one height. A row that mixes footprints stacks each column's modules (every module given a `column`): 12 px between modules, 8 px between two rows, the stacks top-aligned or, with `align: bottom`, set on the row's foot. A short module never sits beside a tall one in a grid row, and with fewer tracks than columns the stacks wrap in column order.
- **A refused command says so where you are.** One plate docks at the bottom of the page (`ActionNotice`): what didn't respond, Retry where repeating it is safe, and Dismiss. While a panel is open the page behind it can't be seen or reached, so the plate docks at the foot of the panel, and goes back to the page when the panel closes. A question or a keypad says its own failure in its own line, so the plate stays out of it.
- **The keyboard is never dropped.** A question or keypad that goes gives the focus to the panel's close key, where a panel's focus starts; while one is on its way its keys lie flat but stay focusable (`unavailable`, never `disabled`); Dismiss gives it back to where it came from (`useNoticeFocus`). A picture's focus ring is drawn on the window itself, in the screen's ink, since the well round it clips one outside.
- **What a key says holds what it prints**, whole, for voice control (`Lock again, Garage side door`). A latching key that can't act and isn't on claims no off, and an unavailable entity's says `unavailable` in its name.
- **The nav is a plate of keys at the bottom** (`NavBar`): the module's plate, docked as the page scrolls, holding a key per destination (an area of this page, a page of the card's own, another dashboard), its word printed on it. Where you are is the key that stays down, sunk to the plate's face, as a group's chosen key does: no LED, since a place isn't on, and no colour, since it sets nothing. A tap still answers, an area's jumping back to its top. A key that leaves the dashboard carries a small arrow. Keys keep their widths while they fit, then narrow to their longest word, a two-word name taking two lines, so a phone holds four; a row that still doesn't fit scrolls under the plate's edge, the cut key saying there is more, the current one kept in view. It is page furniture, not a module: nothing on it reads a state. A page with one destination has none; so does a wall panel, unless its YAML lists one. A rejected command rides the dock above it.
- **Far is type, never size** (`viewing="far"`, YAML `viewing: far`): a wall panel read from across the room sets its modules' print a step up (names 14 px, the area and screen lines, legends and key words 12 px, the alert line 13 px) and its screens' figures a weight up, from light to regular, since thin strokes vanish at a distance. Heights don't move; the leading tightens instead, so the far page fits where the near one did. A row's name may take two lines rather than truncate, and a wall's columns never narrow below 340 px for more of them, since a cut name defeats a wall read from across the room: a row's 300 px keeps its name whole near, but a step up a 303 px row's name box is 96 px, which cuts `Thermostat` (120 px) and wraps `Living room blinds` past two lines. Width can't tell a wall panel from a tablet in the hand, so far is never inferred. A detail panel is opened up close, so it keeps the near type.
- **Mix footprints by column, not by row.** A column of a wall panel leads with whole modules and takes 64 px rows under them; a row of whole modules stays whole, so screens line up across it.
- **A wall's column names its area.** In a row of column stacks, a column whose modules share one area prints it as the column's legend, with its rule, and its plates leave it off (`AreaLegend`); a column of no one area keeps the legend's height unprinted, so the columns' tops line up, and a long name ends in an ellipsis. The stacks keep their legends as they wrap, each still one area. A row of stacks that holds a row takes the row's 300 px track, as a row of rows does, so its names stay whole: fewer columns, never narrower ones. `layout: wall` lays the house out this way (spec/deploy.md → The wall layout): its page takes the panel's whole width, past the 1240 px every other page stops at, and puts as many areas across as fit at 340 px a column far (Far, above; 300 px near), measured by the page: three at a 1280 px panel, four from about 1430 px, two on an 800 px portrait one; each column's whole modules over its rows, and the alert line still names an urgent state in a room past the first screen.

## Priorities

When two rules pull apart, the earlier priority wins.

1. **Truth.** The screen never invents a value. No reading is blank segments with the reason in words, never `0`.
2. **Safety.** An alarm is found first, from across the room and without colour. One stray press never unlocks or disarms.
3. **One part, one meaning.** A key is pressed, a fader or dial is set, a screen is read. No part borrows another's look.
4. **Fixed places.** The same information is in the same place on every module, whatever its state.
5. **Plain words.** A key prints what it does. A warning's word is the last thing on its line to be cut.
6. **Economy.** Colour, light and movement are spent only where they carry meaning.
7. **Instrument character.** Alloy, print and segments give the skin its feel where nothing above is weakened.

## Trade-offs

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

## From the exploration and the references

Kept selectively from the exploration (`ha_01_universal_home_assistant_field_console.html`): the alloy and black finishes, module plate, keys with LEDs, dark screen and orange parameter. Climate also keeps the useful current-temperature-first readout and compact mode key bank; its normalized entity capabilities, not the prototype's fixed console, decide what appears.

Changed after looking at TE's own product photos (OP–1 field, OP–XY, TX–6, EP–133 K.O. II): monospace became a wide geometric sans; orange moved from "on" to naming a parameter; keys and plates lost most of their depth; the striped fader thumb became a round one in a thin slot; the screen gained a pictogram; the fader gained a printed legend; the perforated page became plain.

Left out: screws, scanlines, speaker grilles, entity ids as labels, blur crossfades and staggered entry, click sounds, and the console chrome (banks, patch bay, command bus).

## The module sections

One section per module, for what only Field does and nothing else holds: a decision, its reason, or a behaviour no test covers. What both skins do is in [cards.md](cards.md#the-card-sections), under the card's name.

## Light

- **The bulb's base lights whenever the lamp is on,** and the brightness fills only the part above it, so 3% still reads lit. The fan's hub does the same for its first speed.

## Climate

- **The key is a round thermostat's dial,** so a column of modules tells it from a room sensor's thermometer.
- **Under 266 px the screen's one meta line keeps what the unit is doing,** since the fader's legend prints the target.
- **Where the two limits of a range meet,** two half thumbs share the place, each with its own keyboard focus.

## Sensor

- **The thermometer** is lit to its bulb at −10 °C and to its top at 40 °C.

## Weather

- **A row's line says a warning, else rain or snow on its way, else the sky,** since a weather has no area of its own.
- **The panel's hours, and its days, are each heard as one description,** not column by column.

## Toggle

- **The key carries the mode's own glyph,** so a column of modes tells them apart.
- **The panel prints what a duration ends at under its key** where that has a name (`07:00`, `No end`). 30 min and 1 hour print none.

## Humidifier

- **The glyph is mist rising from the unit, or a dehumidifier's grille over its tank,** so a column of modules tells the two apart.
- **Under 266 px the screen's one meta line is the one the module doesn't already say:** what the unit is doing beside the fader's legend, or the room's humidity beside `OFF`.

## Sound

- **The key has the row to itself:** the volume is in the panel only ([cards.md](cards.md#using-the-sound-card)).

## Cover

- **`SHUT`, not `CLOSED`,** which doesn't fit a row's screen.
- **The key's glyph is the cover's own kind, drawn open or shut,** so a column of covers tells them apart.
- **The window fills from the bottom up,** as daylight under a blind that rolls up. In a row `OPEN` and `SHUT` keep it beside them, as a lock's and a binary sensor's words keep their pictograms, so their figures line up.

## Alarm

- **The mode keys stay on the module only while every glyph keeps 44 px.** With four choices on a plate under 200 px, five under 252 px or six under 304 px, one key takes the row: it disarms, cancels, or opens the panel's mode keys.

## Owlet

- **The heart rate leads, not the sleep state as in Orb:** a word as wide as `AWAKE` doesn't fit a row's screen, and a number does. The sleep state has the first line. An urgent warning moves it to the second, and in a vitals alarm the other vital or the next alert takes its place, so the panel's screen keeps it.
- **The heart beats as a sign of life, not at the measured rate.** Home Assistant gets a new figure every few seconds at best, so it can't flash with the pulse. Only its colour changes, never its fill, since a pictogram's fill means an amount.
- **Both meta lines stay under 266 px,** since nothing else on the module says them.

## Lock

- **While jammed, Lock again has its row to itself** and Open door moves to a **Door** group of its own, so the key that secures the door stands alone.
- **The panel lists a low battery while the lock is jammed too:** on the plate the jam outranks it.
- **There is no today:** a lock's day is its last change, said with who made it.

## Fan

- **A fan with up to ten speeds says its step** (`2/3`), as its own buttons are numbered.

## Guest wifi

- **The network is printed on the plate, as on a router's label,** so a guest reads the name to pick and the code to type in one look.
- **The code is smaller than a reading's figure,** so a voucher's ten places fit a module. On the narrowest modules it has the screen to itself, since the panel says the rest.
- **A password is printed as it is typed,** never in Field's upper case. The module cuts a long one; the panel's screen grows to hold it whole.

## Binary sensor

- **A clear detector says `OK`,** so a clear smoke detector never reads as switched off.
- **`SMOKE` is the one figure with a fifth place,** as the alarm's `ALARM` is.

## Camera

- **The window is pressed, never the screen.**
- **The meta lines expand `REC` and `LIVE`** and don't repeat `IDLE`.

## Media player

- **The artwork hangs 3 px past the pictogram's place on either side,** so the figure doesn't move between tracks.
- **Next lies flat while nothing is loaded,** so the row never reflows.
- **How far in** is a thin rule along the screen's foot, and in the panel the screen's clock and the Position fader. A stream with no length has none.
- **Position takes the second parameter's colour,** since the volume keeps the first.
- **The Open key's arrow leaving its box** is the nav's sign for a key that leaves the dashboard.

## Numeric

- **A row keeps its pictogram and lets the unlit places go,** so its figure lines up with the sensor, lock and binary sensor rows beside it. Under 300 px every row's pictogram goes, and this one's unit with it.
- **A row shows the unit only where it fits whole,** measured by the screen and never counted. Otherwise it is still heard.

## Vacuum

- **The line under the panel's keys goes by the state alone,** whatever the keys can do: `Pause stops it where it is.` while it cleans, `On its way back to the dock.`, after an error to clear what went wrong and start it again, else `Start sends it out to clean.`

## Calendar

- **On 12 hours a row's line says when before the title,** and another day's clock before its day (`9:30 AM Tomorrow · School trip`), so a clip cuts the title and the day. The screen can't hold the period, so it has to stay in sight there.

## Sun

- **The figure stays bright while the sun is down,** since a sunrise to come is not a resting state.
- **`SET`, not `DOWN`,** which is wider than `OPEN`.

## Dyson

- **The heater's target is set in steps, not on a fader:** the second parameter's colour is the dial's.

## Valve

- **The pictogram is the valve symbol of a plumbing drawing,** two cones on a stem, since a tap would be wrong for gas. The key shows the lever instead, along the pipe or across it, as the valve on the wall does.
- **A reported position with no fader is neutral,** as a cover with none is: the parameter's colour belongs to what a fader sets.
