import { describe, expect, it, vi } from "vitest";
import { VALVE_CLASS_LABEL } from "../../entities/valve/words";
import { valveAsksFirst } from "../../entities/valve/position";
import type { ValveClass, ValveEntity } from "../../entities/valve/types";
import { VALVE_ACTIONS, createValveHandlers } from "./valve";

const entity: ValveEntity = {
  entityId: "valve.garden", name: "Garden", state: "open", deviceClass: "water", position: 60,
  supportsOpen: true, supportsClose: true, supportsStop: true, supportsPosition: true,
};
const target = { entity_id: "valve.garden" };
const setup = (over: Partial<ValveEntity> = {}) => {
  const callService = vi.fn(async (..._call: unknown[]): Promise<unknown> => undefined);
  const onError = vi.fn();
  return { callService, onError, handlers: createValveHandlers({ callService } as never, { ...entity, ...over }, { onError }) };
};

describe("createValveHandlers", () => {
  it("calls Home Assistant's own services", async () => {
    const { callService, handlers } = setup();
    await handlers.onOpenValve();
    await handlers.onCloseValve();
    handlers.onStopValve();
    await handlers.onSetPosition?.(30);
    expect(callService.mock.calls).toEqual([
      ["valve", "open_valve", target],
      ["valve", "close_valve", target],
      ["valve", "stop_valve", target],
      ["valve", "set_valve_position", { ...target, position: 30 }],
    ]);
  });

  it("opens and closes by its position where it declares neither service", async () => {
    const { callService, handlers } = setup({ supportsOpen: false, supportsClose: false });
    await handlers.onOpenValve();
    await handlers.onCloseValve();
    expect(callService.mock.calls.map(([, service, data]) => [service, data])).toEqual([
      ["set_valve_position", { ...target, position: 100 }],
      ["set_valve_position", { ...target, position: 0 }],
    ]);
  });

  it("sends nothing the valve doesn't support, and says so", async () => {
    const { callService, onError, handlers } = setup({ supportsOpen: false, supportsClose: false, supportsStop: false, supportsPosition: false });
    await expect(handlers.onOpenValve()).resolves.toBe("failed");
    await expect(handlers.onCloseValve()).resolves.toBe("failed");
    handlers.onStopValve();
    expect(handlers.onSetPosition).toBeUndefined();
    expect(callService).not.toHaveBeenCalled();
    expect(onError.mock.calls.map(([error]) => error.code)).toEqual(["unsupported", "unsupported", "unsupported"]);
  });

  it("clamps a position to its range, and refuses one that isn't a number", async () => {
    const { callService, onError, handlers } = setup();
    await handlers.onSetPosition?.(140);
    await handlers.onSetPosition?.(-5);
    await expect(handlers.onSetPosition?.(NaN)).resolves.toBe("failed");
    expect(callService.mock.calls.map(([, , data]) => (data as { position: number }).position)).toEqual([100, 0]);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "invalid_input" }));
  });

  it("never sends while unavailable, and still does while unknown", async () => {
    const gone = setup({ state: "unavailable" });
    await gone.handlers.onOpenValve();
    await gone.handlers.onSetPosition?.(30);
    gone.handlers.onStopValve();
    expect(gone.callService).not.toHaveBeenCalled();
    expect(gone.onError).toHaveBeenCalledTimes(3);
    const unknown = setup({ state: "unknown" });
    await expect(unknown.handlers.onOpenValve()).resolves.toBe("done");
  });

  it("answers failed when Home Assistant refuses, and never lets Retry open a gas valve", async () => {
    const { callService, onError, handlers } = setup({ deviceClass: "gas" });
    callService.mockRejectedValueOnce(new Error("no"));
    await expect(handlers.onOpenValve()).resolves.toBe("failed");
    expect(onError).toHaveBeenCalledTimes(1);
    await handlers.onSetPosition?.(40);
    await handlers.onCloseValve();
    expect(callService.mock.calls.map((call) => call[3])).toEqual([{ retry: false }, { retry: false }, undefined]);
  });

  it("declares that opening asks for exactly the classes valveAsksFirst names", () => {
    const asks = (Object.keys(VALVE_CLASS_LABEL) as ValveClass[]).filter((deviceClass) => valveAsksFirst({ deviceClass }));
    expect(VALVE_ACTIONS.onOpenValve.when.deviceClass).toEqual(asks);
    expect(VALVE_ACTIONS.onSetPosition.when.deviceClass).toEqual(asks);
    expect(valveAsksFirst({})).toBe(false);
  });
});
