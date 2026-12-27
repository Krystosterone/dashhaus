import { describe, expect, it } from "vitest";
import type { HassEntity } from "../types";
import { valveFromHass } from "./valve";

const raw = (over: Partial<HassEntity> = {}): HassEntity => ({
  entity_id: "valve.garden",
  state: "open",
  attributes: { friendly_name: "Garden", device_class: "water", current_position: 60, supported_features: 15 },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
  ...over,
});
const map = (over?: Partial<HassEntity>, options?: Parameters<typeof valveFromHass>[2]) => valveFromHass(raw(over), "valve.garden", options);

describe("valveFromHass", () => {
  it("maps identity, state, class, position and features", () => {
    expect(map({}, { area: "Outside" })).toMatchObject({
      entityId: "valve.garden", name: "Garden", area: "Outside", state: "open", deviceClass: "water", position: 60,
      supportsOpen: true, supportsClose: true, supportsStop: true, supportsPosition: true,
    });
    expect(map().lastChanged).toBeDefined();
  });

  it.each([
    [1, { supportsOpen: true, supportsClose: false, supportsPosition: false, supportsStop: false }],
    [2, { supportsOpen: false, supportsClose: true, supportsPosition: false, supportsStop: false }],
    [4, { supportsOpen: false, supportsClose: false, supportsPosition: true, supportsStop: false }],
    [8, { supportsOpen: false, supportsClose: false, supportsPosition: false, supportsStop: true }],
    [undefined, { supportsOpen: false, supportsClose: false, supportsPosition: false, supportsStop: false }],
  ])("reads supported_features %s one bit at a time", (supported_features, expected) => {
    expect(map({ attributes: { supported_features } })).toMatchObject(expected);
  });

  it("keeps a position the valve reports but can't be set to, and none out of range", () => {
    expect(map({ attributes: { current_position: 40, supported_features: 3 } })).toMatchObject({ position: 40, supportsPosition: false });
    for (const current_position of [null, "40", -1, 101, NaN]) expect(map({ attributes: { current_position, supported_features: 15 } }).position).toBeUndefined();
  });

  it("gives no class for one it doesn't know", () => {
    expect(map({ attributes: {} })).not.toHaveProperty("deviceClass");
    expect(map({ attributes: { device_class: "steam" } })).not.toHaveProperty("deviceClass");
  });

  it("keeps unknown apart from unavailable, both without a stale position", () => {
    expect(map({ state: "unknown" })).toMatchObject({ state: "unknown", position: undefined, supportsOpen: true });
    expect(map({ state: "unavailable" })).toMatchObject({ state: "unavailable", position: undefined });
    expect(map({ state: "on" }).state).toBe("unavailable");
    expect(valveFromHass(undefined, "valve.missing")).toMatchObject({ name: "valve.missing", state: "unavailable", lastSeen: undefined });
  });

  it("says when it is assumed", () => {
    expect(map({ attributes: { assumed_state: true } }).assumedState).toBe(true);
    expect(map()).not.toHaveProperty("assumedState");
  });

  it("sets lastSeen only while unavailable, preferring the explicit option", () => {
    const attributes = { last_seen: "2026-10-19T08:20:00Z" };
    expect(map({ attributes }).lastSeen).toBeUndefined();
    expect(map({ state: "unavailable", attributes }).lastSeen).toBeDefined();
    expect(map({ state: "unavailable", attributes }, { lastSeen: "07:00" }).lastSeen).toBe("07:00");
  });
});
