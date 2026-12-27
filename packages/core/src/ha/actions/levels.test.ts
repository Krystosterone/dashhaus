import { describe, expect, it, vi } from "vitest";
import type { ClimateEntity } from "../../entities/climate/types";
import type { CoverEntity } from "../../entities/cover/types";
import type { DysonEntity } from "../../entities/dyson/types";
import type { FanEntity } from "../../entities/fan/types";
import type { HumidifierEntity } from "../../entities/humidifier/types";
import type { LightEntity } from "../../entities/light/types";
import type { MediaPlayerEntity } from "../../entities/mediaPlayer/types";
import type { SoundEntity } from "../../entities/sound/types";
import type { ActionOutcome, HaStore } from "../types";
import { createClimateHandlers } from "./climate";
import { createCoverHandlers } from "./cover";
import { createDysonHandlers } from "./dyson";
import { createFanHandlers } from "./fan";
import { createHumidifierHandlers } from "./humidifier";
import { createLightHandlers } from "./light";
import { createMediaPlayerHandlers } from "./mediaPlayer";
import { createSoundHandlers } from "./sound";

type Caller = Pick<HaStore, "callService">;
const entity = <T>(fields: object) => ({ entityId: "x.y", name: "Y", state: "on", ...fields }) as T;
const slats = entity<CoverEntity>({ state: "open", deviceClass: "blind", supportsTilt: true, tilt: 40 });
const sizes = entity<ClimateEntity>({ state: "heat_cool", hvacModes: ["heat_cool"], minTemp: 7, maxTemp: 30, step: 0.5 });
const lamp = entity<LightEntity>({ supportsBrightness: true, supportsColorTemp: true });

/** Every handler a slider sets a level with: its thumb stays on what was asked for until this answers. */
const LEVELS: Record<string, (caller: Caller, value: number) => Promise<ActionOutcome> | undefined> = {
  "light brightness": (c, v) => createLightHandlers(c, lamp).onBrightnessChange(v),
  "light warmth": (c, v) => createLightHandlers(c, lamp).onKelvinChange?.(v),
  "climate target": (c, v) => createClimateHandlers(c, sizes).onTargetChange(v),
  "climate range": (c, v) => createClimateHandlers(c, sizes).onRangeChange?.(v, v),
  "humidifier target": (c, v) => createHumidifierHandlers(c, entity<HumidifierEntity>({ targetHumidity: 40, minHumidity: 0, maxHumidity: 100 })).onTargetChange?.(v),
  "sound volume": (c, v) => createSoundHandlers(c, entity<SoundEntity>({}), { volume: { entityId: "number.y", min: 0, max: 100, step: 1 } } as Parameters<typeof createSoundHandlers>[2]).onVolumeChange?.(v),
  "fan speed": (c, v) => createFanHandlers(c, entity<FanEntity>({ supportsSpeed: true })).onPercentageChange(v),
  "dyson speed": (c, v) => createDysonHandlers(c, entity<DysonEntity>({ supportsSpeed: true })).onPercentageChange(v),
  "media volume": (c, v) => createMediaPlayerHandlers(c, entity<MediaPlayerEntity>({ supportsVolume: true })).onVolumeChange(v),
  "cover tilt": (c, v) => createCoverHandlers(c, slats).onSetTilt?.(v),
};

describe("a level's handler answers the slider that sets it", () => {
  it.each(Object.entries(LEVELS))("%s: done once taken, failed when refused or never sent", async (_name, set) => {
    const taken = vi.fn(async () => undefined);
    await expect(set({ callService: taken }, 20)).resolves.toBe("done");
    expect(taken).toHaveBeenCalledTimes(1);
    await expect(set({ callService: vi.fn(async () => { throw new Error("offline"); }) }, 20)).resolves.toBe("failed");
    const never = vi.fn(async () => undefined);
    await expect(set({ callService: never }, NaN)).resolves.toBe("failed");
    expect(never).not.toHaveBeenCalled();
  });
});
