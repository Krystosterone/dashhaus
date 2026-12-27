import { useEffect, useMemo, useRef, useState } from "react";
import type { HourSample } from "../entities/history";
import { openness } from "../entities/cover/position";
import type { ValveEntity, ValveHistory } from "../entities/valve/types";

/** Example data for stories. The clock is fixed at 11:54 so screenshots stay stable. */
const NOW = { hour: 11, minute: 54 };
const stamp = `${NOW.hour}:${String(NOW.minute).padStart(2, "0")}`;

export interface ValveSeed {
  entity: ValveEntity;
  /** Hours 0 to NOW.hour - 1: how open each hour was. */
  past: HourSample[];
}

/** A valve that only opens and closes, and one that also stops and takes a position. */
const twoWay = { supportsOpen: true, supportsClose: true, supportsStop: false, supportsPosition: false } as const;
const every = { supportsOpen: true, supportsClose: true, supportsStop: true, supportsPosition: true } as const;
const none = { supportsOpen: false, supportsClose: false, supportsStop: false, supportsPosition: false } as const;

export const VALVE_SEEDS = {
  /** A house's shut-off: open is how it should be, so it warns of nothing. */
  open: {
    entity: { ...twoWay, entityId: "valve.water_main", name: "Water main", area: "Utility room", state: "open", deviceClass: "water", lastChanged: "Mon 09:12" },
    past: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  closed: {
    entity: { ...twoWay, entityId: "valve.front_lawn", name: "Front lawn", area: "Garden", state: "closed", deviceClass: "water", lastChanged: "06:30" },
    past: [0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0],
  },
  /** An irrigation valve that takes a position. */
  position: {
    entity: { ...every, entityId: "valve.garden_beds", name: "Garden beds", area: "Garden", state: "open", deviceClass: "water", position: 60, lastChanged: "11:20" },
    past: [0, 0, 0, 0, 0, 0, 0.4, 0, 0, 0, 0],
  },
  opening: {
    entity: { ...every, entityId: "valve.greenhouse_drip", name: "Greenhouse drip", area: "Garden", state: "opening", deviceClass: "water", position: 35, lastChanged: "11:54" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  /** No position, on its way shut: neither open nor closed, and its press stops it. */
  closing: {
    entity: { ...twoWay, supportsStop: true, entityId: "valve.pool_fill", name: "Pool fill", area: "Patio", state: "closing", deviceClass: "water", lastChanged: "11:53" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 1],
  },
  /** It reports how far open it is but can't be set there: a figure, never a bar. */
  reported: {
    entity: { ...twoWay, entityId: "valve.cistern", name: "Cistern inlet", area: "Attic", state: "open", deviceClass: "water", position: 40, lastChanged: "10:05" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.4],
  },
  /** A shut-off that only closes from here: once closed, someone opens it by hand. */
  closeOnly: {
    entity: { ...none, supportsClose: true, entityId: "valve.washer_shut_off", name: "Washer shut-off", area: "Laundry", state: "open", deviceClass: "water", lastChanged: "Sun 18:02" },
    past: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  /** It declares none of its services, so it is only read. */
  readOnly: {
    entity: { ...none, entityId: "valve.street_supply", name: "Street supply", area: "Utility room", state: "open", lastChanged: "Oct 2" },
    past: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  /** Gas: opening it asks first, closing it is one press. */
  gas: {
    entity: { ...twoWay, entityId: "valve.gas_main", name: "Gas main", area: "Kitchen", state: "closed", deviceClass: "gas", lastChanged: "08:40" },
    past: [1, 1, 1, 1, 1, 1, 1, 1, 0.7, 0, 0],
  },
  /** Gas with a position: setting it asks too, except to closed. */
  gasPosition: {
    entity: { ...every, entityId: "valve.fireplace_gas", name: "Fireplace gas", area: "Living room", state: "open", deviceClass: "gas", position: 40, lastChanged: "10:58" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.1],
  },
  /** Gas on its way open with no stop: closing it is still one press. */
  gasOpening: {
    entity: { ...twoWay, entityId: "valve.hob_gas", name: "Hob gas", area: "Kitchen", state: "opening", deviceClass: "gas", lastChanged: "11:54" },
    past: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  },
  /** Reachable, but never said where it is: an optimistic valve before its first command. */
  unknown: {
    entity: { ...twoWay, entityId: "valve.orchard", name: "Orchard", area: "Garden", state: "unknown", deviceClass: "water", lastChanged: "06:00" },
    past: [0, 0, 0, 0, 0, 0, "unavailable", "unavailable", "unavailable", "unavailable", "unavailable"],
  },
  /** Closed as Home Assistant assumes, never hears, so both ends act. */
  assumed: {
    entity: { ...twoWay, entityId: "valve.hedge_drip", name: "Hedge drip", area: "Garden", state: "closed", deviceClass: "water", assumedState: true, lastChanged: "07:45" },
    past: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  },
  unavailable: {
    entity: { ...every, entityId: "valve.garage_tap", name: "Garage tap", area: "Garage", state: "unavailable", deviceClass: "water", lastSeen: "08:20" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, "unavailable", "unavailable", "unavailable"],
  },
} satisfies Record<string, ValveSeed>;

export type ValveSeedName = keyof typeof VALVE_SEEDS;

/** Worst-case data: the card's Worst case story and each skin's Foundations → Worst case draw these. */
export const VALVE_WORST_CASE: ValveSeed[] = [
  { // A long name and area, a raw float position
    entity: { ...every, entityId: "valve.beds_north", name: "Vegetable beds along the north fence", area: "Back garden and greenhouse (north side)", state: "open", deviceClass: "water", position: 99.6, lastChanged: "Fri 18:30" },
    past: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  { // A hair from closed, moving, with no stop, in a long compound name
    entity: { ...every, supportsStop: false, entityId: "valve.regner", name: "Bewässerungsventil Vorgarten", area: "Garten", state: "closing", position: 1, lastChanged: "21:59" },
    past: [],
  },
  { // No area, no class, no history, never said when it changed
    entity: { ...twoWay, entityId: "valve.valve", name: "Valve", state: "open" },
    past: [],
  },
  { // Gas with a long name and no stop: its question at its widest
    entity: { ...every, supportsStop: false, entityId: "valve.outdoor_kitchen_gas", name: "Outdoor kitchen gas supply shut-off", area: "Terrace", state: "closed", deviceClass: "gas", position: 0, lastChanged: "Fri 22:40" },
    past: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
];

/** Local state that behaves like a `valve` entity, travel included: 5% every 250 ms, or 3 s for one with no position. */
export function useDemoValve(seed: ValveSeed) {
  const [entity, setEntity] = useState<ValveEntity>(seed.entity);
  const target = useRef<number | null>(null);
  const moving = entity.state === "opening" || entity.state === "closing";
  const stepped = entity.position != null;

  useEffect(() => {
    // A seed already on its way stays there until it is pressed, so its story holds still.
    if (!moving || target.current == null) return;
    const timer = window.setInterval(() => setEntity((e) => {
      const goal = target.current;
      if (goal == null) return e;
      const at = e.position ?? goal;
      const position = at < goal ? Math.min(goal, at + 5) : Math.max(goal, at - 5);
      if (e.position != null && position !== goal) return { ...e, position };
      return { ...e, ...(e.position != null && { position }), state: goal > 0 ? "open" : "closed", lastChanged: stamp };
    }), stepped ? 250 : 3000);
    return () => window.clearInterval(timer);
  }, [moving, stepped]);

  const moveTo = (goal: number) => setEntity((e) => {
    if (e.state === "unavailable") return e;
    // Unknown, it could be anywhere, so it travels whichever way it is sent.
    const from = e.state === "unknown" ? 100 - goal : openness(e);
    target.current = goal;
    return goal === from ? { ...e, state: goal > 0 ? "open" : "closed" } : { ...e, state: goal > from ? "opening" : "closing" };
  });

  const history = useMemo<ValveHistory>(() => {
    const now: HourSample = entity.state === "unavailable" || entity.state === "unknown" ? "unavailable" : openness(entity) / 100;
    return { samples: [...seed.past, ...Array<HourSample>(NOW.hour - seed.past.length).fill(null), now, ...Array<HourSample>(23 - NOW.hour).fill(null)], currentHour: NOW.hour };
  }, [entity, seed.past]);

  return {
    entity,
    history,
    onOpenValve: () => moveTo(100),
    onCloseValve: () => moveTo(0),
    onStopValve: () => {
      target.current = null;
      setEntity((e) => (e.state === "opening" || e.state === "closing" ? { ...e, state: (e.position ?? 100) > 0 ? "open" : "closed", lastChanged: stamp } : e));
    },
    onSetPosition: moveTo,
  };
}
