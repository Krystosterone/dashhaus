import { describe, expect, it } from "vitest";
import { createDemoFanHaTransport } from "./fan";
import type { HassEntities } from "../ha/types";

const subscribe = async () => {
  const transport = createDemoFanHaTransport();
  const seen: { latest?: HassEntities } = {};
  transport.subscribeEntities((entities) => { seen.latest = entities; });
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  return { transport, seen };
};

describe("createDemoFanHaTransport", () => {
  it("answers toggle, turn_on and turn_off, resuming the last speed", async () => {
    const { transport, seen } = await subscribe();
    await transport.callService("fan", "toggle", { entity_id: "fan.living_room_ceiling" });
    expect(seen.latest?.["fan.living_room_ceiling"]).toMatchObject({ state: "off", attributes: { percentage: 0 } });
    await transport.callService("fan", "turn_on", { entity_id: "fan.living_room_ceiling" });
    expect(seen.latest?.["fan.living_room_ceiling"]).toMatchObject({ state: "on", attributes: { percentage: 40 } });
    await transport.callService("fan", "turn_off", { entity_id: "fan.living_room_ceiling" });
    expect(seen.latest?.["fan.living_room_ceiling"].state).toBe("off");
    await transport.callService("fan", "toggle", { entity_id: "fan.bathroom_extractor" });
    expect(seen.latest?.["fan.bathroom_extractor"].state).toBe("on");
    expect(seen.latest?.["fan.bathroom_extractor"].attributes.percentage).toBeUndefined();
  });
});
