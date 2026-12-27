import { describe, expect, it } from "vitest";
import { fanFromHass } from "./fan";
import fixtures from "../fixtures/fan.json";

const raw = {
  entity_id: "fan.bedroom",
  state: "on",
  attributes: {
    friendly_name: "Bedroom",
    percentage: 66,
    percentage_step: 100 / 3,
    preset_mode: "sleep",
    preset_modes: ["normal", "sleep", "nature"],
    oscillating: true,
    direction: "forward",
    supported_features: 1 | 2 | 4 | 8 | 16 | 32,
  },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
};
const withAttributes = (attributes: Record<string, unknown>, state = raw.state) => ({ ...raw, state, attributes: { ...raw.attributes, ...attributes } });

describe("fanFromHass", () => {
  it("reads every declared control and its value", () => {
    expect(fanFromHass(raw, raw.entity_id)).toMatchObject({
      supportsSpeed: true,
      percentage: 66,
      speedCount: 3,
      supportsPreset: true,
      presetModes: ["normal", "sleep", "nature"],
      presetMode: "sleep",
      supportsOscillate: true,
      oscillating: true,
      supportsDirection: true,
      direction: "forward",
    });
  });

  it("reads only what supported_features declares", () => {
    const onOff = fanFromHass(withAttributes({ supported_features: 16 | 32 }), raw.entity_id);
    expect(onOff).toMatchObject({ supportsTurnOn: true, supportsTurnOff: true, supportsSpeed: false, supportsPreset: false, supportsOscillate: false, supportsDirection: false });
    expect(onOff.percentage).toBeUndefined();
    expect(onOff.speedCount).toBeUndefined();
    expect(onOff.presetModes).toBeUndefined();
    expect(onOff.presetMode).toBeUndefined();
    expect(onOff.oscillating).toBeUndefined();
    expect(onOff.direction).toBeUndefined();
    const missing = fanFromHass(withAttributes({ supported_features: undefined }), raw.entity_id);
    expect(missing).toMatchObject({ supportsSpeed: false, supportsTurnOn: false, supportsTurnOff: false });
  });

  it("has no speed or preset while off, but keeps its swing and direction", () => {
    const off = fanFromHass(withAttributes({ percentage: 0, preset_mode: null }, "off"), raw.entity_id);
    expect(off.percentage).toBeUndefined();
    expect(off.presetMode).toBeUndefined();
    expect(off.oscillating).toBe(true);
    expect(off.direction).toBe("forward");
  });

  it("drops impossible values", () => {
    const bad = fanFromHass(withAttributes({ percentage: 140, preset_mode: "turbo", oscillating: "yes", direction: "sideways", preset_modes: ["sleep", "", 4, "sleep"] }), raw.entity_id);
    expect(bad.percentage).toBeUndefined();
    expect(bad.presetMode).toBeUndefined();
    expect(bad.presetModes).toEqual(["sleep"]);
    expect(bad.oscillating).toBeUndefined();
    expect(bad.direction).toBeUndefined();
    expect(fanFromHass(withAttributes({ percentage: Number.NaN }), raw.entity_id).percentage).toBeUndefined();
    expect(fanFromHass(withAttributes({ percentage: 42.6 }), raw.entity_id).percentage).toBe(43);
  });

  it("is stepless without a usable percentage_step", () => {
    expect(fanFromHass(withAttributes({ percentage_step: undefined }), raw.entity_id).speedCount).toBe(100);
    expect(fanFromHass(withAttributes({ percentage_step: 0 }), raw.entity_id).speedCount).toBe(100);
  });

  it("has no preset control when the fan declares presets but lists none", () => {
    expect(fanFromHass(withAttributes({ preset_modes: [] }), raw.entity_id).supportsPreset).toBe(false);
  });

  it("has no values while unknown, unavailable or missing", () => {
    for (const state of ["unknown", "unavailable"]) expect(fanFromHass({ ...raw, state }, raw.entity_id)).toMatchObject({ percentage: undefined, oscillating: undefined, direction: undefined });
    expect(fanFromHass(undefined, "fan.missing").supportsSpeed).toBe(false);
  });

  it("reads the fixture's ceiling fan and on/off extractor", () => {
    const ceiling = fanFromHass(fixtures["fan.living_room_ceiling"], "fan.living_room_ceiling");
    expect(ceiling).toMatchObject({ percentage: 40, speedCount: 100, supportsDirection: true, direction: "reverse", supportsOscillate: false, supportsPreset: false });
    const extractor = fanFromHass(fixtures["fan.bathroom_extractor"], "fan.bathroom_extractor");
    expect(extractor).toMatchObject({ state: "off", supportsSpeed: false, supportsPreset: false, supportsOscillate: false, supportsDirection: false });
  });

  it("says when Home Assistant only assumes its state", () => {
    expect(fanFromHass(withAttributes({ assumed_state: true }), raw.entity_id).assumedState).toBe(true);
    expect(fanFromHass(withAttributes({}), raw.entity_id)).not.toHaveProperty("assumedState");
  });
});
