import type { Meta, StoryObj } from "@storybook/react";
import { ACTION_FAILED } from "@dashhaus/core/entities/guard";
import { LOCK_WAITING, lockAskAction, lockAskDetail, lockCodeFor, lockQuestion } from "@dashhaus/core/entities/lock/words";
import { SheetChoice, SheetSwitch } from "../shared/SheetChoice";
import { useState } from "react";
import type { ReactNode } from "react";
import { usePicture } from "@dashhaus/core/hooks";
import type { PictureStatus } from "@dashhaus/core/hooks";
import { ARTWORK_SUNDAY, ARTWORK_TALL, PICTURE_DOORSTEP, PICTURE_NURSERY, PICTURE_WIDE } from "@dashhaus/core/seeds/pictures";
import {
  AlarmPill, AlertStatus, CardFrame, CardTitle, ChoiceChips, CircleButton, Confirm, Dial, Facts, IconClose, Keypad, LevelBar, OpenClose, Orb, Picture, PositionBar, Readout, Said, Stepper, Today, TodayStrip, TogglePill, SliderTrack, UnavailableSlot, paint, useCard,
} from "../shared/ui";
import type { CardFootprint, CardFrameProps, HourSample } from "../shared/ui";
import { BrightnessBar, ColorChips, IconBulb, WarmthRuler } from "../cards/light/parts";
import { LAMP_COLORS } from "../cards/light/color";
import type { LampColor } from "../cards/light/color";
import { VolumeBar } from "../cards/sound/parts";
import { RangeBar } from "../cards/climate/RangeBar";
import { ModeIcon } from "../cards/climate/modes";
// The card tracks below bring their own fills, and an alarm its Disarm; their cards' CSS draws them.
import "../cards/light/LightCard.css";
import "../cards/sound/SoundCard.css";
import "../cards/climate/ClimateCard.css";
import "../cards/alarm/AlarmCard.css";

