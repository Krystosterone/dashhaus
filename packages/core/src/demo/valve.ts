import type { HaTransport, HassEntities } from "../ha/types";
import { createDemoTransport } from "./transport";
import type { DemoServices } from "./transport";

const stamp = "2026-10-19T11:20:00Z";
const initial: HassEntities = {
  // A shut-off that only opens and closes (1 | 2).
  "valve.water_main": {
    entity_id: "valve.water_main",
    state: "open",
    attributes: { friendly_name: "Water main", device_class: "water", supported_features: 1 | 2 },
    last_changed: stamp,
    last_updated: stamp,
  },
  // An irrigation valve with every feature: open, close, position and stop (1 | 2 | 4 | 8).
  "valve.garden_beds": {
    entity_id: "valve.garden_beds",
    state: "open",
    attributes: { friendly_name: "Garden beds", device_class: "water", current_position: 60, supported_features: 1 | 2 | 4 | 8 },
    last_changed: stamp,
    last_updated: stamp,
  },
};

/** A move's change, with the position it ends at for a valve that reports one. It arrives at once: the demo has no travel. */
const at = (entity: HassEntities[string], position: number) => ({
  state: position > 0 ? "open" : "closed",
  ...(entity.attributes.current_position !== undefined && { attributes: { current_position: position } }),
});

/** What a valve's services do. */
export const VALVE_SERVICES: DemoServices = {
  "valve.open_valve": ({ entity }) => at(entity, 100),
  "valve.close_valve": ({ entity }) => at(entity, 0),
  // A stopped valve stays where it was: part way, unless it reports it is shut.
  "valve.stop_valve": ({ entity }) => (entity.state === "opening" || entity.state === "closing" ? { state: entity.attributes.current_position === 0 ? "closed" : "open" } : {}),
  "valve.set_valve_position": ({ entity, data }) => (typeof data.position === "number" ? at(entity, data.position) : {}),
};

/** Storybook-only `valve` transport: the same store and service path as a host transport, answered locally. */
export function createDemoValveHaTransport(seed: HassEntities = initial): HaTransport {
  return createDemoTransport({ seed, services: VALVE_SERVICES });
}
