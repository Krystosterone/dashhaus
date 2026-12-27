import { describe, expect, it } from "vitest";
import { createDemoDysonHaTransport } from "./dyson";
import type { HassEntities } from "../ha/types";

const subscribe = async () => {
  const transport = createDemoDysonHaTransport();
  const seen: { latest?: HassEntities } = {};
  transport.subscribeEntities((entities) => { seen.latest = entities; });
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  return { transport, seen };
};

describe("createDemoDysonHaTransport", () => {
  it("aims hass-dyson's sliders: the centre keeps the width, the width the centre, the ends following", async () => {
    const { transport, seen } = await subscribe();
    const value = (name: string) => seen.latest?.[`number.living_room_hot_cool_oscillation_${name}`].state;
    await transport.callService("number", "set_value", { entity_id: "number.living_room_hot_cool_oscillation_center_angle", value: 120 });
    expect([value("center_angle"), value("angle"), value("low_angle"), value("high_angle")]).toEqual(["120", "0", "120", "120"]);
    await transport.callService("number", "set_value", { entity_id: "number.living_room_hot_cool_oscillation_angle", value: 90 });
    expect([value("center_angle"), value("angle"), value("low_angle"), value("high_angle")]).toEqual(["120", "90", "75", "165"]);
    expect(seen.latest?.["select.living_room_hot_cool_oscillation"].state).toBe("90°");
    expect(seen.latest?.["fan.living_room_hot_cool"].attributes.oscillating).toBe(true);
  });

  it("switches the fan on with its heat", async () => {
    const { transport, seen } = await subscribe();
    await transport.callService("fan", "turn_off", { entity_id: "fan.living_room_hot_cool" });
    await transport.callService("climate", "set_hvac_mode", { entity_id: "climate.living_room_hot_cool", hvac_mode: "heat" });
    expect(seen.latest?.["fan.living_room_hot_cool"].state).toBe("on");
  });
});
