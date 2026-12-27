import { describe, expect, it } from "vitest";
import { binarySensorSeverity, stateSeverity } from "./severity";
import type { BinarySensorClass, BinarySensorEntity } from "./types";
import { BINARY_SENSOR_WORDS } from "./words";

const e: BinarySensorEntity = { entityId: "binary_sensor.hall_smoke", name: "Hall smoke", state: "off", deviceClass: "smoke" };

describe("binarySensorSeverity", () => {
  it("ranks every class that warns, only while on, and leaves the others a state", () => {
    const ranked = (state: "on" | "off") => {
      const by: Record<string, string[]> = {};
      for (const deviceClass of Object.keys(BINARY_SENSOR_WORDS) as BinarySensorClass[]) {
        const level = binarySensorSeverity({ ...e, deviceClass, state });
        if (level) (by[level] ??= []).push(deviceClass);
      }
      return by;
    };
    expect(ranked("on")).toEqual({
      alarm: ["carbon_monoxide", "gas", "smoke"],
      urgent: ["heat", "moisture", "problem", "safety", "tamper"],
      advisory: ["battery", "cold", "garage_door"],
    });
    expect(ranked("off")).toEqual({});
  });

  it("warns of a garage door left open, as the cover card does: advisory, ahead of a low battery", () => {
    expect(binarySensorSeverity({ ...e, deviceClass: "garage_door", state: "on" })).toBe("advisory");
    expect(stateSeverity({ ...e, deviceClass: "garage_door", state: "on", battery: 3 } as BinarySensorEntity)).toBe("advisory");
    expect(binarySensorSeverity({ ...e, deviceClass: "garage_door", state: "off" })).toBeUndefined();
  });

  it("keeps a door, a window and a plain sensor a state, not a warning, however they are", () => {
    for (const deviceClass of ["door", "window", "motion", undefined] as const) expect(stateSeverity({ ...e, deviceClass, state: "on" })).toBeUndefined();
  });

  it("falls back to a low battery as advisory, and says nothing while unavailable", () => {
    expect(binarySensorSeverity({ ...e, deviceClass: "door", state: "on", battery: 15 })).toBe("advisory");
    expect(binarySensorSeverity({ ...e, deviceClass: "door", state: "on", battery: 16 })).toBeUndefined();
    expect(binarySensorSeverity({ ...e, state: "on", battery: 5 })).toBe("alarm");
    expect(binarySensorSeverity({ ...e, state: "unavailable", battery: 5 })).toBeUndefined();
  });
});
