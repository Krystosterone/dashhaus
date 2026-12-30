# Cards

What every card says and shows, whatever its skin, and what each one decides for itself. The rules every card follows are in [spec/orb.md](orb.md) and [spec/field.md](field.md); `npm run new-card` starts a card and prints the steps left.

## What a card draws

A card draws one normalized model, and every skin's card takes it as one `entity` prop.

| Model | Cards | What it is |
| --- | --- | --- |
| Direct | light, climate, cover, valve, toggle, humidifier, fan, alarm, camera, media player, sun | One Home Assistant entity and its attributes (a camera's still and a player's artwork are its own `entity_picture`, core.md → Pictures). |
| Composed | sensor, sound, weather, owlet, guestWifi, dyson | A primary entity plus companions its `useHa<Name>` hook composes, found beside it or given as options: a sensor with its device's humidity and battery, a sound machine's volume, the weather's air quality and sun, an Owlet sock's other sensors and base station, a guest Wi-Fi code's join QR code and buttons, a Dyson's air sensors, filters, night mode and heater. |

Composition stops at the hook. The card still takes one `entity`, one footprint and one details surface, so the dashboard, layout and YAML treat it like any other card. "Device card" describes a composed model from one device; it is not a third kind of card.

Interaction is separate: a **control** has a primary action, a **reading** only shows values. A control can be read-only (an alarm with nothing to arm) and a reading can carry a small action (the Owlet's base station switch), so the two are traits of the props, not the model split.

Some domains get no card, by decision: **`todo`** (an editable list of any length is the content, and a fixed
footprint would hide it), **`number`** (a raw setpoint belongs to its device's card, as sound composes its volume
`number.*`; a slider card would duplicate it) and **`scene`** (no state to draw, and a one-shot activation is a
button, not a card). The domains still to draw are GitHub issues labelled `new card`.

A card's YAML kind is its own identity: its domain's card by default, or a shared card picked with `card:` (`sound` on a `switch`, `owlet` or `guestWifi` on a `sensor`). The sections below follow that identity.

## What every card says

A card's words and warnings belong to its model, not to a skin, so every skin says the same thing in its own voice. Each skin's rules say how it draws them: [orb.md](orb.md) → One state vocabulary and the warn colour, [field.md](field.md) → Severity and the screen.

- **Its words live in core.** A card's state words, warning words and today words are its model's, in `packages/core/src/entities/<name>/` (`words.ts`, or `readings.ts` for a reading's figures), and every skin imports them. A skin never invents a different word. Field's segment screen may shorten one to fit its places, or print a hand-picked synonym that doesn't contradict it (`OPEN` for Unlocked, `OK` for Clear, `HOLD` for Paused), and its meta line still says the core word.
- **State words are Title case, one word where one does it, and the domain's own.** The off word is the class's (`Closed`, `Dry`, `Clear`), never a bare `Off` where the domain has a better one. A transition is the verb (`Opening`, `Locking`, `Returning`), never a guessed end state. `unknown`, `unavailable` and a missing entity are **Unavailable**, never a safe-looking off; the one exception is a domain whose `unknown` can still be commanded (a light group or an optimistic light, an RF or assumed-state cover, an optimistic valve, a template or RF switch, an RF or IR fan), which says **Unknown** and keeps its controls (light, cover, valve, toggle, fan), and offers on and off apart in its details, since what a press flips isn't known (`eitherWay`); an entity Home Assistant only assumes is on or off (`assumed_state`) offers the same. Where Home Assistant leaves the state set to the integration (a vacuum's), a state it doesn't name is drawn as a known state in its own words (`updating_firmware` → `Updating firmware`), and the mapper folds aliases into the canonical states, with a test.
- **Severity is ranked once, in core.** A card with warnings ranks them in `entities/<name>/severity.ts`, returning `Severity` (`entities/severity.ts`): **alarm**, act now, safety (smoke, a vitals alert, a triggered alarm); **urgent**, act soon, something has stopped working (a leak, a jam, an error); **advisory**, look when convenient (a low battery, a garage door left open). A state's own warning outranks one about the device. A choice, something switched off on purpose, is no severity, and nothing is ranked while unavailable. A skin draws the level it is given and never ranks one itself. Orb and Field write it on the card's root as `data-level` (Orb's `CardFrame`, Field's `Module`), core's word as it is (a skin's DOM is its own, [contract.md](contract.md), so a generated skin need not): a skin may omit levels it draws no differently, never rename one, so `[data-level]` alone never means pressing: every selector and query reads it with its value (`[data-level="urgent"]`), never by its presence (each skin's `styles/rules.test.ts`), and every seed's level is core's in both skins (Orb's `cards/alerts.test.tsx`; Field's `shared/alerts.test.tsx`, at the pressing levels it writes). **Urgent** and **alarm** are what outranks in every skin: Field's alert line, Orb's glow budget ([orb.md](orb.md) → Composing for a glance, [field.md](field.md) → Severity).
- **The same physical thing gets the same warning, whatever its domain.** A garage door left open warns the same way, in the same words, as a `cover` or as a `binary_sensor`; a low battery is `isLowBattery` (`entities/battery.ts`) on every card whose device reports a level, and a device that reports only its own low-battery alert (the Owlet's base station) uses that alert, never a threshold of the card's; a device that is charging or docked never warns of one.
  - **A door or gate left open.** An access point that is normally closed and that the dashboard can close warns when it is left open, as **advisory**: a cover of class `garage`, `gate` or `door` (a motorised door; `isAccess` in `entities/cover/position.ts`). A garage door's contact sensor (a `binary_sensor` of class `garage_door`) warns the same way, in the same words (`ON_SEVERITY` in `entities/binarySensor/severity.ts`): it is still that door when Home Assistant can only sense it. A plain door contact (`door`, and `opening` and `window` with it) stays a state, because people walk through doors all day, and "open for N minutes" would be a threshold the card invented, which the rule below forbids. `entities/access.test.ts` holds the two models to this.
- **A warning's words fit a row: 13 characters at most** (`Leak detected`, `Jammed`, `Low oxygen`; `WARNING_WORD_MAX` in `entities/severity.ts`, held for every card by `entities/warnings.test.ts`), so a 340 px Field row and an Orb compact row keep the word that matters. **The word is the last thing on a card to give way.** It comes first, so what may follow it on a line (since when, a count, a sensor's name: `Open since 18:30`, `2 open · Back door`) clips before it does; where the word and what follows still don't fit, what follows goes and the word stays whole (`Stopped`, never `Stoppe…`). In Field, since when goes whole too, never leaving `Open since…`. What shares its line goes before it too: a figure beside it (an alarm pill's `84% O₂`), and on a screen the unlit places and the unit, which are still heard. Only on a card's narrowest sizes, where nothing is left to give way (a Field row under 280 px, a Field module under 240 px, an Orb card under 180 px), may a word too wide for its line on its own end in an ellipsis; it is heard whole, and the details say it whole. Everywhere else the word is never cut, in every skin (the Storybook run measures every warning that clips). The spoken label may be the whole sentence, and core says it without the card's name (`numericWarningSaid`, `alertSaid`, `batteryAdvice`), so each skin puts the name where its own grammar does: Orb's marker names the card first (orb.md → Warning colour), and Field's `Warn` follows the module's title.
- **A card never invents a threshold.** "Left open too long" or "stale after N minutes" is an explicit option of the hook and the YAML (owlet's `stale_after`, the numeric card's `warn_above` and `warn_below`) or a GitHub issue, never a constant in a card.
- **A guard says core's words, in the skin's punctuation.** What an action that asks first or takes a code says (its question, what yes means, the yes, the line while it is on its way, the failure, and the keypad's Checking and Wrong code) is core's: `@dashhaus/core/entities/guard` for what every guard shares (`waitingFor`, `ACTION_FAILED`, `WRONG_CODE`, `CHECKING_CODE`) and the domain's words for the rest (`coverQuestion`, `valveQuestion`, `lockAskDetail`, `lockCodeFor`, `alarmCodeFor`, `newPasswordQuestion`). A skin changes only the end punctuation, by one rule its spec writes: Orb ends an in-progress word in `…` and a sentence in `.` ([orb.md](orb.md) → One state vocabulary), Field prints both bare ([field.md](field.md) → Type). The keypad's prompt is the skin's frame over core's verb phrase: Orb's `Enter the code to unlock`, Field's legend `Code to unlock` (`lockCodeFor`, `alarmCodeFor`). No card passes its question a literal, and no card or part writes a keypad's verb phrase itself; no card or part writes `Try again` itself (`verify/card-words.test.ts`).
- **What asks first is said once, in the details.** A card whose action asks first for this entity says so in its details while no question stands, in core's words: `COVER_ASKS_HINT` (`Opening and closing ask first.`), `lockAsksHint` (`Unlocking asks first.`, `Opening the door asks first.`), `valveAsksHint` (`Opening asks first.`), `NEW_PASSWORD_HINT`, or `asksFirst` for a card that has none of its own (a generated one). Orb gives the lock, cover and valve hints to screen readers. Each visible action that asks first ends in an ellipsis and the confirmation explains the consequence. Its control's name carries the skin's mark ([skins.md](skins.md) → Rules every skin keeps); no card writes the hint's sentence itself (`verify/card-words.test.ts`), and `verify/guarded-actions.test.tsx` holds every seed of Orb's and Field's guarded cards to both.
- **A figure both skins print from one model value is rounded the same way**, in core or by the same call: a position is rounded before it is printed (`99.6` is `100%` in both), a feels-like temperature is whole (`deg0`, `Feels 4°` on the card and in its details), a room temperature keeps its tenth (`fmt1`). Never one skin's tenth beside the other's whole (`verify/card-figures.test.tsx` draws every seed in both).
- **Every state a card's code draws has a seed, the same for every skin**, in `@dashhaus/core/seeds/<name>`: a state only one skin's story draws, or that no story draws, is a seed missing. For a guard it is held: each value an action's `when` names has a seed, some seed is one it doesn't ask for, and a cover that asks has a seed on its way that can't stop (`verify/guarded-actions.test.tsx`).
- **Before a first value, every reading says the same words.** `No reading yet` wherever a line says the state (Orb's status line, Field's first meta line, a Field row's plate and the blank screen, the spoken label), and `Waiting…` only where Orb has room for a figure alone (its readout and its compact cue). Never a blank status line, and never another phrase for it.
- **A blank figure says whether it may never come.** Where the device doesn't declare a figure (its supported features, colour modes or attributes don't include it: a light with no colour temperature mode, a fan without the direction feature, a humidifier with no current humidity), the figure isn't drawn: no blank and no words, a line leaves it out and a details channel for it goes. Only where Field's fixed places must still hold something does it say one phrase, core's `Not reported` (`NOT_REPORTED` in `entities/facts.ts`). Where the device declares it but hasn't sent it yet, it says `No reading yet` (`NO_READING_YET`), as every reading does before its first value. A climate entity declares no feature for the room's temperature, so its attribute tells the two apart: no `current_temperature` at all is not reported (`reportsCurrentTemperature: false`, from the climate mapper), one with no number in it yet is no reading yet; Orb's status line then says `No reading yet` in the room temperature's place, and nothing where it is never reported. No card says another phrase for either (`verify/card-words.test.ts`).
- **A picture is data, never a signal.** A camera's still or a player's artwork (core.md → Pictures) never glows, never carries the state and never sits in a compact row. While unavailable no picture is drawn at all, never a past frame; a still that isn't refreshing says when it is from (`Still from 22:14`), and one that failed with nothing to keep says `No picture`, on the line that says the state, never over the picture.
- **Small print: when first, then what the device is.** Facts start with when (`Last changed 08:16`, `Last seen 08:20` while unavailable, `Updated 11:53`, from `entities/facts.ts`) and end with what the device is (its battery, its capabilities, its code), in both skins.
- **Clock words follow the dashboard's hour cycle.** A dashboard has one clock, its header's: YAML `hour_cycle` (`h12` or `h23`), else the locale's (core.md → One hour cycle per dashboard). Every time a card says is on it, in every skin and every card, whether its mapper wrote it (`Since 2:05 PM`, `Last seen Mon 6:12 AM`, `formatHaTime`) or the card works it out (`Until 12:15 PM`, `Tomorrow 9:30 AM`, `70% rain at 2:00 PM`, `Still from 10:14 PM`). On 24 hours the hour is padded (`09:30`); on 12 it isn't, and core says the period (`AM`, `PM`, after a no-break space), never the locale's (`p.m.`). The words around a time stay English (`Tue 14:32`, `Oct 3`). A column of hours heads each with `14`, or `2PM` on 12 hours, and an hour axis names its hours the same way (`00 06 12 18`, or `12AM 6AM 12PM 6PM`; `hourLabel`); a span says its start's period only where it differs from its end's (`2:00–3:00 PM`, `11:30 AM–12:30 PM`). A warning that carries a time keeps its word first and within 13 characters on either clock, the time after it as its detail (`Stopped 11:49 AM`, `Open since 6:30 PM`), so a clipped line keeps the word (`entities/warnings.test.ts` holds both cycles). A clip keeps a time whole with its period, or drops it whole, never `1:44…`, `2:53 A…` or `Fri 1…`, on either clock: what follows a time gives way first, then the time goes whole, with its weekday and the ` · ` that leads it in, and the words before it stay (`Sets in 5h 14m…`, `Stopped …`). Core cuts a line at its times (`lineParts`, `entities/clock.ts`) and each skin draws each one as one piece (`timed`), so every line works the same way in both. A line that says only when (Field's camera, `Still from 1:44 PM`) keeps its time and lets its words go instead. A line whose figure can't carry the period says the when first, its clock before its day (`9:30 AM Tomorrow · School trip`, so a narrow row's clip keeps the period: Field's 4-place row screen has no room for it beside the digits; the Storybook run measures every time, and every 12-hour story draws the skin's narrowest width too). A skin never formats a time itself: it passes `useHourCycle()` to core's words (`verify/card-words.test.ts`).

