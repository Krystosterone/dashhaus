# Orb skin

Orb (`src/skins/orb/`) is the dashboard's primary skin: React + TypeScript cards for Home Assistant entities, on the same entity models and Home Assistant hooks as Field, with its own card system, bundles and dashboard furniture. Its Lovelace card is `custom:dashhaus-orb`, drawing a whole dashboard from YAML. Stories are under **Orb** in Storybook, where **Foundations → Design rules** draws this file with live stories after its sections (edit it here, not the page); Palette, Parts, Color temperature, Compact rows and Worst case show the rules across cards, and **Dashboards** composes example pages.

This file owns Orb's design rules. The skills in `.agents/skills/`, Studio, Storybook and the site use them and never restate them their own way; where another text differs, this file wins. Field's distinct hardware language is in [field.md](field.md); per-card behaviour is in [cards.md](cards.md); deploy and YAML are in [deploy.md](deploy.md).

## What you see, what it means

The site draws this table on Orb's page, so its words are for people.

| What you see | What it means | Example |
| --- | --- | --- |
| Raised surface | Press it | `Pause` on a vacuum that cleans |
| Recessed groove | Slide or set it | A curtain at `Open · 70%` |
| Plain figures, with no button around them | Read them | `21.4°` with its humidity |
| Tinted round button and switch | The device is active | A blue button beside a sound that is `On` |
| Glow | Light, heating, cooling or daylight is at work | A lit lamp, a heater that runs |
| Coral words with an outlined marker | Look when convenient | `Battery 8%` |
| Coral words with a solid marker | Act soon | `Jammed · may not be locked` |
| Filled coral pill | Act now | `Low oxygen` with `84% O₂` |
| Dashed circle | Unavailable, and nothing else | A shelf strip last seen at 10:42 |
| Button in the opposite shade, near-black or near-white | The one urgent action | `Unlock`, after its question |

## Orb design rules

A rule with an ID (`ORB-D01`) is a decision that Studio draws beside its examples (`design/patterns.json`). The ID follows the rule's bold lead, its own paragraph is the rule in full, and the points under it are the detail. A decision keeps its ID when its wording improves. One that is replaced is never reused: the new decision takes the next number.

