import { describe, expect, it } from "vitest";
import { __name__FromHass } from "./__name__";

const raw = {
  entity_id: "__domain__.living_room",
  state: "42.5",
  attributes: { friendly_name: "Living room", unit_of_measurement: "ppm" },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
};

// Its name, area, times and unavailable states are held for every domain in `fixtures.test.ts`: add its own attributes here.
describe("__name__FromHass", () => {
  it("maps the reading and its unit", () => {
    expect(__name__FromHass(raw, raw.entity_id)).toMatchObject({ state: "ok", value: 42.5, unit: "ppm" });
  });

  it("has no value while unknown or unavailable", () => {
    for (const state of ["unknown", "unavailable"]) expect(__name__FromHass({ ...raw, state }, raw.entity_id)).toMatchObject({ state: "unavailable", value: undefined });
  });

  it("is no reading, not a value, when the state isn't a finite number", () => {
    for (const state of ["", "abc", "Infinity"]) expect(__name__FromHass({ ...raw, state }, raw.entity_id)).toMatchObject({ state: "ok", value: undefined });
  });

  it("lets the host's unit win over the raw one", () => {
    expect(__name__FromHass(raw, raw.entity_id, { unit: "%" }).unit).toBe("%");
  });
});
