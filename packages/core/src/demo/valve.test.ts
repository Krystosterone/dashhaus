import { expect, it } from "vitest";
import { createDemoValveHaTransport } from "./valve";
import type { HassEntities } from "../ha/types";

it("gives no position to a valve that reports none", async () => {
  const transport = createDemoValveHaTransport();
  const seen: { latest?: HassEntities } = {};
  transport.subscribeEntities((entities) => { seen.latest = entities; });
  await new Promise<void>((resolve) => queueMicrotask(resolve));
  await transport.callService("valve", "close_valve", { entity_id: "valve.water_main" });
  expect(seen.latest?.["valve.water_main"].attributes).not.toHaveProperty("current_position");
});
