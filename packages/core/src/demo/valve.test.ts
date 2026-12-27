import { describe, expect, it } from "vitest";
import { createDemoValveHaTransport } from "./valve";
import type { HassEntities } from "../ha/types";

const subscribe = async () => {
  const transport = createDemoValveHaTransport();
  const seen: { latest?: HassEntities } = {};
  transport.subscribeEntities((entities) => { seen.latest = entities; });
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  return { transport, seen };
};

describe("createDemoValveHaTransport", () => {
  it("opens and closes, its position with it only where it reports one", async () => {
    const { transport, seen } = await subscribe();
    await transport.callService("valve", "close_valve", { entity_id: "valve.water_main" });
    expect(seen.latest?.["valve.water_main"].state).toBe("closed");
    expect(seen.latest?.["valve.water_main"].attributes).not.toHaveProperty("current_position");
    await transport.callService("valve", "open_valve", { entity_id: "valve.garden_beds" });
    expect(seen.latest?.["valve.garden_beds"]).toMatchObject({ state: "open", attributes: { current_position: 100 } });
  });

  it("sets a position, 0 being closed", async () => {
    const { transport, seen } = await subscribe();
    await transport.callService("valve", "set_valve_position", { entity_id: "valve.garden_beds", position: 25 });
    expect(seen.latest?.["valve.garden_beds"]).toMatchObject({ state: "open", attributes: { current_position: 25 } });
    await transport.callService("valve", "set_valve_position", { entity_id: "valve.garden_beds", position: 0 });
    expect(seen.latest?.["valve.garden_beds"].state).toBe("closed");
  });

  it("rejects other domains, services and unknown entities", async () => {
    const transport = createDemoValveHaTransport();
    await expect(transport.callService("cover", "open_cover", { entity_id: "valve.water_main" })).rejects.toThrow();
    await expect(transport.callService("valve", "explode", { entity_id: "valve.water_main" })).rejects.toThrow();
    await expect(transport.callService("valve", "open_valve", { entity_id: "valve.missing" })).rejects.toThrow();
  });

  it("answers today's history and the registries", async () => {
    const transport = createDemoValveHaTransport();
    const history = await transport.sendMessage?.("history/history_during_period", { entity_ids: ["valve.water_main"] });
    expect(Object.keys(history as object)).toEqual(["valve.water_main"]);
    const registry = await transport.sendMessage?.("config/entity_registry/list_for_display") as { entities: unknown[] };
    expect(registry.entities).toContainEqual(expect.objectContaining({ ei: "valve.water_main" }));
  });
});
