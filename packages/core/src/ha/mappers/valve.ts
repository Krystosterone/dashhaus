import type { HassEntity } from "../types";
import type { ValveClass, ValveEntity } from "../../entities/valve/types";
import { formatHaTime } from "../time";
import type { HourCycle } from "../../entities/clock";
import { finiteNumber, stringValue } from "../util";

export interface ValveMapOptions {
  /** The clock the timestamps are formatted against (the tile's minute clock). */
  now?: Date;
  /** The dashboard's hour cycle its times are said on (`useHourCycle`); the browser locale's when left out. */
  hourCycle?: HourCycle;
  name?: string;
  area?: string;
  /** Explicit last-reachable metadata; `last_changed` is not a last-seen timestamp. */
  lastSeen?: string;
}

const VALVE_STATES = new Set<string>(["open", "opening", "closed", "closing", "unknown"] satisfies ValveEntity["state"][]);
const VALVE_CLASSES = new Set<string>(["water", "gas"] satisfies ValveClass[]);

/** Home Assistant `ValveEntityFeature` bit values. */
export const VALVE_FEATURES = { OPEN: 1, CLOSE: 2, SET_POSITION: 4, STOP: 8 } as const;

/** Map one raw Home Assistant valve state to the presentational model. */
export function valveFromHass(raw: HassEntity | undefined, entityId: string, options: ValveMapOptions = {}): ValveEntity {
  const attributes = raw?.attributes ?? {};
  const state = raw != null && VALVE_STATES.has(raw.state) ? raw.state as ValveEntity["state"] : "unavailable";
  // An unknown valve can still be commanded, but whatever position it last held is stale.
  const readable = state !== "unavailable" && state !== "unknown";
  const position = finiteNumber(attributes.current_position);
  const deviceClass = stringValue(attributes.device_class);
  const features = finiteNumber(attributes.supported_features) ?? 0;
  const has = (bit: number) => (features & bit) !== 0;

  return {
    entityId,
    name: options.name ?? stringValue(attributes.friendly_name) ?? entityId,
    area: options.area,
    state,
    ...(deviceClass != null && VALVE_CLASSES.has(deviceClass) && { deviceClass: deviceClass as ValveClass }),
    // A valve may report a position it can't be set to (`reports_position` is apart from `SET_POSITION`).
    position: readable && position != null && position >= 0 && position <= 100 ? position : undefined,
    supportsOpen: has(VALVE_FEATURES.OPEN),
    supportsClose: has(VALVE_FEATURES.CLOSE),
    supportsStop: has(VALVE_FEATURES.STOP),
    supportsPosition: has(VALVE_FEATURES.SET_POSITION),
    ...(attributes.assumed_state === true && { assumedState: true }),
    lastChanged: formatHaTime(raw?.last_changed, options.now, options.hourCycle),
    lastSeen: state === "unavailable" ? options.lastSeen ?? formatHaTime(stringValue(attributes.last_seen), options.now, options.hourCycle) : undefined,
  };
}