- **One card, one model.** A direct model is one Home Assistant entity; a composed model is a primary entity plus companions its hook composes (a sensor's device readings, a sound machine's volume, the weather's air quality and sun, an Owlet sock's sensors). Composition never reaches the card or the page: every card takes one `entity` prop and one footprint, and joining cards into one surface is the bundle's job.
- **One modular footprint system.** Every card type and both bundle types use the same 60 px unit and 8 px gap: `compact` is 60 px, `standard` is 128 px, and `featured` is 264 px. In general, n units occupy n × 60 + (n − 1) × 8 pixels.
- **Height never changes with state, entity type or width.** Set `footprint="compact" | "standard" | "featured"` on any tile; the default is `standard`. Width may simplify the internal arrangement, but it never changes the footprint or promotes a standard card to featured.
- **Size from the container, not the viewport.** Container queries adapt the anatomy at 260 px and 440 px. Below 260 px a standard card keeps its orb, control and tappable name in the same places; a bare reading icon drops its empty orb-sized box so the name keeps its room. `featured` explicitly adds the Today strip and a large readout when that figure is not already printed on the control; below 260 px the readout yields to the orb. History remains in the sheet for smaller footprints.
- **No expanding cards.** More detail opens in a sheet (bottom sheet on phones, centered panel on wider screens), from a tap on the card's name (marked by a small chevron after it) or a press and hold on the main control. Below 186 px the chevron shrinks and stays beside the name. The tap area spans the header (name and readout) under the orb; in compact rows it spans the title column, stopping 8 px short of the control, or the whole row when there is no control. No card spends a column on an open button; the only circle button is the sheet's close.
- **A featured card with nothing to feature.** Where a featured card's featured content is missing (a code with no QR code, a player that names nothing, a vacuum given no day to draw), it writes one quiet line in that content's place, in the card's own words (`No QR code`, `Nothing playing`, `No title`, `No cleaning history`), with no container: a dashed outline means unavailable and a groove means slide or set, so neither can draw an absence. Every card uses the one part, `FeaturedEmpty` (`hd-empty`), and nothing else fills the room: the readout keeps its size and the card its height, so the same card never looks different with its data. Unavailable, the slot already says why.
- **One UI language.** Every signal has one meaning: shape says what you can do, fill says state, a dashed outline says unavailable. A value round a circle (a fan's aim) is turned on the `Dial`: a ring of ticks lit in the accent where it acts, and a ring knob on a stem, the card drawing its own picture in the middle. **Orb / Foundations / Palette** shows each one, and **Orb / Foundations / Parts** each part across its states.
  - **Shape says what you can do.**
    - **Button** (`--btn`, raised): tap it. Orbs, toggle pills, the stepper's and open/close buttons, chips, keypad keys. A disabled button with nothing to do now lies flat: no fill or raise, its words in `--ink-3`, and it takes no press. The guarded sheet keeps its surfaces: its keys and its action dim in place while they can't be pressed (the code is empty, or a press is under way).
    - **Groove** (`--groove`, recessed): slide or set along it. Brightness, curtains and shades, the heat/cool range, the alarm's mode switch, a countdown, a track's position. A groove whose value asks first (a gate's position, a declared level that `asks`) draws where it is slid and asks in the sheet once a tap or a drag lets go (`onCommit`), its name ending in `…` as every action that asks does; while the question stands it shows the value asked and takes no press (`disabled`), and Cancel puts it back where the entity is.
    - **A readout has no container.** (ORB-D03) Look at it: sensor readings, today's temperatures, a view-only alarm. It has a bare icon and no disc, and its figures have no fill, raise or groove, so nothing that can't be pressed looks pressable. The main figure leads. Tapping a readout still opens details.
      - Having no edge of its own, a readout keeps the inset a pill gives its label, so it never meets a compact row's curved end; on a standard card its main figure takes the large-readout voice and fills the control row. Its other figures sit in the shared metric grid (`hd-bar`, each `hd-metric` a `hd-label` caption over its value), left-aligned in a proportional second track (`hd-bar--pair`: at least 0.325 of the row and 44 px, a step tighter under 260 px), so a column of readings lines its second figure up; a figure is never pinned to the card's right edge. From 260 px the figures line up with the name; a forecast, a long network code or a featured headline can use the full width.
      - **A readout's second figure is whole or gone whole.** It follows the first, so it is what gives way (cards.md → A warning's words fit a row): it takes the width it needs beside the first, and where the two don't fit whole side by side it goes whole, and the first takes the row (`Closed` alone on a 170 px door; since when is still the status line's last fallback and the sheet's small print), never cut and never past the card's edge. Only where the first is words rather than a figure, a calendar's event title, does the first give way instead, clipping so the second keeps its time and period whole (`Until 12:15 PM`). The Storybook run fails a readout figure past its card's edge.
  - **A pill says what a press does.** (ORB-D01) The state is plain text, and only the raised verb takes a press. The two stand side by side from 260 px on standard and featured cards and from 400 px on compact rows. Narrower, the verb stays whole and the state moves to the line under the name. A verb that asks first ends in `…`.
    - A pill's words keep to its one line and end in an ellipsis where they give way, never cut at its edge; a cue after its state word (a toggle's `Until 07:00`) gives way before the word.
    - Where a pill carries a state and what a press does (`TogglePill`'s `action`: a player's `Playing · Pause`, a vacuum's `Paused · Resume`), the press is whole, the state giving way before it (`Updating firmw… Turn off`), and under 260 px on a standard card the pill says the press alone (`Pause`, `Turn off`). The state it dropped then leads the status line (`Said`: `Playing · Radio Paradise`, `Updating firmware, do not unplug · Kitchen`), after a warning where one leads (`Battery 15% · Paused`), so a narrow card still says it once; the pill's spoken label says both everywhere. The Storybook run fails a pill cut at its edge, and a press cut anywhere.
  - **Values sit on their control.** (ORB-D02) A level shows its value beside a slim groove from 260 px, or above it on narrower cards and compact rows, never under the handle. The groove fills only while the level is in effect. The fill and handle share one colour. Otherwise the groove is empty with a hollow handle, and it can still be set.
    - On standard cards the handle sits about 16 px above the bottom edge. The touch area stays at least 44 px tall.
    - A cover follows the same layout for its opening. Its groove gives up some travel, so `Closed` reads the same beside arrows or a groove.
    - Where a fill passes under a label, the label flips to `--on-accent`. No floating capsules.
  - **Two buttons change one value, or close and open a cover or a valve.** (ORB-D08) Both stay raised on one centre line, never in a shared track. From 260 px, the value and its label sit on the left with both buttons on the right. Smaller and compact cards show the value between the buttons. Stop takes the value's place and stands as tall as the two raised faces at every size; its touch area keeps the row's full height. A disabled end lies flat and keeps a quiet circular outline.
  - **A guarded action asks in the sheet.** (ORB-D06) It never runs from one press on the card (skins.md → Rules every skin keeps). The sheet names the action and the device, says the consequence in one sentence, and offers Cancel first, with focus, beside one inverse button that repeats the verb. When the entity needs a code, the keypad replaces the question.
  - **A countdown keeps its digits and its action in place.** (ORB-D10) The digits are centred in the track by what is visible, not by their line box. The action beside them keeps an even inset and stays visible throughout the delay.
  - **A groove that sets a loudness or an output fills only while it sounds** (cards.md → What every card shows → A level that is a loudness): the sound colour fills a volume's groove only while its output is active and unmuted. Unfilled, it is the empty groove with the reason before the value on it (`Off · 62%`, `Muted · 45%`, `Paused · 30%`), never a full groove beside silence, and setting it never switches the output on.
  - **A groove that runs on by itself** (a track's position, in a player's sheet) fills its played part with an ink tint, the alarm countdown's, never the accent: a position is a fact, not an "on", and the card's colour marks active levels. Its clock sits on it, the time played at its start and the length at its end; while a finger or a key is on it the time played is where it will play from, in the full ink, held still, and it is set once, when let go.
- **One palette.** A neutral surface holds the controls. Colour shows which controls are active, in one colour across the dashboard. Icons and names identify devices.
  - **Neutrals** for everything by default. Off is the plain surface: a raised button, or a groove with nothing in it.
  - **The accent** (`--brand-c` and `--brand-h`) marks active controls, selected choices, navigation and the current hour. Sky is the default. The Lovelace card sets it once with `accent`. The current hour uses `--accent-strong`, and an active control uses `--tone`: the same hue, deeper.
    - **A card can take its own colour** from the palette (YAML `color`, `CardColorContext` in React): sky, sage, yellow, orange, pink or lilac (`shared/palette.ts`). It replaces the accent on that card and in its sheet, and nowhere else. A card takes a name, never a free hue, so any mix stays one family. A bundle's members each keep their own.
    - **Coral is not in the palette:** it means a warning. A dashboard's `accent` still takes any `{ chroma, hue }`.
    - **On is the model’s active set** (cards.md → One active signal). A pressed orb and its toggle share a tint. They keep it while a player buffers between tracks.
    - A binary toggle shows its state with words and the position of its thumb. Compact rows keep the thumb alone. Keep the words for an unknown or assumed state and for an action that asks first.
  - **Glow is energy at work.** (ORB-D07) Only a lit lamp, heating or cooling that runs, and a cover that lets daylight in (`data-role="energy"`) add the orb's bloom and, on standard and larger cards, the glow. It never changes the tint, and it is never a warning: a card with a warning does not glow. In one column the first glow shows in full and later ones at half (Dashboards → Composing for a glance).
  - **Dashed means unavailable, and nothing else.** (ORB-D05) The orb, or a reading's icon, has a dashed outline with no fill, raise or tint. The control gives way to muted words, with the time of last contact where there is room. No old value stands in for a live one, and the height does not change.
    - A reachable device with unknown state still takes commands, so it is not dashed.
  - **No disc** means a reading: read-only cards (sensors, weather) show a bare icon where controls have an orb, so a reading never looks like a control switched off. On cards the bare icon is only as wide as its glyph, so its edge meets the content edge as a disc's does; compact rows keep the orb's box so every row's icon shares one column. A reading's large figure is its slot, so a featured reading keeps it there instead of repeating it in the header.
  - **A picture is a readout** (`Picture`): a camera's still or a player's artwork, all colour and no token, so it is contained rather than coloured: a neutral well of a fixed size, the frame in it, never a word over it (how old a still is goes on the status line), never a glow or the state's colour, never inside an orb (the orb's fill is its state), never in a compact row. Unavailable is the dashed well with no frame at all, and takes no press or focus; a card whose well is a column beside its words drops the column instead, so its slot keeps `Unavailable · Last seen 08:20` whole. Pressed, it opens the live stream or the details; the card's name still opens the details, as on every card. Its lifecycle is core's (core.md → Pictures).
  - **Inverse** (`--inv-bg` / `--inv-fg`) is for the one urgent action (Stop, Disarm, Cancel, the keypad's Enter), never a state. In dark mode it is near-white, so as a state it would outshine the accent.
  - **A warning is marked by shape, never by a second ink.** (ORB-D04) Its words start on the name's text axis in coral, with a marker after them. An advisory marker is outlined; an urgent or alarm marker is solid. The reading keeps its own ink, except the figure that a vitals alert is about, and the card does not glow. Coral separates problems from active heat and light.
    - Each level a card's model ranks (cards.md → What every card says) has one place: an **urgent** or **advisory** warning starts on the name’s text axis with a trailing marker (`AlertStatus`), and the readout keeps its own ink, so the figure is never a second warn channel.
    - Urgent is drawn apart from advisory **by shape, never by ink**, so there is still one strength of warn: the advisory marker is outlined and urgent and alarm markers are solid, its mark knocked out in `--on-warn`, read from the card's level (`CardFrame`'s `level`, or `AlertStatus`'s own where a list holds warnings at several, an owlet sheet's alerts).
    - In a compact row whose one cue is its value (no control, `showControl={false}`, or a reading's figures), an urgent warning takes that cue once with a solid trailing marker. A warning in the value replaces its copy under the name. A control’s row keeps its control, which is what to do about it, and an advisory warning leaves the value alone; an **alarm** on other cards fills the slot with `AlarmPill`, its alert on the left and its value or time on the right, in compact rows too (on a card under 180 px the value goes, so the alert keeps the pill; the readout and the sheet still say it), and the status line keeps its plain words under it.
    - The marker's label names the card first, `Warning: <name>: <what>`, or `Alert: <name>: <what>` for an alarm (`Warning: Porch: Battery 12%, replace soon`, `Alert: Hallway smoke: Smoke detected`), in every footprint and in the sheet, so a screen reader moving through a page of cards hears whose warning it is before what it says; the card puts the name before core's words (`src/skins/orb/cards/alerts.test.tsx` draws every card's seeds and holds each label).
    - A featured Owlet card and its sheet keep both readings and their update time and highlight the alarm headline and affected figure. A sounding alarm can fill a pill for a triggered security alarm, or a baby monitor's vitals alert (low oxygen, heart rate).
  - **Every state reads without colour.** Text, icon, shape or position carries it; colour only reinforces. The review is a design check with colour removed, not a WCAG colour-only conformance claim for the palette.
  - **Subtraction first.** At the densest layouts, mute decorative colour, fills, glows and unnecessary markers before adding a hue. No source establishes a hue-count or tile-count limit; do not invent one. No direct study validates the one-colour-orb pattern, and the muted-colour maximum-density comparison is unrun, so no palette or density rule changes on that evidence.
  - **Contrast, both themes.** Semantic colour — the orb and warn states — must clear the applicable WCAG thresholds (4.5:1 text, 3:1 large text and graphics) against adjacent backgrounds in light and dark themes.
  - **Active controls share one tone** (`--tone`), whatever the device: the accent, or the card's own `color`. **Active heating is always orange** (`--tone-heat`), on a thermostat and on a fan heater: a blue heater would look like it cools. Neither `accent` nor `color` changes heat or a warning. The sun in the sky keeps the same orange, as a picture of the weather. In light mode a dark symbol sits on a coloured disc. In dark mode the symbol carries the colour on a tinted disc. The level fill and handle use the tone. A dark edge defines the fill on light backgrounds, so a bright colour stays distinct without darkening. Only the lamp’s sheet shows its actual hue. The model determines the role (`energy`, `state` or `reading`) through `paint()` in `shared/ui.tsx`.
- **An Owlet card leads with sleep until a vitals alert.** (ORB-D09) Sleep leads an ordinary check, and a vitals alert takes its place. Heart rate and oxygen stay together, on one baseline and with their units. In a compact row, stale readings give way to the time they stopped and a warning marker.
- **Compact groups.** In a titled single column, consecutive compact cards share a surface with fine dividers. A taller card or a bundle ends the group. A room heading replaces repeated room names. In a wall column, a control named after the room uses its device type unless YAML sets its name. When the page title identifies the room, a section or a YAML page or row names it through `area`.
- **Compact cards carry their own identity.** (ORB-D11) Every compact card shows a stable domain icon in its orb, a concise primary identity, and one state or action cue. Colour reinforces the state; it never defines the row. Icon size, stroke weight, text slots and action placement stay stable across card types.
  - Every row shares one outer shape, whatever its domain. A badge marks a condition that matters (unavailable, active, travelling, an alert), never the row's colour again.
  - The cue: climate shows its mode and setpoint, a cover its position or travel, a light on or off and its brightness.
  - The area line carries the room, or the climate's current temperature and action; under a titled bundle's lid, which names the room once, a part's area line carries its own detail instead.
  - An urgent warning is the one cue that may take the row's: where that cue is a value, the warning stands in its place with a trailing solid marker (ORB-D04), so a leak sensor's row says `Leak detected` where it said `Wet`; a control stays.
  - At 400 px and wider, compact rows share the standard control’s 16 px inset and 12 px gap, and the name starts at 72 px. A joined half-row keeps its smaller inset. Narrower rows give space back to long names, warnings and controls.
- **One state vocabulary.** The sheet omits a header figure when the control or the status already gives that value. A pending position uses Target to distinguish it from the current value. A state word appears once: simple toggles carry it on the control; climate and humidifiers carry their action on the status line and use **Turn on** as the off-state control. Each domain has one pair: On / Off (lights, modes), Open / Closed (covers, valves), Armed home… / Disarmed (alarm), Locked / Unlocked (lock), Heating · Cooling · Idle / Off (climate). Transitions use the verb: Opening, Closing, Arming, Disarming, Locking, Unlocking. An unreachable card says **Unavailable**. Its Today strip says since when. In details the footer gives the last contact time once. Controls keep their room on the status line (a compact thermostat can show the last contact time when the room is absent), and readings say "Unavailable" on the status line in place of the room as well as in place of the reading. Weather keeps the word in the reading alone and says “No forecast” in the featured space. Otherwise the status line falls back in one order on every card, saying the first it has: the warning (with a trailing marker), then the card's own cue (what is playing, a lamp's colour, a sound's volume), then the area, then since when (`Since 08:16`, from its `lastChanged`), then nothing. It never repeats the slot's word: the state is said once, on the control or as the value, so a status line with nothing of its own to say is blank rather than say it again; where a narrow pill says only what a press does, the status line says the state instead (One UI language → A pill says what a press does). Punctuation is one rule over core's words: an in-progress word ends in `…` (`Locking…`, `Waiting for the lock…`, `Checking…`), a sentence in `.` (`Didn’t go through. Try again.`). A control whose action asks first ends its name in `…` too, the verb's name and its pill's word (`Unlock Front door…`, `Unlock…`, `Open door…`), and no other control does (spec/skins.md → Rules every skin keeps); its sheet says once what asks first, in a `hd-note` line (`Unlocking asks first.`), while no question stands.
- **Readout type.** Orb uses Urbanist for names and Archivo for large figures. The large readout says a figure or a word, and its size follows which. A figure (a temperature, a level, a volume) takes the number's size, up to 44 px on a card and 40 px in the sheet. A word (On, Locked, Armed home, a fan's named speed, Smoke, Idle) is marked as one (the frame's `readout.word`, `hd-num--word`) and set a step smaller and a little looser: up to 38 px on a card, and 30 px in the sheet on every card. A word an integration may name its own way (a vacuum's Emptying the bin, a player's Muted) is a step smaller again on the card and cut with an ellipsis (`hd-num--long`), and the same 30 px in the sheet. On cards, a resting reading such as Closed or Idle uses 24 px. Active words can grow to 30 px when the space permits. From 260 px, plain states beside a control and a view-only alarm mode use 17 px. A mode selector keeps its smaller labels to fit all choices. The sheet's 30 px is one rule in `shared/card.css` for both, and a card never sets its own size for a word.
- **Paired readings.** From 300 px, a fine divider separates the secondary reading from the main figure. Keep the divider in the column gap so the second reading still disappears whole if space runs out.
- **The status line keeps its type.** It is `--type-status` on every card at every width (`--type-status-compact` in a compact row), and the marker after a warning keeps its `--type-cue` size: a line too long for its card clips after its word, never steps its type down. Its sizes are `shared/card.css`'s alone, and a card never sets its own (`styles/rules.test.ts`).
- **Light and dark themes** come from the tokens in `src/skins/orb/styles/tokens.css`, keyed on Orb's own `data-orb-theme` (`shared/surface.ts`): the Lovelace card sets it on its host from its YAML `theme`, and the Theme toolbar sets it on `<html>` in Storybook. Never use a colour literal in a card's CSS.

## Motion and touch rules

Applied from [Emil Kowalski's design-engineering skills](https://github.com/emilkowalski/skills).

- **Easing tokens only:** `--ease-out` for anything entering, exiting or answering a press, `--ease-in-out` for movement on screen, `--ease-drawer` for the phone sheet. Never `ease-in`, never `transition: all`.
- **Durations:** presses take `--press` (160 ms). Fades and jumps take 160 to 300 ms. The phone sheet takes 380 ms in and 240 ms out. Exits are always faster than entries.
- **Only `transform`, `opacity`, `clip-path` and colour changes animate.** Never layout properties: `width`, `height`, `padding`, `margin`, `top`, `left`. The glow is its own layer that fades with opacity. Bar fills use clip-path. Knobs and markers ride layers moved with transform. State colours fade on `background-color`, `color` and `box-shadow`.
- **Not everything animates.** Keyboard steps and drags never animate: the value follows the finger. Only a tap that jumps a track animates; the slider primitive (`packages/core/src/primitives/slider.ts`) sets `data-anim` for that. A control kind entering after an entity state change may use one `--press` opacity/scale handoff; reduced motion keeps opacity only.
- **A clock runs on by itself** (cards.md → What every card shows). Something that moves with time while it is shown (a player's position) is worked out once from what Home Assistant reported and then left to CSS: a linear `clip-path` fill as long as what it measures, and a clock whose places are strips of digits stepped through by their own linear animations, as a segment turns, never `steps()`. Nothing re-renders every second; held with `animation-play-state` while paused, and drawn again (a new `key`) when what it was worked out from changes. Seeking it (the sheet's position groove) switches its animations off while held (`data-held`), so the values drawn under them show the target, and draws them again from where it was let go; nothing remounts as it moves.
  - **It cuts, never slides:** a hard cut between stops, the stops written to four decimals, so the slowest place's cut is never a visible slide.
  - **It stops at the end** of what it measures: the fill holds its end (`forwards`), and each place turns only as many times as there is left (a finite `animation-iteration-count`, its end held), so it never counts past the length.
  - **It starts from the fractional position:** the fill and each place start where it is, a negative delay of the seconds into their turn, fractions included, so a place turns when the fill says it should.
  - **Reduced motion keeps it:** a fill growing by a pixel every few seconds and a digit that turns are a clock, and a hard cut is not motion.
  - **A dashboard's `quiet` draws none:** no fill and no clock, since a held one would lie and a running one changes by itself (the media player card's `quiet`, from the Lovelace card's YAML).
- **Sheet motion uses CSS transitions plus `@starting-style`**, so closing mid-open reverses smoothly.
  - A flick (0.4 px/ms over the last 100 ms) or a drag past 30% of its height (capped at 140 px) dismisses it.
  - Dragging up meets growing friction.
  - Only one pointer at a time.
- **Every control gives press feedback on `:active`.** Scales are 0.92 to 0.98: small buttons go lower, wide pills stay near 1.
- **Hover styles live under `@media (hover: hover) and (pointer: fine)`.**
- **Reduced motion means gentler, not none.** Fades and color changes stay; scaling and sliding go.
- **Tracks** (brightness, volume, a cover's or valve's position, warmth, heat/cool range) are one part, `Track` in `src/skins/orb/shared/ui.tsx`, and take pointer input on its hit layer with `touch-action: pan-y`. Each card brings only its fill. The heat/cool range's two-thumb wiring (`useRangeSlider` into `Track`) is the one exception, in `cards/climate/RangeBar.tsx`: it becomes a part when a second card has a range, not before.
  - Touch values change on a tap or a sideways drag, so a vertical scroll that starts on a track changes nothing.
  - The handle and the fill stay where they were put until Home Assistant reports the value, and go back when it refuses it. The figures on a track, its heading and a range's handles say only what is reported (`spec/core.md` → Interaction primitives).
  - A hidden range input stays for keyboard and screen readers. A native iOS range input only moves when you grab its thumb.
- **Controls aren't selectable.** No selection, callout or tap highlight, and `touch-action: manipulation` is on. Visible compact controls keep a 44 px hit dimension; crowded alarm modes move to the sheet instead of shrinking their targets.
- **Host page baseline.** The page that hosts a dashboard needs:
  - `viewport-fit=cover`, so the bottom sheet's `env(safe-area-inset-bottom)` padding works.
  - A `theme-color` per scheme.
  - Zoom left enabled.
  - `body.ha-surface`, which also stops pull-to-refresh on the page.
  - See `.storybook/preview-head.html`.
- **Worst-case data:** **Orb / Foundations / Worst case** runs every card at narrow, medium and wide standard widths plus featured and compact footprints against realistic bad values.
  - The values: long and compound names, missing areas, raw floats, readings near zero or far past comfort, no reading yet, handles that meet, and every mode, preset and fan option.
  - A Demo / Worst case toggle switches the data. Check it after any change.
  - Each card's rows sit under its name, and each column is captioned with its width and footprint (`170 px · standard`), in Storybook's own chrome rather than in a card, the same on Field's page.
  - Every card is on it, its `<NAME>_WORST_CASE` from `@dashhaus/core/seeds/<name>`: `verify/storybook.test.ts` fails while one is missing, and `new-card` adds a new card's row. **Field / Foundations / Worst case** draws the same seeds on Field's modules.
- **Compact cards without a control.** Every card accepts `showControl={false}` when `footprint="compact"` (default true). The card then has no pill, bar, stepper or switch: the value replaces it, and tapping the row opens the detail sheet. An actionable orb keeps its tap (switch) and hold (details). This works in bundles because bundles use the same tile contract. **Foundations / Compact rows** shows every card both ways.
  - A reading keeps its figures, units, spacing and accessory position in both modes. Only the tap target changes. The frame draws the reading once and gives it a button only when the row has separate targets.
  - An urgent warning uses the same compact readout in both modes. From 320 px, its 14 px words and solid marker end at the reading inset. The reading button keeps a 44 px target. When the whole row opens Details, it has no second button for the reading.
  - A reading alarm opens Details like any other reading. When a whole row opens Details it has one keyboard stop. A security alarm keeps its own action.
  - The frame centres a compact title accessory beside both lines, including when the value moves under the name; aligned to the name alone, it would sit above the readings. A card supplies its contents and accessible label.
  - The value is short where the status line already says the rest: the thermostat shows its mode and setpoint ("Heat · 21.5°"), a mode "On", the home row its temperature.
  - Under 320 px a compact card already gives up its inline control for the value under the name; only the row tap differs when `showControl={false}`.

## Bundles

Bundles use the same footprint matrix as standalone cards. Members are ordinary tiles with their own tap, long-press and sheet behavior; the bundle owns their footprints and draws one outer card.

**Joined** — equal compact members side by side, with no extra header. Any card type is valid.

```tsx
<JoinedBundle label="Sleep">
  <ToggleTile {...novaSleepMode} />
  <ToggleTile {...doNotDisturb} />
</JoinedBundle>
```

- The bundle forces every member to `compact`; caller-provided footprints cannot create mixed density inside it.
- One horizontal row is 60 px. When members stack, total height follows the same formula: two are 128 px, three 196 px, four 264 px.
- Members stack once each would get less than about 170 px (two under 340 px wide; three under 510 px; four stack under 450 px and go two by two through 599 px).

**Lead and rows** — one standard card followed by compact cards.

```tsx
<LeadBundle lead={<ClimateTile {...secondFloor} />}>
  <ClimateTile {...dysonHeater} />
</LeadBundle>
```

- The bundle forces the lead to `standard` and every row to `compact`, regardless of caller props.
- The same 8 px gap separates members. A lead plus one row is always 196 px.
- Row orbs line up with the lead. Tap a row's name, or hold its orb, for its details.
- The lead's history remains in its sheet. The sheet lists rows under "Also in this bundle", live; opening a row's sheet stacks it above the lead sheet.
- Keep state above the bundle (as with Home Assistant, where it lives in `hass`): rows appear in the card and the lead's sheet, and both copies must show the same entity. `src/skins/orb/bundles/demo/DemoBundle.tsx` shows the demo-hook version.

`SheetExtra` (in `shared/ui.tsx`) supplies the lead sheet's live rows.

**Titled** — the parts of one thing, usually one device split into several entities, under a lid that names it and its room once.

```tsx
<TitledBundle title="Sound machine" area="Baby Room">
  <ToggleTile {...power} />
  <LightTile {...nightLight} />
  <SoundTile {...whiteNoise} />
</TitledBundle>
```

- The lid is one 60 px unit: the title, and the room on the line under it, the same two lines a card's name and status make. Omit the room on the lid when the section heading already names it. Every member is forced to `compact`, so a lid and three parts are 264 px, the featured height.
- The lid sits above every part, so what it says covers them all. Name each part for what it is on the thing ("Power", "Night light", "White noise"), never "Sound machine power".
- A part in the lid's room drops the room from its card (`useCard` resolves it through `BundleLid`) and its status line says its own detail instead: since when (a toggle), its warmth or colour (a light), its volume (a sound). A part somewhere else keeps its room.
- The lid is a heading, not a card: it opens nothing, since a sheet of the same rows would only repeat the bundle. Each part opens its own sheet, which, seen without the lid, says whose part it is: "Sound machine · Baby Room".
- Use it when the members make up one named thing. A lead bundle is for one member that matters most with related rows hanging off it.

## Dashboards

`DashboardPage`, `CardGrid`, `Section`, `Columns` and `Cell` are optional composition helpers for hand-composed pages; the footprint contract does not depend on them. The Lovelace card draws its YAML rows on a grid of footprint units instead (`dash-row`: 60 px rows with the 8 px gap, so a compact card is one unit, a standard two, a featured four, and a bundle the units its members make), each card on the grid lines the shared placement gives it (spec/deploy.md → The format → Placement). Mixing footprints in a row therefore leaves no hole the YAML didn't ask for, a sidebar of a standard and a compact card stands beside a featured hero, and `align: bottom` moves whole stacks by whole units, never off the rhythm. `CardGrid` is the section-free primitive. Tiles can be mixed directly in it or any CSS grid, grouped by room, urgency, workflow or no semantic concern at all. Every tile brings the same internal density and modular height.

**Composing for a glance.**

- **One hero per screen.** Use `featured` only for a deliberate hero or history-bearing card. Width alone never upgrades a card.
- **Glow follows urgency, not position.** In a one-column `Section`, a one-track Lovelace row or a wall's column, the first glowing card glows full and later routine glows are damped to half; multi-column grids and rows don't damp. A card's level is core's `Severity`, which `CardFrame`'s `level` writes on the article as `data-level`, the attribute Field's module writes (cards.md → What every card says), and it sets a second factor, multiplied in rather than ordered (`dashboards/layout.css`): while the container holds an **urgent** or **alarm** card anywhere, above the first glow or below it, every glow in it yields; advisory never does. That is the set that reaches Field's alert line (field.md → Severity). The factor exists at 1, unflipped, so no glow yields yet: the scan-task comparison (`.agents/skills/attention-budget`) decides its value, and whether it should reach the whole page rather than the container. A card with a level never glows: its warning is marked, never brighter, so `paint()` gives it no glow, and the frame never strips one (`cards/alerts.test.tsx` holds every seed). Only a glow that shows takes the first place: a compact card's, which is hidden, never does, and an open sheet, a modal outside the page's budget, is never damped by where its tile sits, nor takes a place. The `100% / 50% / 0%` damping is a local heuristic, not an external standard; the Storybook run's glow census (`.storybook/glow-census.ts`) holds it in Chromium on every one-column story; **Orb → Foundations → Attention** draws each case, and **Dashboards → Lovelace card → One-track row** the Lovelace row. Orb's budget is spent in place; Field's is the dashboard-wide alert line, which Orb has no counterpart to.
- **Keep the hybrid.** Importance-first on phone and tablet, room/place-first on the wall panel; do not switch the whole dashboard to room-first. No reviewed source fixes a universal relative order between frequent actions and room inventory, or gives a tap-count threshold for cross-room versus room-first work: the order below is our product decision, and room access stays one step away — a section pill or a page, never a filter inside the page.
- **Normal order: frequent actions, household status, then room/environment glance.** Phone and tablet pin actual frequent controls first; the automatic layout cannot infer frequency, so it puts all actionable rows first for the person to refine, then its status bands, the most pressing first (spec/deploy.md → The automatic layout's order). There is no conditional alert region for now; no reviewed source shows alerts must lead. Problems stay in their ordinary section with the shared warn marker rather than moving the layout or becoming brighter.
- **Never glow alone.** Every important state has a non-colour cue: text, icon, position, or meaningful state motion.
- **Use compact rows when alignment matters.** Stack them with the shared 8 px gap. Below 320 px of dashboard content, multi-column grids become one column so primary identity survives; inside a compact card below 320 px, the inline control yields to name and value while the orb keeps its independent action.
- **Compact stays quiet.** Compact cards never glow and their orbs never bloom. Glow belongs to standard, featured and sheet surfaces.
- **Mixing concerns is valid.** Room-first, importance-first and task-first layouts use the same cards; no `Section` or bundle is needed to normalize them.
- **One wall, one column per area** remains the example wall-panel composition, not a requirement of the card system. Its room lead follows Home Assistant's area-oriented default; no first-party Apple or Mushroom wall-panel surface establishes it. The automatic layout draws it with `layout: wall` (spec/deploy.md → The wall layout): three areas across, so a compact card keeps its control and its words at 1280 px, each column in band order under its area's heading. Each column is one track for the attention budget, as a one-column `Section` is. A card under an area heading (`AreaHeading`) leaves its area off, as a titled bundle's members do, and its sheet keeps it; the heading goes when the row's anchors release. A wall panel has no alert region either, so an urgent state in a room past the first screen keeps its warn marker in its column, unseen until someone scrolls; Field's alert line names it.
- **Navigate without hiding.** A page can dock a bottom nav (`DashboardPage`'s `nav`, drawn by `NavBar`, its own stories under **Orb / Dashboards / Nav bar**): one raised pill per section, page or other dashboard, the current one in the solid accent, as a chosen chip is. The dock covers the cards behind it down to the safe edge. Keyboard focus stays above the dock, including a failure row that wraps or stands alone. When the pills need more width, only the strip scrolls sideways to show the current or keyboard-focused pill. A section pill scrolls there and stays lit while that section is read, so the page keeps its importance-first order; rooms that deserve their own page get one rather than a filter. The Lovelace card's `nav` and `pages` are in `spec/deploy.md` → Navigation.
- **Set type for the viewing distance, not the width.** A wall panel read from across the room takes `viewing="far"` (YAML `viewing: far`): section headings, status lines, captions, second figures and warn cues grow and readouts gain a weight step, through the `--type-*` role tokens in `tokens.css`. Metric captions grow from 12 px at a card width of 320 px to 14 px, and a readout's second figure (`--type-figure-sub`) to 24 px at 400 px. A caption is always smaller than its figure and never takes size from it. Width can't tell a wall panel from a tablet in the hand, so it is never inferred, and card heights don't move.

## Priorities

When two rules pull apart, the earlier priority wins.

1. **Truth.** Show what the device last reported, and say when that is unknown. An unavailable lamp shows no brightness, not its last one.
2. **Safety.** One stray press never unlocks a door, opens a gate or disarms an alarm.
3. **Legible state.** Every state reads with colour removed, at the narrowest width the card supports.
4. **Clear action.** What can be pressed looks raised, what can be set looks recessed, and what can only be read has no container.
5. **Calm.** One card leads the screen. The rest stay ready without asking to be looked at.
6. **Rhythm.** Cards share heights and gaps, whatever they contain.
7. **Character.** Tint, bloom and type give warmth where nothing above is weakened.

## Trade-offs

| We choose | We give up | Because |
| --- | --- | --- |
| Fixed heights | Extra detail for a card that has more to say | A state change never moves the card under a finger; Details holds the rest |
| A quiet line in an empty featured card | A fuller picture when nothing plays | Decoration in an empty space would look like content |
| No glow on compact rows | Some warmth in a dense column | Rows are scanned by icon, name and cue, and many small glows cancel each other |
| One colour for every device | Telling a light from a sound by colour | Icons and names already say it, and a warning or a heater stands out from one colour. A card's `color` brings the difference back where someone wants it |
| Heat outside the accent | One colour with no exception | A heater in the default sky would look like it cools |
| One warn ink for two levels | A faster colour cue for urgent | Shape survives greyscale, and coral stands apart from the palette and from heat's orange |
| A question before risky actions | One press of speed | The cost of an extra press is small beside an open door |
| The whole verb before the state on a narrow card | The state in its usual place | A cut verb is a guess; the state still shows under the name |
| Problems stay in their section | A warning at the top of the page | The layout stays where people learned it. On a long wall panel this can leave a problem below the fold |

The last row is a real cost, not a solved problem. The half-strength glow is also a local judgement: no comparison with people has tested it yet.
