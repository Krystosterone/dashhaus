import type { HumidifierEntity } from "../../entities/humidifier/types";
import type { ActionOutcome, HaActionError, HaStore } from "../types";
import { serviceRunner } from "./run";
import type { ActionKinds } from "./kinds";

export interface HumidifierHandlers {
  /** Calls `humidifier.toggle`. */
  onToggle: () => void;
  /**
   * Only for a device that reports a target. Calls `humidifier.set_humidity`, rounded to a whole percent; outside
   * `minHumidity` to `maxHumidity` reports `invalid_input`.
   */
  onTargetChange?: (humidity: number) => Promise<ActionOutcome>;
  /** Only with modes. Calls `humidifier.set_mode`; a mode the device doesn't list reports `unsupported`. */
  onModeChange?: (mode: string) => void;
}

/** What each handler is, for a card drawing humidifier without knowing it (`ActionKind`). */
export const HUMIDIFIER_ACTIONS = {
  onToggle: { takes: "nothing" },
  onTargetChange: { takes: "level", field: "targetHumidity", min: "minHumidity", max: "maxHumidity" },
  onModeChange: { takes: "choice", field: "mode", options: "modes" },
} as const satisfies ActionKinds<HumidifierHandlers, HumidifierEntity>;

export interface HumidifierHandlerOptions {
  onError?: (error: HaActionError) => void;
}

/**
 * Create safe callback handlers for the HumidifierTile contract. Each handler builds one native
 * `humidifier.*` service call; gate what the entity can't do and report it rather than sending it.
 */
export function createHumidifierHandlers(caller: Pick<HaStore, "callService">, entity: HumidifierEntity, options: HumidifierHandlerOptions = {}): HumidifierHandlers {
  const { run, unsupported, invalidInput, actionable } = serviceRunner(caller, "humidifier", entity, options.onError);
  return {
    onToggle: () => {
      if (actionable()) run("toggle");
    },
    // Only a device that reports a target can be set; HA takes whole percent.
    onTargetChange: entity.targetHumidity != null
      ? async (humidity) => {
        if (!actionable()) return "failed";
        if (!Number.isFinite(humidity)) {
          invalidInput(`${entity.entityId} humidity must be finite`);
          return "failed";
        }
        const value = Math.round(humidity);
        if (value < entity.minHumidity || value > entity.maxHumidity) {
          invalidInput(`${entity.entityId} humidity is outside its supported range`);
          return "failed";
        }
        return run("set_humidity", { humidity: value });
      }
      : undefined,
    onModeChange: entity.modes && entity.modes.length > 0
      ? (mode) => {
        if (!actionable()) return;
        if (!entity.modes?.includes(mode)) {
          unsupported(`${entity.entityId} does not support mode ${mode}`);
          return;
        }
        run("set_mode", { mode });
      }
      : undefined,
  };
}
