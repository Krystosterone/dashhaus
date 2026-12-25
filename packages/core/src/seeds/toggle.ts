import { useMemo, useState } from "react";
import { eitherWay } from "../entities/assumed";
import type { HourSample } from "../entities/history";
import type { ToggleEntity, ToggleHistory } from "../entities/toggle/types";

/** Example data for stories. The clock is fixed at 11:54 so screenshots stay stable. */
const NOW = { hour: 11, minute: 54 };
const stamp = `${NOW.hour}:${String(NOW.minute).padStart(2, "0")}`;
/** What "turn on for" resolves to at 11:54. */
const ENDS: Record<string, string | undefined> = { "30": "12:24", "60": "12:54", morning: "07:00", manual: undefined };

export interface ToggleSeed {
  entity: ToggleEntity;
  /** Hours 0 to NOW.hour - 1: share of each hour it was on. */
  past: HourSample[];
}

export const TOGGLE_SEEDS = {
  dnd: {
    entity: { entityId: "input_boolean.do_not_disturb", name: "Do Not Disturb", area: "Whole home", state: "on", icon: "bell-off", until: "12:54", duration: "60",
      description: "Silences phone notifications, the doorbell chime and speaker announcements.", lastChanged: "11:02" },
    past: [1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
  },
  quiet: {
    entity: { entityId: "input_boolean.quiet_mode", name: "Quiet mode", area: "Kids' rooms", state: "off", icon: "volume-off",
      description: "Lowers speakers to 20% and mutes the dishwasher and washer chimes.", lastChanged: "07:15" },
    past: [1, 1, 1, 1, 1, 1, 1, 0.25, 0, 0, 0],
  },
  guest: {
    entity: { entityId: "input_boolean.guest_mode", name: "Guest mode", area: "Whole home", state: "on", icon: "guest", duration: "manual",
      description: "Turns on the guest Wi-Fi and keeps the hallway lights low at night.", lastChanged: "Fri 18:30" },
    past: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  away: {
    entity: { entityId: "input_boolean.away", name: "Away", area: "Whole home", state: "off", icon: "away",
      description: "Sets back the heating, turns off lights and arms the cameras.", lastChanged: "Sun 20:10" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  sleeping: {
    entity: { entityId: "input_boolean.sleep_mode", name: "Sleep mode", state: "on", icon: "moon", lastChanged: "10:58" },
    past: [1, 1, 1, 1, 1, 1, 1, 0.1, 0, 0, 0.03],
  },
  novaSleep: {
    entity: { entityId: "input_boolean.nova_sleep_mode", name: "Nova Sleep", area: "Nursery", state: "off", icon: "moon",
      description: "Dims the upstairs hallway, mutes speakers near Nursery and holds the doorbell chime.", lastChanged: "07:05" },
    past: [1, 1, 1, 1, 1, 1, 1, 0.1, 0, 0, 0],
  },
  /** The nursery sound machine's own power, named for what it is on the machine: off ends a nap or the
   *  night, on brings its sound and light back. */
  soundMachine: {
    entity: { entityId: "switch.nova_sound_machine", name: "Power", area: "Nursery", state: "on", icon: "power",
      description: "Turning it off turns off the sound and the night light; on brings both back.", lastChanged: "10:58" },
    past: [1, 1, 1, 1, 1, 1, 1, 0.2, 0, 0, 0.1],
  },
  whiteNoise: {
    entity: { entityId: "switch.white_noise", name: "White noise", area: "Nursery", state: "on", icon: "waves", duration: "manual",
      description: "The sound machine by the crib.", lastChanged: "10:58" },
    past: [1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0.1],
  },
  /** An RF plug Home Assistant sends to but never hears back from (`assumed_state`): it shows on, and may not be. */
  assumed: {
    entity: { entityId: "switch.garden_fountain", name: "Fountain", area: "Garden", state: "on", icon: "waves", assumedState: true,
      description: "The pond pump, on a 433 MHz plug.", lastChanged: "09:30" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1],
  },
  /** A template switch before its first command: reachable, but it hasn't said whether it is on. */
  unknown: {
    entity: { entityId: "switch.porch_heater", name: "Porch heater", area: "Porch", state: "unknown", icon: "power", lastChanged: "06:00" },
    past: [0, 0, 0, 0, 0, 0, "unavailable", "unavailable", "unavailable", "unavailable", "unavailable"],
  },
  unavailable: {
    entity: { entityId: "switch.night_mode", name: "Night mode", area: "Bedroom", state: "unavailable", icon: "moon", lastSeen: "08:20" },
    past: [1, 1, 1, 1, 1, 1, 1, 0, "unavailable", "unavailable", "unavailable"],
  },
} satisfies Record<string, ToggleSeed>;

export type ToggleSeedName = keyof typeof TOGGLE_SEEDS;

/*
 * Worst-case data: values real Home Assistant installs produce, not random strings. Long and compound names,
 * missing areas, an end time on another day, no icon, never changed. Every skin's Worst case story draws these.
 */
export const TOGGLE_WORST_CASE: ToggleSeed[] = [
  { // A long French name, no area, on until a time tomorrow, no description
    entity: { entityId: "input_boolean.ne_pas_deranger", name: "Ne pas déranger – chambre principale", state: "on", icon: "bell-off", until: "Sun 07:00", duration: "morning", lastChanged: "23:58" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // A long name and area, on with no end
    entity: { entityId: "switch.basement_dehumidifier_smart_plug_outlet_2", name: "Basement dehumidifier smart plug outlet 2", area: "Basement storage and laundry", state: "on", lastChanged: "Mon 06:12" },
    past: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  { // No icon, no tone, no area, never changed
    entity: { entityId: "switch.x", name: "X", state: "off" },
    past: [],
  },
];

/** Local state that behaves like an input_boolean with an auto-off timer, for stories and prototypes. */
export function useDemoToggle({ entity: seed, past }: ToggleSeed) {
  const [entity, setEntity] = useState<ToggleEntity>(seed);
  const history = useMemo<ToggleHistory>(() => {
    const on = entity.state === "on";
    // Home Assistant's history reads an unknown hour as one with no reading.
    const now: HourSample = entity.state === "unavailable" || entity.state === "unknown" ? "unavailable" : on ? 0.9 : 0;
    // A day shorter than the hours so far (a toggle never on) is dark up to now.
    const samples: HourSample[] = [...past, ...Array(Math.max(0, NOW.hour - past.length)).fill(null), now, ...Array(24 - NOW.hour - 1).fill(null)];
    const pastMin = past.reduce<number>((a, x) => a + (typeof x === "number" ? Math.round(x * 60) : 0), 0);
    return { samples, currentHour: NOW.hour, onMinutes: pastMin + (on ? NOW.minute : 0) };
  }, [entity, past]);

  const set = (patch: Partial<ToggleEntity>) => setEntity((e) => (e.state === "unavailable" ? e : { ...e, ...patch, lastChanged: stamp }));
  return {
    entity,
    history,
    onToggle: () => set(entity.state === "on" ? { state: "off", until: undefined, duration: undefined } : { state: "on", until: undefined, duration: "manual" }),
    onTurnOnFor: (v: string) => set({ state: "on", duration: v, until: ENDS[v] }),
    // As the handlers give them: only while its state is assumed or unknown.
    ...(eitherWay(entity) && {
      onTurnOn: () => set({ state: "on", until: undefined, duration: "manual" }),
      onTurnOff: () => set({ state: "off", until: undefined, duration: undefined }),
    }),
  };
}
