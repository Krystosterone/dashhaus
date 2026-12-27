import { describe, expect, it } from "vitest";
import { createDemoNumericHaTransport } from "./numeric";

describe("createDemoNumericHaTransport", () => {
  it("answers today's history in each entity's own unit", async () => {
    const transport = createDemoNumericHaTransport();
    const history = await transport.sendMessage?.("history/history_during_period", { entity_ids: ["sensor.living_room_co2", "sensor.house_energy"] }) as Record<string, Array<{ s: string }>>;
    const co2 = history["sensor.living_room_co2"].map((row) => Number(row.s));
    expect(Math.min(...co2)).toBeGreaterThan(400);
    // A meter only climbs.
    const energy = history["sensor.house_energy"].map((row) => Number(row.s));
    expect(energy).toEqual([...energy].sort((a, b) => a - b));
  });
});
