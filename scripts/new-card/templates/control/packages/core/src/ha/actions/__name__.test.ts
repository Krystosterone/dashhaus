import { describe, expect, it, vi } from "vitest";
import { create__Name__Handlers } from "./__name__";
import type { __Name__Entity } from "../../entities/__name__/types";

const entity: __Name__Entity = { entityId: "__domain__.bedroom", name: "Bedroom", state: "on" };

// A refusal, and an unavailable entity, are held for every action in `actions.test.ts`: add its own services here.
describe("create__Name__Handlers", () => {
  it("calls the native toggle service", async () => {
    const callService = vi.fn(async () => undefined);
    create__Name__Handlers({ callService }, entity).onToggle();
    await Promise.resolve();
    expect(callService).toHaveBeenCalledWith("__domain__", "toggle", { entity_id: "__domain__.bedroom" });
  });
});