const meta = {
  title: "Orb/Foundations/Parts",
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Orb's parts, the styled controls in src/skins/orb/shared/ that every card is built from, each across its states. " +
          "Primitives (packages/core/src/primitives/) are their behaviour; these are what a card draws. Everything here can be pressed or slid.",
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** One part: its name and rule, then its states on a card's surface, so the card system's tokens apply. */
function Part({ name, rule, cardRole = "energy", surface = "", children }: { name: string; rule: string; cardRole?: "energy" | "state" | "reading"; surface?: string; children: ReactNode }) {
  return (
    <section style={{ display: "grid", gap: 10, padding: "16px 0", borderTop: "1px solid var(--line)" }}>
      <div style={{ display: "grid", gap: 2 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{name}</h2>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-2)" }}>{rule}</p>
      </div>
      <div className="hd-c">
        <div className={`hd ${surface}`} data-role={cardRole} style={{ height: "auto", gridTemplateRows: "none", display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 20 }}>
          {children}
        </div>
      </div>
    </section>
  );
}

/** One state of a part, captioned; `width` gives it its own size container, as a card of that width would. */
function State({ label, width, children }: { label: string; width?: number; children: ReactNode }) {
  return (
    <figure style={{ margin: 0, display: "grid", gap: 6, justifyItems: width ? "stretch" : "start", width, maxWidth: "100%" }}>
      {width ? <div className="hd-c">{children}</div> : children}
      <figcaption style={{ fontSize: 12, fontWeight: 500, color: "var(--ink-3)" }}>{label}</figcaption>
    </figure>
  );
}

/** A day's plan: the hours before now and those ahead, as a calendar knows them. */
const PLAN: HourSample[] = [0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0.75, 0, 0, 1, 0, 0, 0, 1, 0.5, 0, 0, 0, 0];
const DAY: HourSample[] = [0, 0, 0, 0, 0, 0, 0.3, 0.8, 0.6, 0, 0, 0, 0.4, 0.5, "unavailable", "unavailable", 0.7, 0.9, 1, null, null, null, null, null];

/** The track with its own fill, as a card that only needs a level would draw it. */
function PlainTrack({ id, initial, lit = true }: { id: string; initial: number; lit?: boolean }) {
  const [v, setV] = useState(initial);
  return (
    <SliderTrack
      id={id}
      label={`Level, ${lit ? "on" : "off"}`}
      slider={{ value: v, min: 0, max: 100, inset: 0, valueText: (x) => `${x} percent`, onChange: setV }}
      text={(value) => lit ? `${value}%` : "Off"}
      lit={lit}
    />
  );
}

/**
 * The card frame on its own, drawing a lamp's words, orb and pill as a card hands them over; a state passes what it
 * shows on top. `footprint`, `variant` and `showControl` are `useCard`'s.
 */
function Frame({ footprint = "standard", variant = "card", showControl, ...props }: Partial<Omit<CardFrameProps, "card">> & { footprint?: CardFootprint; variant?: "card" | "sheet"; showControl?: boolean }) {
  const card = useCard("lw", { variant, footprint, showControl });
  return (
    <CardFrame
      card={card}
      name="Desk lamp"
      attrs={{ "data-state": "on", ...paint("energy", 0) }}
      orb={{ label: "Desk lamp", pressed: true, onToggle: () => {}, children: <IconBulb /> }}
      status="Study"
      value="On"
      onOpen={() => {}}
      control={<TogglePill label="Desk lamp: On" on onToggle={() => {}}>On</TogglePill>}
      facts={{ start: "Last changed 10:58", end: "Dimmable" }}
      {...props}
    />
  );
}

/** A thermostat's slot as it swaps: Turn on while off, the stepper while on; tap the orb. */
function SlotChange() {
  const [on, setOn] = useState(true);
  const [target, setTarget] = useState(21.5);
  const { style, ...role } = paint("energy", 0);
  return (
    <Frame
      name="Hall thermostat"
      attrs={{ "data-state": on ? "active" : "off", ...role, style: { ...style, "--tone": "var(--tone-heat)" } }}
      orb={{ label: `Hall thermostat, ${on ? "heat" : "off"}`, pressed: on, onToggle: () => setOn(!on), children: <ModeIcon mode="heat" /> }}
      status={on ? "Heating" : "Off"}
      value={on ? `${target.toFixed(1)}°` : "Off"}
      slotKind={on ? "setpoint" : "off"}
      control={on
        ? <Stepper label="Hall thermostat target temperature" value={target} unit="°" format={(v) => v.toFixed(1)} min={16} max={26} step={0.5} onChange={setTarget} />
        : <TogglePill label="Hall thermostat: Off, turn on" on={false} turnOn onToggle={() => setOn(true)}>Turn on</TogglePill>}
    />
  );
}

/** A picture through the real lifecycle: it loads once on screen and decodes before it draws. */
function Live({ src, ...props }: { src: string } & Omit<Parameters<typeof Picture>[0], "picture">) {
  return <Picture picture={usePicture<HTMLElement>(src)} {...props} />;
}

/** A picture held in one status, for the states a lifecycle passes through. */
const held = (status: PictureStatus, src?: string) => ({ ref: () => {}, src, status });

function AllParts() {
  const [lamp, setLamp] = useState(true);
  const [pill, setPill] = useState(true);
  const [mode, setMode] = useState("Auto");
  const [night, setNight] = useState<boolean>();
  const [preset, setPreset] = useState<number>(50);
  const [setpoint, setSetpoint] = useState(21.5);
  const [aim, setAim] = useState(120);
  const [level, setLevel] = useState(64);
  const [speed, setSpeed] = useState(55);
  const [gate, setGate] = useState(0);
  const [gateAsked, setGateAsked] = useState<number | null>(null);
  const [kelvin, setKelvin] = useState(3000);
  const [volume, setVolume] = useState(35);
  const [curtain, setCurtain] = useState(60);
  const [shade, setShade] = useState(30);
  const [range, setRange] = useState<[number, number]>([20, 24]);
  const setRangePair = (lo: number, hi: number) => setRange([lo, hi]);
  const [colour, setColour] = useState<LampColor | null>(LAMP_COLORS[1]);

  return (
    <div style={{ maxWidth: 760, fontFamily: "var(--font)", color: "var(--ink)" }}>
      <Part name="Orb" surface="lw" rule="The round main toggle, raised: tap it to switch, press and hold for details. On takes the card's colour: the accent, or its own. Energy adds a glow that follows the level. Unavailable is dashed.">
        <State label="Off"><Orb label="Lamp off" pressed={false} onToggle={() => {}}><IconBulb /></Orb></State>
        <State label="On, tap it"><Orb label="Lamp" pressed={lamp} onToggle={() => setLamp(!lamp)}><IconBulb /></Orb></State>
        <State label="On, dim"><Orb label="Lamp at 10%" pressed intensity={0.1} onToggle={() => {}}><IconBulb /></Orb></State>
        <State label="Small"><Orb label="Small lamp" pressed small onToggle={() => {}}><IconBulb /></Orb></State>
        <State label="Unavailable"><Orb label="Lamp unavailable" pressed={false} unavailable onToggle={() => {}}><IconBulb /></Orb></State>
      </Part>
      <Part name="Orb, a state" cardRole="state" rule="An active mode or armed alarm uses a tint without a glow.">
        <State label="On"><Orb label="Do not disturb" pressed onToggle={() => {}}><IconBulb /></Orb></State>
      </Part>

      <Part name="Card frame" rule="Every card's frame (CardFrame): the head, with the orb or a reading's icon, the name that opens details over its status line, and the readout; then the slot and the card's own blocks; the sheet adds its close button and its small print. What a card hands it is generic: what its slot shows, so a control that swaps for another fades in; a word for why it is unavailable; its own hint for the name's button; its own close label.">
        <State label="A card" width={300}><Frame /></State>
        <State label="A setting after the status" width={300}><Frame setting="Warm" /></State>
        <State label="Only the status fits" width={200}><Frame status="Downstairs" setting="Warm white" /></State>
        <State label="The pill already says the state" width={300}><Frame status={<Said word="On" />} setting="Warm" /></State>
        <State label="Its slot changes: tap the orb" width={300}><SlotChange /></State>
        <State label="Unavailable, saying why" width={300}><Frame unavailable unavailableWord="Charging" lastSeen="10:42" attrs={{ "data-state": "unavailable", ...paint("energy", 0) }} /></State>
        <State label="An indicator beside both lines" width={360}><Frame footprint="compact" accessory={{ content: "Eco" }} /></State>
        <State label="Its own hint: the name reads “Desk lamp settings”" width={300}><Frame openHint="settings" /></State>
        <State label="Compact, its control hidden: an urgent warning takes the value, in its own words" width={380}>
          <Frame footprint="compact" showControl={false} level="urgent" status={<AlertStatus label="Warning: Desk lamp: Overheating, turned down to 40%">Overheating · turned down to 40%</AlertStatus>} value="Overheating · turned down to 40%" alert="Warning: Desk lamp: Overheating, turned down to 40%" warning="Overheating" />
        </State>
        <State label="In its sheet, its own close label" width={340}><Frame variant="sheet" closeLabel="Close Desk lamp details" closeFocus={false} onClose={() => {}} /></State>
      </Part>

      <Part name="Card title" rule="The name, and the button that opens details when the card has them, marked by a chevron. Warnings ride under it as text with a cue: outlined, or solid for an urgent one.">
        <State label="Opens details" width={220}><CardTitle id="parts-title-open" name="Living room lamp" onOpen={() => {}}><p className="hd-area">Living room</p></CardTitle></State>
        <State label="No details" width={220}><CardTitle id="parts-title-plain" name="Living room lamp"><p className="hd-area">Living room</p></CardTitle></State>
        <State label="Warning, advisory: the marker outlined" width={220}><CardTitle id="parts-title-warn" name="Front door"><p className="hd-area"><AlertStatus label="Warning: Front door: Open 25 min" level="advisory">Open 25 min</AlertStatus></p></CardTitle></State>
        <State label="Warning, urgent: the marker solid" width={220}><CardTitle id="parts-title-urgent" name="Side door"><p className="hd-area"><AlertStatus label="Warning: Side door: Jammed, it may not be locked" level="urgent">Jammed</AlertStatus></p></CardTitle></State>
      </Part>

      <Part name="Toggle pill" rule="A full-width button, tinted when on. Binary controls show a switch. Compact rows keep only the switch. A unit whose status already says Off gets the quieter Turn on. One with nothing to do now (a step at its bound) lies flat, disabled. Its words end in an ellipsis, never cut at its edge; what a press does is whole, the state giving way before it, and under 260 px the pill says the press alone, its card's status line saying the state it dropped (Said).">
        <State label="Off" width={220}><TogglePill label="Fan off" on={false} onToggle={() => {}}>Off</TogglePill></State>
        <State label="On, tap it" width={220}><TogglePill label="Fan" on={pill} onToggle={() => setPill(!pill)}>{pill ? "On" : "Off"}</TogglePill></State>
        <State label="Switch with time" width={280}><TogglePill binary label="Sleep mode" on={pill} onToggle={() => setPill(!pill)} extra="Since 21:45">{pill ? "On" : "Off"}</TogglePill></State>
        <State label="Compact switch" width={100}>
          <div className="hd--compact"><TogglePill binary label="Sound" on={pill} onToggle={() => setPill(!pill)}>{pill ? "On" : "Off"}</TogglePill></div>
        </State>
        <State label="Turn on" width={220}><TogglePill label="Turn on heat" on={false} turnOn onToggle={() => {}}>Turn on</TogglePill></State>
        <State label="Disabled: nothing to do now, lies flat" width={220}><TogglePill label="Living room TV: volume up" disabled onToggle={() => {}}>Up</TogglePill></State>
        <State label="Its state and what a press does" width={300}><TogglePill label="Kitchen speaker: Playing · Pause" on onToggle={() => {}} action="Pause">Playing</TogglePill></State>
        <State label="A long state gives way before the press" width={300}><TogglePill label="Kitchen speaker: Updating firmware, do not unplug · Turn off" onToggle={() => {}} action="Turn off">Updating firmware, do not unplug</TogglePill></State>
        <State label="Under 260 px: the press alone" width={220}><TogglePill label="Kitchen speaker: Updating firmware, do not unplug · Turn off" onToggle={() => {}} action="Turn off">Updating firmware, do not unplug</TogglePill></State>
        <State label="Under 260 px, its status line says the state" width={220}><p className="hd-area"><Said word="Updating firmware, do not unplug" rest />Kitchen</p></State>
        <State label="…after a warning, which leads" width={220}><p className="hd-area"><AlertStatus label="Warning: Robot vacuum: Battery 15%">Battery 15%</AlertStatus><Said word="Paused" behind /></p></State>
      </Part>

      <Part name="Sheet settings" rule="Show the current value on one row. An unknown switch offers both commands.">
        <State label="Long choices" width={260}>
          <SheetChoice id="parts-mode" label="Mode" value={mode} onChange={setMode} options={["Auto", "Sleep", "Continuous air circulation"].map((value) => ({ value, label: value }))} />
        </State>
        <State label="Switch" width={260}><SheetSwitch id="parts-mute" label="Mute" value={pill} onChange={setPill} /></State>
        <State label="Unknown until set" width={260}><SheetSwitch id="parts-night" label="Night mode" value={night} onChange={setNight} /></State>
      </Part>

      <Part name="Chips" rule="One of several: raised, the chosen one in the accent. A card's own chips add their class to the chip's (light's colours, each with its swatch).">
        <State label="One chosen" width={340}>
          <ChoiceChips id="parts-chips" label="Quick levels" sayLabel value={preset} onChange={setPreset} options={[{ value: 5, label: "Night", sub: "5%" }, { value: 25, label: "Dim", sub: "25%" }, { value: 50, label: "Half", sub: "50%" }, { value: 100, label: "Full", sub: "100%" }]} />
        </State>
        <State label="Light: colour chips, as in its sheet" width={480}><ColorChips id="parts-colour" value={colour} onChange={setColour} /></State>
      </Part>

      <Part name="Stepper" rule="From 260 px the target sits beside the two buttons. In narrow and compact cards it sits between them. A button lies flat at its limit.">
        <State label="From 260 px" width={280}><Stepper label="Heat to" kicker="Heat to" value={setpoint} unit="°" format={(v) => v.toFixed(1)} min={18} max={23} step={0.5} onChange={setSetpoint} /></State>
        <State label="Narrow" width={200}><Stepper label="Heat to, narrow" kicker="Heat to" value={setpoint} unit="°" format={(v) => v.toFixed(1)} min={18} max={23} step={0.5} onChange={setSetpoint} /></State>
        <State label="At the top" width={200}><Stepper label="Heat to, at max" value={23} unit="°" format={(v) => v.toFixed(1)} min={18} max={23} step={0.5} onChange={() => {}} /></State>
        <State label="Its cue: a compact row's mode" width={200}><Stepper label="Heat to, with its mode" cue={<ModeIcon mode="heat" />} value={setpoint} unit="°" format={(v) => v.toFixed(1)} min={18} max={23} step={0.5} onChange={setSetpoint} /></State>
      </Part>

      <Part name="Open and close" rule="For what opens and closes with no position to set (OpenClose): a garage door, a shut-off valve. Close and open beside the state in words, or beside Stop on its way. The end that can't act lies flat; one that asks first says so in its name.">
        <State label="Open" width={280}><OpenClose name="Water main" text="Open" close={{ onPress: () => {} }} open={{ onPress: () => {}, disabled: true }} /></State>
        <State label="On its way" width={280}><OpenClose name="Pool fill" text="Closing" onStop={() => {}} close={{ onPress: () => {}, disabled: true }} open={{ onPress: () => {} }} /></State>
        <State label="Narrow" width={200}><OpenClose name="Orchard" text="Unknown" close={{ onPress: () => {} }} open={{ onPress: () => {} }} /></State>
        <State label="Opening asks first" width={280}><OpenClose name="Gas main" text="Closed" close={{ onPress: () => {}, disabled: true }} open={{ onPress: () => {}, asks: true }} /></State>
        <State label="Its state said elsewhere: the buttons alone" width={280}><OpenClose name="Garage door" text="Open" caption="" close={{ onPress: () => {}, asks: true }} open={{ onPress: () => {}, disabled: true, asks: true }} /></State>
      </Part>

      <Part name="Dial" rule="A value you turn round a circle: its heading and what the value means, a ring of ticks over its range with a gap where it can't go, lit in the accent where the card says, and a stem to a ring knob turned to the value. Press or drag anywhere on it; it follows the finger and is sent once when let go. The arrow keys step it. The card draws what sits in its middle.">
        <State label="Lit across a sweep, turn it" width={260}>
          <Dial id="parts-dial" label="Aim" heading="Points" says={(v) => `${v}°`} valueText={(v) => `Points ${v} degrees`} value={aim} min={0} max={350} top={175} topLabel="Ahead"
            lit={(v) => [Math.max(0, v - 45), Math.min(350, v + 45)]} onChange={setAim}>
            {(turned) => <g className="hd-dial-turn" style={{ transform: `rotate(${turned}deg)` }}><circle r="14" fill="var(--btn)" stroke="var(--line)" /></g>}
          </Dial>
        </State>
        <State label="A beam either side, its hub further out" width={260}>
          <Dial id="parts-dial-beam" label="Aim, still" heading="Points" says={() => "58° right"} value={233} min={0} max={350} top={175} lit={(v) => [v - 8, v + 8]} hub={30} onChange={() => {}} />
        </State>
        <State label="Nothing lit, disabled" width={260}>
          <Dial id="parts-dial-off" label="Aim, unavailable" heading="Points" says={() => "unknown"} value={175} min={5} max={355} top={180} disabled onChange={() => {}} />
        </State>
      </Part>

      <Part name="Track" rule="A groove you slide along or set: tap to jump (animated), drag to follow the finger, a vertical swipe scrolls the page. The fill is the accent; the value flips where it passes. Off is the plain groove.">
        <State label="On, slide it" width={280}><PlainTrack id="parts-track-on" initial={40} /></State>
        <State label="Off" width={280}><PlainTrack id="parts-track-off" initial={40} lit={false} /></State>
      </Part>

      <Part name="Track, each card's fill" rule="Brightness, volume and shade position share one handle. Curtains open from the middle. The heat/cool range fills the zone between its handles. The warmth ruler has no groove.">
        <State label="Light: brightness" width={280}><BrightnessBar id="parts-light" label="Brightness" value={level} on onChange={setLevel} /></State>
        <State label="Sound: volume" width={280}><VolumeBar id="parts-sound" value={volume} on onChange={setVolume} /></State>
        <State label="Cover: curtains" width={280}><PositionBar id="parts-curtain" label="Curtains position" origin="center" position={curtain} moving={false} text={`${curtain}% open`} onChange={setCurtain} /></State>
        <State label="Cover: shade" width={280}><PositionBar id="parts-shade" label="Shade position" position={shade} moving={false} text={`${shade}% open`} onChange={setShade} /></State>
        <State label="Climate: heat/cool range, cooling" width={280}>
          <div data-action="cooling" className="cw"><RangeBar id="parts-range" name="Thermostat" low={range[0]} high={range[1]} current={22.5} min={16} max={30} step={0.5} onChange={setRangePair} /></div>
        </State>
        <State label="Light: warmth" width={280}><WarmthRuler id="parts-warmth" kelvin={kelvin} min={2200} max={6500} onChange={setKelvin} /></State>
        <State label="Light: warmth, lamp off" width={280}><WarmthRuler id="parts-warmth-off" kelvin={2700} min={2200} max={6500} disabled onChange={() => {}} /></State>
      </Part>

      <Part name="Level bar" rule="One level in a groove (LevelBar): a fan's speed, a sound's volume. The card's colour reaches the handle when on. The value sits beside the groove or above it on narrow cards. One that asks first draws where it is slid and asks once a tap or a drag lets go (onCommit), then takes no press while its question stands (disabled), so a second tap can't ask again.">
        <State label="On, slide it" width={280}><LevelBar id="parts-level" label="Fan speed" value={speed} min={1} max={100} on text={(v) => `${v}%`} valueText={(v) => `${v} percent`} onChange={setSpeed} /></State>
        <State label={gateAsked == null ? "Asks first, once let go: slide it" : `Asks first: Move to ${gateAsked}%?`} width={280}>
          <LevelBar id="parts-level-asks" label="Front gate position…" value={gate} min={0} max={100} on text={(v) => `${v}%`} valueText={(v) => `${v} percent`} onChange={setGate} onCommit={setGateAsked} />
        </State>
        <State label="A question stands: takes no press" width={280}><LevelBar id="parts-level-asked" label="Front gate position…" value={40} min={0} max={100} on text={(v) => `${v}%`} valueText={(v) => `${v} percent`} disabled onChange={() => {}} /></State>
      </Part>

      <Part name="Readout" cardRole="reading" rule="A reading's figures with no container: look at it. With details, the whole readout opens them.">
        <State label="Opens details" width={220}>
          <Readout label="21.4 degrees, 48 percent humidity" onOpen={() => {}}><span className="hd-bar"><span className="hd-metric">21.4°</span></span></Readout>
        </State>
        <State label="No reading yet" width={220}>
          <Readout label="No reading yet"><span className="hd-bar"><span className="hd-none">No reading yet</span></span></Readout>
        </State>
      </Part>

      <Part name="Picture" cardRole="reading" rule="A camera's still or a player's artwork, on usePicture: a readout, so a neutral well with no edge of its own, the frame in it and never a word over it. It loads once seen, decodes before it draws, and keeps its last frame while the next loads. Before a frame, or with none to keep, the well holds the card's glyph; unavailable is dashed and shows no frame at all. Pressed, it opens the stream or the details; unavailable, it takes no press.">
        <State label="A still, 16:9" width={280}><Live src={PICTURE_DOORSTEP} label="Front door camera" onOpen={() => {}} openLabel="Open live view" /></State>
        <State label="At night" width={280}><Live src={PICTURE_NURSERY} label="Nursery camera" /></State>
        <State label="21:9, cropped" width={280}><Live src={PICTURE_WIDE} label="Driveway camera" /></State>
        <State label="21:9 whole, in a sheet" width={280}><Live src={PICTURE_WIDE} label="Driveway camera" fit="contain" /></State>
        <State label="Artwork, 1:1" width={120}><Live src={ARTWORK_SUNDAY} label="Artwork" ratio="1 / 1" /></State>
        <State label="3:4 artwork, cropped" width={120}><Live src={ARTWORK_TALL} label="Artwork" ratio="1 / 1" /></State>
        <State label="Before a frame" width={280}><Picture picture={held("loading")} label="Front door camera" /></State>
        <State label="Failed, nothing kept" width={280}><Picture picture={held("failed")} label="Front door camera" /></State>
        <State label="Unavailable" width={280}><Picture picture={held("ready", PICTURE_DOORSTEP)} label="Front door camera" unavailable onOpen={() => {}} /></State>
      </Part>

      <Part name="Unavailable" rule="Muted words replace the control. The orb has a dashed outline.">
        <State label="In a card" width={280}><UnavailableSlot lastSeen="10:42" /></State>
      </Part>

      <Part name="Alarm pill" cardRole="reading" rule="An alarm that has gone off (a baby's oxygen, smoke): the one place warn fills, in the slot over the control, in every footprint. Its alert on the left, its figure or since when on the right; the fill deepens under the words, and holds still under reduced motion.">
        <State label="Smoke" width={280}><AlarmPill alert="Smoke alarm" value="Since 11:52" /></State>
        <State label="Two vitals, a figure" width={340}><AlarmPill alert="Low oxygen" spoken="Nova. Low oxygen, 84 percent. High heart rate." more="High pulse" value="84% O₂" /></State>
        <State label="With the one thing to do" width={340}><AlarmPill alert="Alarm" more="Hall motion" action={<button type="button" className="al-cd-b hd-inset-hit--always">Disarm</button>} /></State>
      </Part>

      <Part name="Today strip" surface="hd--featured" rule="24 hourly sticks: height is that hour's level, the current hour is the accent. Hours not yet come are a short line; unavailable hours are dashed. Hours known ahead (a calendar's plan, forecastFrom) draw their level as lighter sticks, as the weather's forecast does.">
        <State label="A day so far" width={340}><TodayStrip samples={DAY} currentHour={18} summary="On 4h 10m" /></State>
        <State label="Hours known ahead (forecastFrom)" width={340}><Today samples={PLAN} currentHour={12} forecastFrom={13} summary="Busy 3h 30m" /></State>
      </Part>

      <Part name="Confirm and Keypad" cardRole="state" rule="A guarded action's answer, in the sheet, on useGuardedAction: the question when no code is asked for (Cancel raised and focused, the action in the inverse, taking no press for a moment), or the keypad when one is (raised digits, enter in the inverse; a wrong code shakes the dots).">
        <State label="The question" width={340}><Confirm question={lockQuestion("unlock", "Front door")} detail={lockAskDetail("unlock", "Front door")} action={lockAskAction("unlock")} onConfirm={() => {}} onCancel={() => {}} /></State>
        <State label="Waiting for the answer" width={340}><Confirm question={lockQuestion("unlock", "Front door")} detail={lockAskDetail("unlock", "Front door")} action={lockAskAction("unlock")} busy waiting={LOCK_WAITING} onConfirm={() => {}} onCancel={() => {}} /></State>
        <State label="Didn't go through" width={340}><Confirm question={lockQuestion("unlock", "Front door")} detail={lockAskDetail("unlock", "Front door")} action={lockAskAction("unlock")} error={ACTION_FAILED} onConfirm={() => {}} onCancel={() => {}} /></State>
        <State label="The keypad (1234)" width={340}><Keypad prompt={`Enter the code to ${lockCodeFor("unlock")}`} onSubmit={(code) => code === "1234"} onCancel={() => {}} /></State>
      </Part>

      <Part name="Facts" rule="The sheet's small print: two facts, at its start and end, in the words @dashhaus/core/entities/facts gives every card. Under a hairline, in the faint ink; a warning keeps its colour.">
        <State label="Last changed" width={340}><Facts start="Last changed 10:58" end="Dimmable, warmth" /></State>
        <State label="Unavailable" width={340}><Facts start="Last seen 10:42" end="Kitchen" /></State>
        <State label="A warning" width={340}><Facts start="Battery 8%, replace soon" warn end="Updated 10:42" /></State>
      </Part>

      <Part name="Circle button" rule="The sheet's close button: round and raised. A card has no other.">
        <State label="Close"><CircleButton label="Close"><IconClose /></CircleButton></State>
      </Part>
    </div>
  );
}

export const Parts: Story = { render: () => <AllParts /> };