## What every card shows

A standard card can show **one current setting** that would otherwise need a trip to Details. The primary state and any warning take priority. Keep the setting and its separator together. Omit them if they do not fit, if the card warns, or if another part already gives the value. An off or unavailable device can retain a stale setting. Omit it there too. Keep the controls in Details.

- Climate shows the active preset. `none` clears it.
- A fan shows the blade direction. A humidifier shows the mode when the target and action occupy its controls and status.
- A Dyson shows airflow direction. Night takes priority when Heat or Auto already occupies the mode line.
- A stationary blind labels its slat percentage separately from its height.
- A media player shows the selected source, even when it differs from the app.
- A vacuum shows fan speed while cleaning or paused.

A card's signals belong to its model too, so a state lights the same way in every skin and a level or a clock behaves the same on every card. Each skin's rules say how it draws them: [orb.md](orb.md) → One UI language and A clock runs on by itself, [field.md](field.md) → A lit LED says on, the Fader and A clock runs on by itself.

- **One active signal, in every skin.** A model says once which of its states are active (`isActive` in `entities/<name>/words.ts` where it isn't simply `on`), and every skin's active signal follows that one set: Orb's tinted, pressed orb, Field's LED, lit pictogram and bright figure. A skin never draws its own set. A transient state between two active ones (a player buffering between tracks) shares the active signal, so it doesn't flicker off and on; a powered `on` with nothing playing (a TV showing an input) is active, as a light that is on is.
- **A level that is a loudness or an output** (a player's volume, a sound machine's) fills only while that output is active and unmuted, since a full groove beside silence would say it sounds. Unfilled, its words give the reason before the value (`Off · 62%`, `Muted · 45%`, `Paused · 30%`; `volumeText` in `entities/volume.ts`, with the card's reason, `volumeReason` or `soundVolumeReason`), and what a screen reader hears says it too (`62 percent, sound off`, `volumeSaid`). Setting it never switches the output on or unmutes it. A step never switches the output on or unmutes it either: a player that only steps its volume sends `volume_up` or `volume_down` and nothing else, and its steps still act while it is muted or paused, since they change the level it comes back at.
- **A clock that runs on by itself** (a player's position) is worked out once from what Home Assistant reported and then left to CSS, so nothing re-renders every second:
  - it cuts and never slides: each place steps through its digits with hard cuts, its keyframe stops written to four decimals, so even the slowest place never visibly slides;
  - it stops at the end of what it measures (a track's length) and holds there, never counting past it;
  - it starts from the fractional position, each place's animation started that far into its turn, so it turns when the fill says it should, never a second late;
  - reduced motion keeps it, because a hard cut is not motion and a clock that stopped would lie;
  - a dashboard's `quiet` draws none, neither the clock nor a line that fills with it (deploy.md), since a held one would lie and a running one changes by itself;
  - a seek moves it to where it was let go, and it runs on from there until Home Assistant reports (or refuses it): while a finger or a key is on it, it holds at the target, its animations off so the values drawn under them show it, and it is sent once, on release, never on every move (`useSeek`). A single seek has no timeout. During quick seeks, a report of an earlier target gives the latest seek up to three seconds from release.

## The card sections

A section holds only what nothing else does: a decision, its reason, or a behaviour no test covers. Everything else has its own home, and a section doesn't repeat it:

- a card's words, states, warnings and services: `packages/core/src/entities/<name>/`, its mapper and its actions, with their tests;
- its companions and options: the types of its `useHa<Name>` hook, [home-assistant.md](home-assistant.md) and [deploy.md](deploy.md);
- how it is drawn: the rules above, [orb.md](orb.md) and [field.md](field.md), and its stories.

It holds in both skins, except where it names one. What only Field does is in [field.md](field.md), under the card's name.

## Using the light card

- **The brightness bar stays whether the light is on or off,** so the control never changes under a finger. Off, it claims no level, since Home Assistant reports none, and a brush across it turns the light on there. A lit light that has reported no brightness shows Orb's On pill instead: a bar would claim a level.
- **The lamp's own colour is drawn only in its details.** On the card its warmth or its colour is a word (`Neutral white`, `Amber`). Under 220 px Orb keeps the room alone, and under 240 px Field says the warmth in kelvin.
- **A colour set elsewhere** (the device's own app) takes the name of the colour nearest its hue. Choosing that name sends Dashhaus's own colour for it.

## Using the climate card

- **`heat_cool` is one bar with two thresholds.** Below the low one the unit heats, above the high one it cools, and between them it rests. The nearest handle follows a press; where the two meet, the first move decides which one moves.
- **Under 260 px, and in compact cards, Orb's bar is a button** that says the range and opens the sheet, where each threshold has exact steps.
- **An exact step is one step of the entity's own,** and Orb's sheet offers every mode, preset and fan speed the unit reports.

## Using the sensor card

- **Orb's status line, most important first:** a low battery, which takes the place of the comfort or the location; else the comfort, or the outdoor location; then whether the temperature is rising or falling, the first to go when room runs out. In a compact row under 320 px a low battery takes the readings' place too.
- **Comfort is said in words,** never in a colour.

## Using the weather card

- **More than one warning** shows the most urgent and a count of the rest (`Hazardous air +2`), or on the narrowest cards the count alone (`3 warnings`), so an ellipsis never hides that there are more.
- **Orb keeps feels-like beside the temperature.** Only a reading too wide for its card hides it, and it is still spoken.
- **On a forecast hour or day, a chance of rain** is printed from 20%. The line that says when rain starts prints any chance (`5% rain at 12:00`).
- **In an Orb compact row under 320 px** a warning takes the value's place.

## Using the alarm card

- **Orb's badge only shows status,** so a stray tap never arms or disarms.
- **Orb's mode switch stays on the card only while every choice keeps a 44 px target and its label:** up to five choices from 260 px, six from 340 px, and in a compact row up to four, as icons, from 360 px. Below that the card shows the state and the sheet arms.
- **Arming with a door or window open keeps the warning above the keypad,** so it is still there at the moment of commitment.
- **Some integrations accept a wrong code silently** and just don't change state. The keypad then closes as if the code was right, and the card shows the state as it still is.
- **Orb's countdown fills in its own ink for either delay:** the entry delay's warning is the status line's marker, never a second warn channel.
- **View only** (`readOnly`, or neither `onArm` nor `onDisarm`) is for a panel Home Assistant can read but not control, such as a Ring Alarm without a subscription.

## Using the cover card

- **A garage door, door or gate asks before it moves, and before it is set to a position,** because it lets a person in. Stopping one is always a single press.
- **A garage door Home Assistant gives no `device_class`** is drawn as a shade, and moves on one press until it has a class: set it under `customize` in Home Assistant, or as `device_class` in the card's YAML ([deploy.md](deploy.md)).
- **A garage door, door or gate's quick positions are Closed and Open alone.** The bar sets anything between, so a gate's opening for people on foot has no key in the YAML.
- **Between Close and Open, Orb says Unknown for a cover whose place isn't known, never Stop:** a Stop at rest would say it is moving.
- **While a cover travels,** Orb's fabric glides linearly between the positions Home Assistant reports.
- **In an Orb compact row under 320 px** a warning takes the value's place.

## Using the toggle card

- **The host owns the timer.** Home Assistant has no timed-on service for a `switch` or an `input_boolean`, so `onTurnOnFor(value)` hands over the choice, for a timer or an automation that turns the mode off. While the mode is on, the choices read **Keep on**, with the one it was turned on with chosen.
- **Orb's status line never says On or Off:** that is the pill's word. In a compact row, and on any card under 260 px, when the mode ends (`Until 12:54`) takes the area's place, since the pill has no room for it.
- **A grid of modes is compact cards** in a CSS grid or a `JoinedBundle`. There is no toggle-only mini card.

## Using the owlet card

It reads the custom [`owlet` integration](https://github.com/ryanbdclark/owlet); the sleep state needs a Dream Sock.

- **Not a medical alarm.** The card shows what Home Assistant last received, every few seconds at best, and an alert reaches it only after the base station has raised it. Owlet's own app and base station are the alarm; this card repeats it.
- **Alerts are read from the base station's own sensors,** never worked out from the figures here.
- **The base station is switched in the details only:** a stray tap on a dashboard must not silence a baby monitor. In Orb, turning it off while an alert is active asks first, since the audible alarm goes with it; turning it on never asks.
- **Live means a reading changed in the last 3 minutes** (`staleAfterMinutes`), because Home Assistant pushes a state only when it changes. A device whose clock is far off Home Assistant's can make fresh readings look stale.
- **Orb's silent bell stands alone under 290 px** and in compact rows: the words `Base off` go, and its spoken name stays.

## Using the humidifier card

- **The target waits while the unit is off.** Home Assistant keeps the setpoint then, but setting it doesn't turn the unit on.
- **A device that reports no `action`** gives the humidity alone in Orb, and one that reports neither gives the area. Field says the mode in the action's place.
- **A featured Orb card says the humidity once from 260 px,** in its large readout. Its status line then says what the unit is doing, else the area.

## Using the sound card

- **The volume is set in the details only.** It rarely changes, and a stray tap on a level beside a sleeping baby would jump it.
- **A sound machine whose power, night light and sound are separate entities** is a titled bundle in Orb ([orb.md](orb.md)). Whether it takes the light or the sound while its power is off is the device's business: the rows show what it reports.

## Using the lock card

- **Locking takes one press; unlocking never does.** Locking is the safe direction. Unlocking, and opening the door, ask first in the details; where the lock wants a code, typing it is the confirmation.
- **A press and hold opens the details bare,** never on the question.
- **A lock that answers `wrong_code` to a press** wants a code to lock too, so the details open on the keypad for locking.

## Using the fan card

- **A fan that declares only one speed** has no groove or fader, just its switch.
- **Orb's compact rows, and its cards under 260 px, keep the room alone,** without the preset or the sweep. The Dyson's do the same.

## Using the guest wifi card

It gives a guest one of two things (`access`). A **code** is what an open network's page asks for once you have joined; the custom [UniFi Hotspot Manager](https://github.com/ufozone/ha-unifi-voucher) (`unifi_voucher`) is the integration found by itself. A **password** is in any entity whose state is the password, and its QR code, its actions and the network's name are whatever the host names.

- **Refresh and New code are in the details only,** so a stray press never makes codes. Refresh fetches the codes again now; the integration otherwise does every 5 minutes.
- **A new code never ends another, so it doesn't ask.** A new password ends the old one for everyone already in, so it asks first.
- **No code is not unavailable.** The integration drops a code once its uses are spent, and its sensor is then unavailable while what makes a new one can still be reached. The QR code is left out, since joining would end at a page asking for a code there isn't.
- **The QR code is Home Assistant's own image, drawn as served,** black on white with its quiet zone, so it scans in either theme ([core.md](core.md) → Pictures).
- **Orb's featured card carries the QR code** beside how to join, so a guest can scan it from a hall without opening anything. It takes the Today strip's room: a code has no day to draw. Under 260 px the QR code has that room alone; with none, or one that fails to load, how to join keeps it.
- **Choosing a code's uses or length, and deleting one, is the integration's** (`unifi_voucher.create`, `unifi_voucher.delete`). Changing a password and redrawing its QR code is the host's script.

## Using the binary sensor card

- **Orb's state word never takes the warning colour:** the status line's warning or the alarm's fill already carries it.
- **Orb says since when once from 260 px:** the readout drops its own where the status line gives it. Narrower, either may clip, so both stay.

## Using the camera card

- **A camera has no warnings:** nothing it reports is ranked.
- **The live stream is the host's** (Home Assistant's more-info dialog); Dashhaus has no stream player of its own. A press on the still opens it, or the details where the host has no such dialog, and the details carry their own way to it, so a camera with its stills off still reaches it.
- **Under 260 px a standard card drops its still,** which the details keep.
- **With its stills off, for privacy or cost,** a featured card's space stays empty rather than hold filler.

## Using the media player card

- **A player has no warnings:** nothing it does is a fault to rank, and Muted is a choice.
- **Seek and volume are in the details only,** where a stray tap can't jump the track or the sound. A seek is sent once, when it is let go, since every `media_seek` makes most players rebuffer.
- **A player that can step its volume (`VOLUME_STEP`) but can't set it, or reports no level, gets two steps,** each press one step with no hold to repeat, and never a groove or a fader, which would claim a level it never reported. One that can't step it either has no volume control.
- **Open in Home Assistant** is for what the card leaves out: browsing media, grouping players, the sound mode. It is in the details only, never on the artwork, and only where the host has the dialog, so no control opens nothing.
- **A failed artwork leaves the player's glyph with no words,** since the title already says what is playing.
- **Under 260 px a featured card drops its artwork** and keeps the title and how far in.

## Using the numeric card

- **One generic card, not one per kind of reading:** the device class and the unit drive its words, its icon and its formatting.
- **It warns only past a limit the person set:** a CO₂ or power threshold of its own would be a guess.
- **A warning has no delay and no hysteresis.** One that must reach someone (a notification, a freezer that has failed) is Home Assistant's Threshold helper's. Its binary sensor can sit beside the reading; the card never reads one as a companion.
- **A meter that only climbs says how far it rose since midnight,** since its low and high would only be midnight and now.
- **A featured card's readout is the figure alone,** since the strip under it says the day.

## Using the vacuum card

- **A low battery warns only while the vacuum stands away from its dock.** Cleaning or returning, it heads home on its own.

## Using the calendar card

- **A timed event leads before the day's all-day ones,** so bin day never hides the dentist at 14:00.
- **The events are read again each hour, on a new day and whenever the calendar changes.** The last ones stay up while the next read loads.

## Using the sun card

- **Today's path is the place's,** worked out from the home's location, so it stays while the sun is unavailable, without now or the sun on it.
- **Orb's night line is fainter, never dashed,** since dashed means unavailable.

## Using the dyson card

It reads either custom integration: [hass-dyson](https://github.com/cmgrayb/hass-dyson) (`hass_dyson`) or [ha-dyson](https://github.com/libdyson-wg/ha-dyson) (`dyson_local`).

- **Its warnings are only advisory:** the purifier is already cleaning the air.
- **It reports no live position,** so the card draws where it was set to point. Ahead is straight out of the front of the base, opposite its cable, and a lower angle turns it to its left seen from behind (checked on a hass-dyson Pure Cool).

## Using the valve card

- **Opening a gas valve asks first, and so does setting its position, except to closed.** Gas let out by a stray press is a danger. Closing any valve is the safe way, so it is always one press, as stopping it is.
- **A water valve acts on one press,** its shut-off included: Home Assistant's `device_class` can't tell a house's main from a garden's irrigation, and a question before each watering would be tapped through unread. A gas valve Home Assistant gives no class acts on one press until it has one: set it under `customize` in Home Assistant.
- **An open valve never warns.** A house's main is meant to be open and an irrigation valve shut, and nothing in Home Assistant says which one this is.
- **A valve with nothing to press now is drawn as a reading:** one that declares none of its services, or a shut-off that only closes and is closed. A leak shut-off is often opened again by hand, so an Open that can't act isn't worth a control.
- **A position it reports but can't be set to is a figure,** never a bar or a fader.

<!-- new-card: cards -->

## The dashboard header

Not a card: `Header` (`src/skins/orb/dashboards/`, `hh-`) is type on the page, framing the cards below it, and `DashboardPage` renders it from its own props.

- **It never animates,** and its digits are tabular, so nothing shifts when the minute changes.
- **It draws what it is asked to, where it is asked to.** Orb's `parts` (YAML `header`) lists the `title`, the `subtitle`, the `time` and the `shortcut` at its left and its right, in order; a part in neither isn't drawn. One key says both, so a part can't be placed and left out at once. By default the title is at the left over the subtitle, and the shortcut at the right, with no clock. The arrangement is the card's: every page keeps it, and fills in its own title and shortcut. Field has `show_title`, `show_subtitle` and `show_time` instead, its parts keeping their places.
- **A title and a subtitle listed together stack,** in the order listed; apart, each stands alone. With no `subtitle` of its own, a page has the date there.
- **A long title gives way first,** cut with an ellipsis at whichever end it sits. A subtitle apart from it takes at most half the row, or a quarter with a clock in it, so the page's name never goes. The clock and the button keep their size.
- **A title left out stays the page's `h1`** for a screen reader, in Orb and Field, and a header with nothing to show takes no room.
- **Its clock is the page's:** `DashboardPage` puts every card under it on the same hour cycle.
- **Its one button is a shortcut to a camera** (`shortcut`, YAML too), for a page opened to look in on a room. It opens the live stream in one tap, or the camera's details where the host has no such dialog. It draws no still, so `stills: false` changes nothing on it.
- **An unavailable camera keeps its button,** dashed, the same size and still pressed: it is the page's only way to that camera's details, as a card's name is.
- **It says what it shows, then what it opens,** as a camera's still does (`Nursery: Recording. Open live view`). An unavailable one says `Nursery: Unavailable. Open details`.
