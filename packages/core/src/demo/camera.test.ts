import { describe, expect, it } from "vitest";
import { createDemoCameraHaTransport } from "./camera";
import { PICTURE_DOORSTEP } from "../seeds/pictures";
import type { HassEntities } from "../ha/types";

describe("createDemoCameraHaTransport", () => {
  it("gives each camera Home Assistant's signed picture path, and serves its still locally whatever the token", async () => {
    const transport = createDemoCameraHaTransport();
    let latest: HassEntities | undefined;
    transport.subscribeEntities((entities) => { latest = entities; });
    await new Promise<void>((resolve) => queueMicrotask(resolve));
    expect(latest?.["camera.front_door"].attributes.entity_picture).toBe("/api/camera_proxy/camera.front_door?token=demo");
    expect(transport.resolveUrl?.("/api/camera_proxy/camera.front_door?token=rotated")).toBe(PICTURE_DOORSTEP);
    expect(transport.resolveUrl?.("/api/camera_proxy/camera.elsewhere?token=demo")).toBeUndefined();
  });
});
