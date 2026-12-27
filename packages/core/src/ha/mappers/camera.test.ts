import { describe, expect, it } from "vitest";
import { cameraFromHass } from "./camera";

const raw = {
  entity_id: "camera.front_door",
  state: "idle",
  attributes: {
    friendly_name: "Front door",
    access_token: "secret",
    entity_picture: "/api/camera_proxy/camera.front_door?token=secret",
    brand: "Reolink",
    model_name: "Video Doorbell",
    motion_detection: true,
    frontend_stream_type: "hls",
    supported_features: 2,
  },
  last_changed: "2026-10-19T10:00:00Z",
  last_updated: "2026-10-19T10:00:00Z",
};

describe("cameraFromHass", () => {
  it("maps what it is", () => {
    const mapped = cameraFromHass(raw, raw.entity_id);
    expect(mapped).toMatchObject({ state: "idle", brand: "Reolink", model: "Video Doorbell", motionDetection: true });
  });

  it("never reads the picture or its token: the still is the hook's, not the model's", () => {
    const mapped = cameraFromHass(raw, raw.entity_id);
    expect(mapped.picture).toBeUndefined();
    expect(JSON.stringify(mapped)).not.toContain("secret");
  });

  it("says nothing it last said while unknown, unavailable or blank", () => {
    for (const state of ["unknown", "unavailable", ""]) {
      expect(cameraFromHass({ ...raw, state }, raw.entity_id)).toMatchObject({ state: "unavailable", motionDetection: undefined, lastChanged: undefined });
    }
  });

  it("says a state Home Assistant doesn't name in its own words, never as idle", () => {
    expect(cameraFromHass({ ...raw, state: "motion_alert" }, raw.entity_id)).toMatchObject({ state: "other", stateText: "Motion alert" });
  });

  it("takes motion detection only as Home Assistant's boolean", () => {
    expect(cameraFromHass({ ...raw, attributes: { ...raw.attributes, motion_detection: "on" } }, raw.entity_id).motionDetection).toBeUndefined();
  });
});
