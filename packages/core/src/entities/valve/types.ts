import type { HourSample } from "../history";

/** Home Assistant valve device classes: what runs through it. */
export type ValveClass = "water" | "gas";

/**
 * What a gas valve asks first for (`valveAsksFirst`): opening it, or setting it to a position between its ends. Closing
 * and stopping never ask.
 */
export type ValveAsk = "open" | { position: number };

/** What moving a valve answers. `done`: Home Assistant took it (the state change follows). `failed`: it didn't go through. */
export type ValveOutcome = "done" | "failed";

/** A valve action's answer, now or later; nothing means `done`. */
export type ValveResult = ValveOutcome | void | Promise<ValveOutcome | void>;

/** Mirrors the parts of a Home Assistant `valve.*` entity the card needs. Position: 0 closed, 100 open. */
export interface ValveEntity {
  /** The Home Assistant entity id. */
  entityId: string;
  /** Its name: the `name` option, else Home Assistant's friendly name, else its entity id. */
  name: string;
  /** Its area: the `area` option, else the one Home Assistant's registries resolve; none when neither has one. */
  area?: string;
  /**
   * `unknown` is reachable but not reporting where it is: an optimistic valve before its first command. It can be
   * commanded, and it is never drawn as closed or as unavailable.
   */
  state: "open" | "closed" | "opening" | "closing" | "unknown" | "unavailable";
  /** What runs through it; none where Home Assistant doesn't say. */
  deviceClass?: ValveClass;
  /** current_position, 0-100, whether or not it can be set. Omitted when the valve reports none. */
  position?: number;
  /** Whether it declares `open_valve` (`OPEN`), `close_valve` (`CLOSE`), `stop_valve` (`STOP`) and `set_valve_position` (`SET_POSITION`). */
  supportsOpen: boolean;
  supportsClose: boolean;
  supportsStop: boolean;
  supportsPosition: boolean;
  /** Home Assistant assumes where it is rather than hearing it (`assumed_state`), so both ends act. */
  assumedState?: boolean;
  lastChanged?: string;
  /** While it is unavailable, when it was last reachable: the `lastSeen` option, else what Home Assistant reports. */
  lastSeen?: string;
}

export interface ValveHistory {
  /** How open each hour was, 0-1; "unavailable"; null for hours ahead. */
  samples: HourSample[];
  currentHour: number;
}
