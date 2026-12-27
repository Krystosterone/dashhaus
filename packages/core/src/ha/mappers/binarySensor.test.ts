import { describe, expect, it } from "vitest";
import { binarySensorFromHass } from "./binarySensor";

const raw = {
  entity_id: "binary_sensor.front_door",
  state: "on",
  attributes: { friendly_name: "Front door", device_class: "door" },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
};
const battery = { entity_id: "sensor.front_door_battery", state: "12", attributes: { device_class: "battery", unit_of_measurement: "%" } };

describe("binarySensorFromHass", () => {
  it("maps its device class and the moment it last changed", () => {
    const mapped = binarySensorFromHass(raw, raw.entity_id);
    expect(mapped).toMatchObject({ state: "on", deviceClass: "door" });
    expect(mapped.changedAt).toBe(Date.parse("2026-10-19T10:00:00Z"));
  });

  it("keeps any state but on and off unavailable, never off", () => {
    for (const state of ["open", ""]) expect(binarySensorFromHass({ ...raw, state }, raw.entity_id).state).toBe("unavailable");
  });

  it("drops a device class Home Assistant doesn't define", () => {
    expect(binarySensorFromHass({ ...raw, attributes: { device_class: "doorbell" } }, raw.entity_id).deviceClass).toBeUndefined();
    expect(binarySensorFromHass({ ...raw, attributes: {} }, raw.entity_id).deviceClass).toBeUndefined();
  });

  it("composes its device's battery, or its own battery attribute, only while reachable", () => {
    expect(binarySensorFromHass(raw, raw.entity_id, { batteryEntity: battery }).battery).toBe(12);
    expect(binarySensorFromHass({ ...raw, attributes: { ...raw.attributes, battery_level: 80 } }, raw.entity_id, { batteryEntity: battery }).battery).toBe(80);
    expect(binarySensorFromHass({ ...raw, state: "unavailable" }, raw.entity_id, { batteryEntity: battery }).battery).toBeUndefined();
  });
});
