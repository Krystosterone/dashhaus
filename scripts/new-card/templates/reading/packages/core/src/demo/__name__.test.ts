import { expect, it } from "vitest";
import { createDemo__Name__HaTransport } from "./__name__";

// What every demo transport does alike is held in `transports.test.ts`.
it("draws a morning near the entity's own value, in its own unit", async () => {
  const history = await createDemo__Name__HaTransport().sendMessage?.("history/history_during_period", { entity_ids: ["__domain__.living_room"] });
  const states = (history as Record<string, Array<{ s: string }>>)["__domain__.living_room"].map((row) => Number(row.s));
  expect(Math.min(...states)).toBeGreaterThan(30);
  expect(Math.max(...states)).toBeLessThan(50);
});
