import { describe, expect, it, vi } from "vitest";
import { createClimateHandlers } from "./climate";
import type { ClimateEntity } from "../../entities/climate/types";

const entity: ClimateEntity = {
  entityId: "climate.living_room",
  name: "Thermostat",
  state: "heat",
  hvacModes: ["off", "heat", "cool", "heat_cool"],
  hvacAction: "heating",
  currentTemperature: 20.4,
  targetTemperature: 21.5,
  targetLow: 19,
  targetHigh: 24,
  minTemp: 7,
  maxTemp: 30,
  step: 0.5,
  unit: "°C",
  presetMode: "home",
  presetModes: ["home", "away"],
  fanMode: "auto",
  fanModes: ["auto", "low"],
};

describe("createClimateHandlers", () => {
  it("builds native climate service payloads", async () => {
    const callService = vi.fn(async () => undefined);
    const handlers = createClimateHandlers({ callService }, entity);

    handlers.onToggle();
    handlers.onTargetChange(22);
    handlers.onRangeChange?.(24, 19);
    handlers.onModeChange?.("cool");
    handlers.onPresetChange?.("away");
    handlers.onFanChange?.("low");
    await Promise.resolve();

    expect(callService).toHaveBeenNthCalledWith(1, "climate", "turn_off", { entity_id: "climate.living_room" });
    expect(callService).toHaveBeenNthCalledWith(2, "climate", "set_temperature", { entity_id: "climate.living_room", temperature: 22 });
    expect(callService).toHaveBeenNthCalledWith(3, "climate", "set_temperature", {
      entity_id: "climate.living_room",
      target_temp_low: 19,
      target_temp_high: 24,
    });
    expect(callService).toHaveBeenNthCalledWith(4, "climate", "set_hvac_mode", { entity_id: "climate.living_room", hvac_mode: "cool" });
    expect(callService).toHaveBeenNthCalledWith(5, "climate", "set_preset_mode", { entity_id: "climate.living_room", preset_mode: "away" });
    expect(callService).toHaveBeenNthCalledWith(6, "climate", "set_fan_mode", { entity_id: "climate.living_room", fan_mode: "low" });
  });

  it("turns an off climate entity on without inventing a mode", async () => {
    const callService = vi.fn(async () => undefined);
    const handlers = createClimateHandlers({ callService }, { ...entity, state: "off" });

    handlers.onToggle();
    await Promise.resolve();

    expect(callService).toHaveBeenCalledWith("climate", "turn_on", { entity_id: "climate.living_room" });
  });

  it("turns a unit that declares no turn_on or turn_off on and off by its modes", async () => {
    const callService = vi.fn(async () => undefined);
    const modes = { ...entity, supportsTurnOn: false, supportsTurnOff: false, hvacModes: ["off", "heat", "cool"] as ClimateEntity["hvacModes"] };
    createClimateHandlers({ callService }, modes).onToggle();
    createClimateHandlers({ callService }, { ...modes, state: "off" }).onToggle();
    await Promise.resolve();

    expect(callService).toHaveBeenNthCalledWith(1, "climate", "set_hvac_mode", { entity_id: "climate.living_room", hvac_mode: "off" });
    expect(callService).toHaveBeenNthCalledWith(2, "climate", "set_hvac_mode", { entity_id: "climate.living_room", hvac_mode: "heat" });
  });

  it("never sends a turn_off a heat-only thermostat would refuse", () => {
    const callService = vi.fn(async () => undefined);
    const onError = vi.fn();
    createClimateHandlers({ callService }, { ...entity, supportsTurnOff: false, hvacModes: ["heat"] }, { onError }).onToggle();

    expect(callService).not.toHaveBeenCalled();
    expect(onError.mock.calls[0][0]).toMatchObject({ code: "unsupported" });
  });

  it("offers no range, preset or fan speed a unit doesn't have", () => {
    const handlers = createClimateHandlers({ callService: vi.fn() }, { ...entity, hvacModes: ["off", "heat"], presetModes: undefined, fanModes: undefined });
    expect(handlers.onRangeChange).toBeUndefined();
    expect(handlers.onPresetChange).toBeUndefined();
    expect(handlers.onFanChange).toBeUndefined();
  });

  it("rejects invalid values and capability values before transport", () => {
    const callService = vi.fn(async () => undefined);
    const onError = vi.fn();
    const handlers = createClimateHandlers({ callService }, entity, { onError });

    handlers.onTargetChange(Number.NaN);
    handlers.onTargetChange(31);
    handlers.onRangeChange?.(Number.POSITIVE_INFINITY, 24);
    handlers.onModeChange?.("dry");
    handlers.onPresetChange?.("vacation");
    handlers.onFanChange?.("turbo");

    expect(callService).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(6);
    expect(onError.mock.calls.every(([error]) => error.code === "invalid_input" || error.code === "unsupported")).toBe(true);
  });

  it("rejects a target below a known partial lower bound", () => {
    const callService = vi.fn(async () => undefined);
    const onError = vi.fn();
    const handlers = createClimateHandlers({ callService }, { ...entity, minTemp: 10, maxTemp: 35 }, { onError });

    handlers.onTargetChange(8);

    expect(callService).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "invalid_input" }));
  });
});
