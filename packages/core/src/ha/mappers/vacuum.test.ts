import { describe, expect, it } from "vitest";
import { vacuumFromHass, VACUUM_FEATURES } from "./vacuum";

const ALL = VACUUM_FEATURES.START | VACUUM_FEATURES.PAUSE | VACUUM_FEATURES.RETURN_HOME | VACUUM_FEATURES.LOCATE | VACUUM_FEATURES.FAN_SPEED | VACUUM_FEATURES.BATTERY;

const raw = {
  entity_id: "vacuum.downstairs",
  state: "cleaning",
  attributes: { friendly_name: "Robot vacuum", battery_level: 72, fan_speed: "standard", fan_speed_list: ["quiet", "standard", "turbo"], status: "Cleaning", supported_features: ALL },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
};

describe("vacuumFromHass", () => {
  it("maps battery, fan speed and what it can do", () => {
    expect(vacuumFromHass(raw, raw.entity_id)).toMatchObject({
      battery: 72,
      charging: false,
      fanSpeed: "standard",
      fanSpeeds: ["quiet", "standard", "turbo"],
      supportsStart: true,
      supportsPause: true,
      supportsReturn: true,
      supportsLocate: true,
      supportsFanSpeed: true,
    });
    const mapped = vacuumFromHass(raw, raw.entity_id);
    expect(mapped.changedAt).toBe(Date.parse("2026-10-19T10:00:00Z"));
    // A status that only repeats the state is kept, and the card leaves it out.
    expect(mapped.status).toBe("Cleaning");
  });

  it.each([
    ["docked", "docked"], ["returning", "returning"], ["paused", "paused"], ["idle", "idle"], ["error", "error"],
    ["charging", "docked"], ["returning_home", "returning"], ["stopped", "idle"], ["on", "cleaning"], ["off", "idle"], ["Stuck", "error"],
  ])("maps %s to %s", (state, expected) => {
    expect(vacuumFromHass({ ...raw, state }, raw.entity_id).state).toBe(expected);
  });

  it("keeps a kind of cleaning as cleaning, said in its own words", () => {
    expect(vacuumFromHass({ ...raw, state: "spot_cleaning" }, raw.entity_id)).toMatchObject({ state: "cleaning", stateText: "Spot cleaning" });
    expect(vacuumFromHass({ ...raw, state: "mopping" }, raw.entity_id)).toMatchObject({ state: "cleaning", stateText: "Mopping" });
  });

  it("falls back to an integration's own state in words, never a guessed one", () => {
    expect(vacuumFromHass({ ...raw, state: "updating_firmware" }, raw.entity_id)).toMatchObject({ state: "other", stateText: "Updating firmware" });
  });

  it("says why it is in error, only while it is", () => {
    const attributes = { ...raw.attributes, error: "main_brush_jammed" };
    expect(vacuumFromHass({ ...raw, state: "error", attributes }, raw.entity_id).error).toBe("Main brush jammed");
    expect(vacuumFromHass({ ...raw, attributes }, raw.entity_id).error).toBeUndefined();
  });

  it("reads charging from the state, the battery icon or the status", () => {
    expect(vacuumFromHass({ ...raw, state: "charging" }, raw.entity_id).charging).toBe(true);
    expect(vacuumFromHass({ ...raw, state: "idle", attributes: { ...raw.attributes, battery_icon: "mdi:battery-charging-60" } }, raw.entity_id).charging).toBe(true);
    expect(vacuumFromHass({ ...raw, state: "docked", attributes: { ...raw.attributes, status: "Charging" } }, raw.entity_id).charging).toBe(true);
    expect(vacuumFromHass({ ...raw, state: "docked", attributes: { ...raw.attributes, status: "Charging completed" } }, raw.entity_id).charging).toBe(false);
  });

  it("declares only what supported_features says, and fan speeds only with a list", () => {
    const bare = vacuumFromHass({ ...raw, attributes: { ...raw.attributes, supported_features: VACUUM_FEATURES.START } }, raw.entity_id);
    expect(bare).toMatchObject({ supportsStart: true, supportsPause: false, supportsReturn: false, supportsLocate: false, supportsFanSpeed: false });
    const noList = vacuumFromHass({ ...raw, attributes: { ...raw.attributes, fan_speed_list: [] } }, raw.entity_id);
    expect(noList.supportsFanSpeed).toBe(false);
  });

  it("drops an impossible battery level", () => {
    expect(vacuumFromHass({ ...raw, attributes: { ...raw.attributes, battery_level: 140 } }, raw.entity_id).battery).toBeUndefined();
  });

  it("says no battery or fan speed while unavailable", () => {
    expect(vacuumFromHass({ ...raw, state: "unavailable" }, raw.entity_id)).toMatchObject({ battery: undefined, fanSpeed: undefined });
  });
});
