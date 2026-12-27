import { describe, expect, it } from "vitest";
import { numericFromHass } from "./numeric";

const raw = {
  entity_id: "sensor.living_room",
  state: "42.5",
  attributes: { friendly_name: "Living room", unit_of_measurement: "ppm" },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
};

describe("numericFromHass", () => {
  it("maps the reading and its unit", () => {
    expect(numericFromHass(raw, raw.entity_id)).toMatchObject({ state: "ok", value: 42.5, unit: "ppm" });
  });

  it("has no value while unknown or unavailable", () => {
    for (const state of ["unknown", "unavailable"]) expect(numericFromHass({ ...raw, state }, raw.entity_id)).toMatchObject({ state: "unavailable", value: undefined });
  });

  it("is no reading, not a value, when the state isn't a finite number", () => {
    for (const state of ["", "abc", "Infinity"]) expect(numericFromHass({ ...raw, state }, raw.entity_id)).toMatchObject({ state: "ok", value: undefined });
  });

  it("reads what it measures and how it counts, and drops classes it has no words for", () => {
    const co2 = { ...raw, attributes: { ...raw.attributes, device_class: "carbon_dioxide", state_class: "measurement" } };
    expect(numericFromHass(co2, raw.entity_id)).toMatchObject({ deviceClass: "carbon_dioxide", stateClass: "measurement" });
    const odd = { ...raw, attributes: { ...raw.attributes, device_class: "toString", state_class: "sometimes" } };
    expect(numericFromHass(odd, raw.entity_id)).toMatchObject({ deviceClass: undefined, stateClass: undefined });
  });

  it("keeps a negative reading and a reading with no unit", () => {
    expect(numericFromHass({ ...raw, state: "-12.5", attributes: { friendly_name: "Freezer" } }, raw.entity_id)).toMatchObject({ value: -12.5, unit: undefined });
  });

  it("lets the host's unit win over the raw one", () => {
    expect(numericFromHass(raw, raw.entity_id, { unit: "%" }).unit).toBe("%");
  });

  it("copies the limits it warns past as given, computing nothing, unavailable too", () => {
    expect(numericFromHass(raw, raw.entity_id, { warnAbove: 1200, warnBelow: 400 })).toMatchObject({ warnAbove: 1200, warnBelow: 400 });
    expect(numericFromHass(undefined, raw.entity_id, { warnBelow: -25 })).toMatchObject({ state: "unavailable", warnBelow: -25 });
    expect(numericFromHass(raw, raw.entity_id).warnAbove).toBeUndefined();
  });
});
