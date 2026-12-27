import { expect, it, vi } from "vitest";
import { createDemoVacuumHaTransport } from "./vacuum";
import type { HassEntities } from "../ha/types";

const HOME = { entity_id: "vacuum.upstairs_vacuum" };

it("goes home through Returning, or straight there with no way to go", async () => {
  vi.useFakeTimers();
  try {
    for (const [travelMs, first] of [[2400, "returning"], [0, "docked"]] as const) {
      const transport = createDemoVacuumHaTransport(undefined, { travelMs });
      let latest: HassEntities = {};
      transport.subscribeEntities((entities) => { latest = entities; });
      await transport.callService("vacuum", "return_to_base", HOME);
      expect(latest[HOME.entity_id].state).toBe(first);
      vi.advanceTimersByTime(travelMs);
      expect(latest[HOME.entity_id].state).toBe("docked");
    }
  } finally {
    vi.useRealTimers();
  }
});
