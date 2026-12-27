import type { SoundEntity } from "../../entities/sound/types";
import type { SoundVolumeRange } from "../mappers/sound";
import type { ActionOutcome, HaActionError, HaStore } from "../types";
import { serviceRunner } from "./run";
import type { ActionKinds } from "./kinds";

export interface SoundHandlers {
  /** Calls `switch.toggle`. */
  onToggle: () => void;
  /**
   * Only when a volume number with a usable range is found. Calls `number.set_value`, turning the percent back into
   * the number's range and step. Setting the volume never switches the sound on or off.
   */
  onVolumeChange?: (percent: number) => Promise<ActionOutcome>;
}

/** What each handler is, for a card drawing sound without knowing it (`ActionKind`). */
export const SOUND_ACTIONS = {
  onToggle: { takes: "nothing" },
  onVolumeChange: { takes: "level", field: "volume" },
} as const satisfies ActionKinds<SoundHandlers, SoundEntity>;

export interface SoundHandlerOptions {
  onError?: (error: HaActionError) => void;
  /** The volume `number.*`'s range; without it there is no volume to set. */
  volume?: SoundVolumeRange;
}

/**
 * Create safe callback handlers for the SoundTile contract: `switch.toggle` for the sound, and
 * `number.set_value` on its volume, the percent turned back into the number's own range and step.
 * Setting the volume never switches the sound.
 */
export function createSoundHandlers(caller: Pick<HaStore, "callService">, entity: SoundEntity, options: SoundHandlerOptions = {}): SoundHandlers {
  const { run, actionable } = serviceRunner(caller, "switch", entity, options.onError);
  const { volume } = options;
  return {
    onToggle: () => {
      if (actionable()) run("toggle");
    },
    onVolumeChange: volume
      ? async (percent) => {
        if (!actionable()) return "failed";
        const number = serviceRunner(caller, "number", { entityId: volume.entityId, state: "on" }, options.onError);
        if (!Number.isFinite(percent)) {
          number.invalidInput(`${volume.entityId} volume must be finite`);
          return "failed";
        }
        const raw = volume.min + (Math.min(100, Math.max(0, percent)) / 100) * (volume.max - volume.min);
        const stepped = volume.min + Math.round((raw - volume.min) / volume.step) * volume.step;
        // Round off the float error a fractional step leaves (0.1 * 3), within the range.
        const value = Math.min(volume.max, Math.max(volume.min, +stepped.toFixed(6)));
        return number.run("set_value", { value });
      }
      : undefined,
  };
}
